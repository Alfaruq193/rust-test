use laravel::auth::Authenticated;
use laravel::db;
use laravel::hash::Password;
use laravel::inertia::{self, Page, props};
use laravel::model::{create, update};
use laravel::prelude::*;
use laravel::validation::ValidatesRequest;

use crate::models::role_permission::is_known;
use crate::models::{Borrowing, PERMISSIONS, RolePermission, User, activity_log::record_activity};

async fn can_manage_users_request(request: &Request) -> laravel::Result<bool> {
    let Some(user) = request.user::<User>().await? else {
        return Ok(false);
    };
    user.can_manage_users().await
}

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

impl ValidatesRequest for CreateUser {
    async fn authorize(request: &Request) -> laravel::Result<bool> {
        can_manage_users_request(request).await
    }
}

pub async fn store(user: Authenticated<User>, Valid(input): Valid<CreateUser>) -> laravel::Result<Redirect> {
    if !user.can_manage_users().await? {
        return Err(laravel::abort(403));
    }
    if !["super_admin", "admin", "user"].contains(&input.role.as_str()) {
        return Err(laravel::abort(422));
    }
    if !user.is_super_admin() && input.role == "super_admin" {
        return Err(laravel::abort(403));
    }
    if user.role != "super_admin" && user.role != "admin" && input.role != "user" {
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
        format!(
            "Akun {} ({}) dibuat dengan role {}.",
            created.name, created.ite_id, created.role
        ),
    )
    .await?;
    Ok(Redirect::back())
}

#[laravel::input]
pub struct UpdateUser {
    #[validate(required, max_length(255))]
    pub name: String,
    #[transform(uppercase)]
    #[validate(required, max_length(100), unique(User::ite_id, ignore = route("user")))]
    pub ite_id: String,
    #[transform(lowercase)]
    #[validate(required, email, unique(User::email, ignore = route("user")))]
    pub email: String,
    #[validate(required, max_length(20))]
    pub role: String,
    #[validate(min_length(6))]
    pub password: Option<Password>,
}

impl ValidatesRequest for UpdateUser {
    async fn authorize(request: &Request) -> laravel::Result<bool> {
        can_manage_users_request(request).await
    }
}

pub async fn update_user(
    actor: Authenticated<User>,
    user: User,
    Valid(input): Valid<UpdateUser>,
) -> laravel::Result<Redirect> {
    if !actor.can_manage_users().await? {
        return Err(laravel::abort(403));
    }
    if !["super_admin", "admin", "user"].contains(&input.role.as_str()) {
        return Err(laravel::abort(422));
    }
    if !actor.is_super_admin() && (user.role != "user" || input.role == "super_admin") {
        return Err(laravel::abort(403));
    }
    if actor.role != "super_admin" && actor.role != "admin" && input.role != "user" {
        return Err(laravel::abort(403));
    }
    if actor.id == user.id && input.role != actor.role {
        return Err(laravel::abort(409));
    }
    let target_id = user.id;
    db::transaction(async |_| {
        let Some(mut target) = User::query()
            .filter(User::id.eq(target_id))
            .lock_for_update()
            .first()
            .await?
        else {
            return Err(laravel::abort(404));
        };
        if target.role == "super_admin" && input.role != "super_admin" {
            let super_admins = User::query()
                .filter(User::role.eq("super_admin"))
                .lock_for_update()
                .get()
                .await?;
            if super_admins.len() <= 1 {
                return Err(laravel::abort(409));
            }
        }
        let mut changes = target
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
            Some(target.id),
            format!("Data akun {} ({}) diperbarui.", target.name, target.ite_id),
        )
        .await?;
        Ok(())
    })
    .await?;
    Ok(Redirect::back())
}

pub async fn destroy_user(actor: Authenticated<User>, user: User) -> laravel::Result<Redirect> {
    if !actor.can_manage_users().await? {
        return Err(laravel::abort(403));
    }
    if actor.id == user.id || (!actor.is_super_admin() && user.role != "user") {
        return Err(laravel::abort(403));
    }
    let target_id = user.id;
    db::transaction(async |_| {
        let Some(target) = User::query()
            .filter(User::id.eq(target_id))
            .lock_for_update()
            .first()
            .await?
        else {
            return Err(laravel::abort(404));
        };
        if target.role == "super_admin" {
            let super_admins = User::query()
                .filter(User::role.eq("super_admin"))
                .lock_for_update()
                .get()
                .await?;
            if super_admins.len() <= 1 {
                return Err(laravel::abort(409));
            }
        }

        update!(Borrowing::query().filter(Borrowing::requested_by.eq(Some(target.id))) {
            requested_by: None::<u64>
        })
        .await?;
        let user_id = target.id;
        let description = format!("Akun {} ({}) dihapus.", target.name, target.ite_id);
        target.delete().await?;
        record_activity(&actor, "Pengguna dihapus", "Pengguna", Some(user_id), description).await?;
        Ok(())
    })
    .await?;

    Ok(Redirect::back())
}

#[laravel::input]
pub struct UpdateRolePermissions {
    #[validate(max_items(50), distinct, each(required, max_length(50)))]
    pub permissions: Vec<String>,
}

impl ValidatesRequest for UpdateRolePermissions {
    async fn authorize(request: &Request) -> laravel::Result<bool> {
        can_manage_users_request(request).await
    }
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
