use laravel::inertia::{self, Page, props};

use crate::models::{Asset, Borrowing, User};
use laravel::auth::Authenticated;

pub async fn index(user: Authenticated<User>) -> laravel::Result<Page> {
    if !user.can_view_borrowings().await? {
        return Err(laravel::abort(403));
    }
    let borrowings = if user.can_manage_borrowings().await? {
        Borrowing::query()
            .order_by(Borrowing::due_date.asc())
            .get()
            .await?
    } else {
        Borrowing::query()
            .filter(Borrowing::requested_by.eq(Some(user.id)))
            .order_by(Borrowing::due_date.asc())
            .get()
            .await?
    };
    let assets = Asset::query().get().await?;

    Ok(inertia::render("Schedule", props! { borrowings, assets }))
}
