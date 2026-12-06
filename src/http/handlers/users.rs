use laravel::auth::Authenticated;
use laravel::hash::Password;
use laravel::inertia::{self, Page, props};
use laravel::model::{create, update};
use laravel::prelude::*;

use crate::models::role_permission::is_known;
use crate::models::{Borrowing, PERMISSIONS, RolePermission, User, activity_log::record_activity};

pub async fn index(user: Authenticated<User>) -> laravel::Result<Page> {
    if !user.can_manage_users().await? {
        return Err(laravel::abort(403));
    }
    let users = User::query().order_by(User::name.asc()).get().await?;
    let mut role_permissions = std::collections::HashMap::new();
    for role in ["user", "admin", "super_admin"] {
        role_permissions.insert(role.to_string(), RolePermission::for_role(role).await?);
    }
    let editable_roles: Vec<String> = match user.role.as_str() {
        "super_admin" => vec!["user".to_string(), "admin".to_string()],
        "admin" => vec!["user".to_string()],
        _ => Vec::new(),
    };
    Ok(inertia::render(
        "Users",
        props! {
            users,
            permission_catalog => PERMISSIONS,
            role_permissions,
            editable_roles,
        },
    ))
}

#[laravel::input(fills = User)]
#[validate(authenticated)]
pub struct CreateUser {
    #[validate(required, max_length(255))]
    pub name: String,
    #[transform(uppercase)]
    #[validate(required, max_length(100), unique(User::ite_id))]
    pub ite_id: String,
    #[transform(lowercase)]
    #[validate(required, email, unique(User::email))]
    pub email: String,
    #[validate(required, min_length(6))]
    pub password: Password,
    #[validate(required, max_length(20))]
    pub role: String,
}

pub async fn store(user: Authenticated<User>, Valid(input): Valid<CreateUser>) -> laravel::Result<Redirect> {
    if !user.can_manage_users().await? {
        return Err(laravel::abort(403));
    }
    if !["super_admin", "admin", "user"].contains(&input.role.as_str()) {
        return Err(laravel::abort(422));
    }
    if user.role == "admin" && input.role == "super_admin" {
        return Err(laravel::abort(403));
    }
    let created = create!(User {
        email_verified_at: None,
        ..input
    })
    .await?;
    record_activity(
        &user,
        "Pengguna ditambahkan",
        "Pengguna",
        Some(created.id),
        format!("Akun {} ({}) dibuat dengan role {}.", created.name, created.ite_id, created.role),
    )
    .await?;
    Ok(Redirect::back())
}

#[laravel::input]
#[validate(authenticated)]
pub struct UpdateUser {
    #[validate(required, max_length(255))]
    pub name: String,
    #[transform(uppercase)]
    #[validate(required, max_length(100), unique(User::ite_id, ignore = user))]
    pub ite_id: String,
    #[transform(lowercase)]
    #[validate(required, email, unique(User::email, ignore = user))]
    pub email: String,
    #[validate(required, max_length(20))]
    pub role: String,
    #[validate(min_length(6))]
    pub password: Option<Password>,
}

pub async fn update_user(
    actor: Authenticated<User>,
    mut user: User,
    Valid(input): Valid<UpdateUser>,
) -> laravel::Result<Redirect> {
    if !actor.can_manage_users().await? {
        return Err(laravel::abort(403));
    }
    if !["super_admin", "admin", "user"].contains(&input.role.as_str()) {
        return Err(laravel::abort(422));
    }
    if actor.role == "admin" && user.role != "user" {
        return Err(laravel::abort(403));
    }
    if actor.role == "admin" && input.role == "super_admin" {
        return Err(laravel::abort(403));
    }
    if actor.id == user.id && input.role != actor.role {
        return Err(laravel::abort(409));
    }
    if user.role == "super_admin" && input.role != "super_admin" {
        let super_admin_count = User::query().filter(User::role.eq("super_admin")).count().await?;
        if super_admin_count <= 1 {
            return Err(laravel::abort(409));
        }
    }
    let mut changes = user
        .update()
        .name(input.name)
        .ite_id(input.ite_id)
        .email(input.email)
        .role(input.role);
    if let Some(password) = input.password {
        changes = changes.password(password);
    }
    changes.await?;
    record_activity(
        &actor,
        "Pengguna diperbarui",
        "Pengguna",
        Some(user.id),
        format!("Data akun {} ({}) diperbarui.", user.name, user.ite_id),
    )
    .await?;
    Ok(Redirect::back())
}

pub async fn destroy_user(actor: Authenticated<User>, user: User) -> laravel::Result<Redirect> {
    if !actor.can_manage_users().await? {
        return Err(laravel::abort(403));
    }
    if actor.id == user.id || (actor.role == "admin" && user.role != "user") {
        return Err(laravel::abort(403));
    }
    if user.role == "super_admin" {
        let super_admin_count = User::query().filter(User::role.eq("super_admin")).count().await?;
        if super_admin_count <= 1 {
            return Err(laravel::abort(409));
        }
    }

    let requests = Borrowing::query()
        .filter(Borrowing::requested_by.eq(Some(user.id)))
        .get()
        .await?;
    for mut borrowing in requests {
        update!(borrowing { requested_by: None::<u64> }).await?;
    }
    let user_id = user.id;
    let description = format!("Akun {} ({}) dihapus.", user.name, user.ite_id);
    user.delete().await?;
    record_activity(&actor, "Pengguna dihapus", "Pengguna", Some(user_id), description).await?;

    Ok(Redirect::back())
}

#[laravel::input]
#[validate(authenticated)]
pub struct UpdateRolePermissions {
    #[validate(max_items(50), distinct, each(required, max_length(50)))]
    pub permissions: Vec<String>,
}

pub async fn update_permissions(
    actor: Authenticated<User>,
    Params(role): Params<String>,
    Valid(input): Valid<UpdateRolePermissions>,
) -> laravel::Result<Redirect> {
    if !actor.can_manage_users().await? {
        return Err(laravel::abort(403));
    }
    let can_edit = match actor.role.as_str() {
        "super_admin" => role == "user" || role == "admin",
        "admin" => role == "user",
        _ => false,
    };
    if !can_edit {
        return Err(laravel::abort(403));
    }
    if input.permissions.iter().any(|key| !is_known(key)) {
        return Err(laravel::abort(422));
    }

    RolePermission::save(&role, &input.permissions).await?;
    record_activity(
        &actor,
        "Hak akses diperbarui",
        "Hak Akses",
        None,
        format!(
            "Hak akses role {} diperbarui menjadi {} izin.",
            role,
            input.permissions.len()
        ),
    )
    .await?;

    Ok(Redirect::back())
}
