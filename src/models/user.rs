use laravel::auth::{Authenticatable, RememberToken};
use laravel::hash::PasswordHash;
use laravel::model::{Faker, IntoCreate, create, factory, model};
use laravel::time::Timestamp;

use crate::models::RolePermission;

#[model]
#[derive(Authenticatable)]
pub struct User {
    pub id: u64,
    pub name: String,
    #[auth(username)]
    pub ite_id: String,
    pub email: String,
    pub role: String,
    pub email_verified_at: Option<Timestamp>,
    #[serde(skip)]
    pub password: PasswordHash,
    #[serde(skip)]
    pub remember_token: Option<RememberToken>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

impl User {
    pub fn is_super_admin(&self) -> bool {
        self.role == "super_admin"
    }
    pub async fn has_permission(&self, permission: &str) -> laravel::Result<bool> {
        if self.is_super_admin() {
            return Ok(true);
        }
        Ok(RolePermission::for_role(&self.role)
            .await?
            .iter()
            .any(|key| key == permission))
    }
    pub async fn can_view_assets(&self) -> laravel::Result<bool> {
        Ok(self.has_permission("view_assets").await? || self.has_permission("manage_assets").await?)
    }
    pub async fn can_manage_assets(&self) -> laravel::Result<bool> {
        self.has_permission("manage_assets").await
    }
    pub async fn can_view_borrowings(&self) -> laravel::Result<bool> {
        Ok(self.has_permission("view_borrowings").await? || self.has_permission("manage_borrowings").await?)
    }
    pub async fn can_create_borrowings(&self) -> laravel::Result<bool> {
        self.has_permission("create_borrowings").await
    }
    pub async fn can_create_requests(&self) -> laravel::Result<bool> {
        self.has_permission("create_requests").await
    }
    pub async fn can_manage_borrowings(&self) -> laravel::Result<bool> {
        self.has_permission("manage_borrowings").await
    }
    pub async fn can_manage_categories(&self) -> laravel::Result<bool> {
        self.has_permission("manage_categories").await
    }
    pub async fn can_view_reports(&self) -> laravel::Result<bool> {
        self.has_permission("view_reports").await
    }
    pub async fn can_manage_users(&self) -> laravel::Result<bool> {
        self.has_permission("manage_users").await
    }
    pub async fn can_view_activity_logs(&self) -> laravel::Result<bool> {
        self.has_permission("view_activity_logs").await
    }
    pub async fn can_manage_settings(&self) -> laravel::Result<bool> {
        self.has_permission("manage_settings").await
    }
}

#[factory(User)]
pub struct UserFactory;

impl UserFactory {
    fn definition(fake: &mut Faker) -> impl IntoCreate<User> {
        create!(User {
            name: fake.name(),
            ite_id: format!("ITE-{}", fake.unique().alphanumeric(10).to_uppercase()),
            email: fake.unique().email(),
            role: "user",
            email_verified_at: laravel::now(),
            password: "password",
        })
    }

    pub fn unverified(self) -> Self {
        self.state(|user, _| user.email_verified_at(None::<Timestamp>))
    }
}
