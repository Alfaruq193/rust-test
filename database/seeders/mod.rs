use laravel::db::seeder;
use laravel::model::create;

use crate::models::User;

#[seeder(default, without_events)]
pub async fn database() -> laravel::Result<()> {
    // User::factory().count(10).create().await?;

    User::update_or_create(
        User::email.eq("test@example.com"),
        create!(User {
            name: "Test User",
            ite_id: "ITE-000001",
            password: "password",
            role: "super_admin",
            ..
        }),
    )
    .await?;

    Ok(())
}
