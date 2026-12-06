use laravel::auth::{Auth, Authenticated};
use laravel::hash::Password;
use laravel::inertia::{self, Inertia, Page, props};
use laravel::prelude::*;

use crate::models::{User, activity_log::record_activity};

#[laravel::auth::page(login)]
pub async fn login() -> Page {
    inertia::render("Login", props! {})
}

#[laravel::input]
#[validate(anyone)]
pub struct LoginForm {
    #[transform(uppercase)]
    #[validate(required, max_length(100))]
    ite_id: String,
    #[validate(required)]
    password: Password,
    #[serde(default)]
    remember: bool,
}

pub async fn authenticate(auth: Auth<User>, Valid(form): Valid<LoginForm>) -> laravel::Result<Redirect> {
    auth.attempt(&form.ite_id, &form.password)
        .remember(form.remember)
        .await?;
    if let Some(user) = User::query()
        .filter(User::ite_id.eq(form.ite_id))
        .first()
        .await?
    {
        record_activity(
            &user,
            "Login",
            "Akun",
            Some(user.id),
            format!("{} berhasil masuk.", user.name),
        )
        .await?;
    }
    Ok(Redirect::to("/"))
}

pub async fn logout(auth: Auth<User>, inertia: Inertia, user: Authenticated<User>) -> laravel::Result<Redirect> {
    record_activity(
        &user,
        "Logout",
        "Akun",
        Some(user.id),
        format!("{} keluar dari aplikasi.", user.name),
    )
    .await?;
    auth.logout().await?;
    inertia.clear_history();
    Ok(Redirect::to("/login"))
}

pub async fn settings(user: Authenticated<User>) -> laravel::Result<Page> {
    if !user.can_manage_settings().await? {
        return Err(laravel::abort(403));
    }
    Ok(inertia::render("Settings", props! {}))
}

pub async fn profile(user: Authenticated<User>) -> Page {
    let user = (*user).clone();
    inertia::render("Profile", props! { user })
}

#[laravel::input]
#[validate(authenticated)]
pub struct ProfileInput {
    #[validate(required, max_length(255))]
    pub name: String,
    #[transform(uppercase)]
    #[validate(required, max_length(100), unique(User::ite_id, ignore = user))]
    pub ite_id: String,
    #[transform(lowercase)]
    #[validate(required, email, unique(User::email, ignore = user))]
    pub email: String,
    #[validate(min_length(6))]
    pub password: Option<Password>,
}

pub async fn update_profile(user: Authenticated<User>, Valid(input): Valid<ProfileInput>) -> laravel::Result<Redirect> {
    let Some(mut user) = User::find(user.id).await? else {
        return Err(laravel::abort(404));
    };
    let mut update = user
        .update()
        .name(input.name)
        .ite_id(input.ite_id)
        .email(input.email);
    if let Some(password) = input.password {
        update = update.password(password);
    }
    update.await?;
    record_activity(
        &user,
        "Profil diperbarui",
        "Profil",
        Some(user.id),
        format!("Profil {} diperbarui.", user.name),
    )
    .await?;
    Ok(Redirect::back())
}
