use crate::models::{Borrowing, PERMISSIONS, RolePermission, User};
use laravel::inertia::{self, Props, props};
use laravel::prelude::*;

#[derive(serde::Serialize)]
struct AuthView {
    id: u64,
    name: String,
    ite_id: String,
    email: String,
    role: String,
    permissions: Vec<String>,
}

#[derive(serde::Serialize)]
struct NotificationView {
    pending_loans: u64,
    pending_requests: u64,
}

pub struct HandleInertiaRequests;

impl inertia::Middleware for HandleInertiaRequests {
    async fn share(&self, request: &Request) -> laravel::Result<Props> {
        let user: Option<User> = request.user().await?;
        let notifications = if let Some(user) = &user {
            let can_manage = user.can_manage_borrowings().await?;
            let can_access_loans = user.can_view_borrowings().await? || user.can_create_borrowings().await?;
            let can_access_requests = user.can_view_borrowings().await? || user.can_create_requests().await?;
            let pending_loans = if can_access_loans {
                let mut loans = Borrowing::query()
                    .filter(Borrowing::movement_type.eq("loan"))
                    .filter(Borrowing::status.eq("pending"));
                if !can_manage {
                    loans = loans.filter(Borrowing::requested_by.eq(Some(user.id)));
                }
                loans.count().await?
            } else {
                0
            };
            let pending_requests = if can_access_requests {
                let mut requests = Borrowing::query()
                    .filter(Borrowing::movement_type.eq("request"))
                    .filter(Borrowing::status.eq("pending"));
                if !can_manage {
                    requests = requests.filter(Borrowing::requested_by.eq(Some(user.id)));
                }
                requests.count().await?
            } else {
                0
            };
            NotificationView {
                pending_loans,
                pending_requests,
            }
        } else {
            NotificationView {
                pending_loans: 0,
                pending_requests: 0,
            }
        };
        let permissions = match &user {
            Some(user) if user.is_super_admin() => PERMISSIONS
                .iter()
                .map(|permission| permission.key.to_string())
                .collect(),
            Some(user) => RolePermission::for_role(&user.role).await?,
            None => Vec::new(),
        };
        let auth = user.map(|user| AuthView {
            id: user.id,
            name: user.name,
            ite_id: user.ite_id,
            email: user.email,
            role: user.role,
            permissions,
        });
        Ok(props! {
            name => laravel::config().app.name.clone(),
            status => request.session().ok().and_then(|session| session.get::<String>("status")),
            auth,
            notifications,
        })
    }

    fn error_page(&self) -> Option<&str> {
        Some("Error")
    }
}
