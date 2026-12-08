use laravel::auth::Authenticated;
use laravel::inertia::{self, Page, props};

use crate::models::{Asset, Borrowing, User};

pub async fn index(user: Authenticated<User>) -> laravel::Result<Page> {
    if !user.can_view_borrowings().await? && !user.can_create_requests().await? {
        return Err(laravel::abort(403));
    }
    let requests = if user.can_manage_borrowings().await? {
        Borrowing::query()
            .filter(Borrowing::movement_type.eq("request"))
            .order_by(Borrowing::created_at.desc())
            .get()
            .await?
    } else {
        Borrowing::query()
            .filter(Borrowing::movement_type.eq("request"))
            .filter(Borrowing::requested_by.eq(Some(user.id)))
            .order_by(Borrowing::created_at.desc())
            .get()
            .await?
    };
    let assets = Asset::query().get().await?;

    Ok(inertia::render("Requests", props! { requests, assets }))
}
