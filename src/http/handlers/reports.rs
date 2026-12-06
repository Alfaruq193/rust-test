use laravel::auth::Authenticated;
use laravel::inertia::{self, Page, props};

use crate::models::{Asset, Borrowing, User};

#[derive(serde::Serialize)]
struct ReportStats {
    total: u64,
    available: u64,
    borrowed: u64,
    maintenance: u64,
    pending: u64,
    active_loans: u64,
    total_requests: u64,
    pending_requests: u64,
    active_requests: u64,
}

pub async fn show(user: Authenticated<User>) -> laravel::Result<Page> {
    if !user.can_view_reports().await? {
        return Err(laravel::abort(403));
    }
    let assets = Asset::query().order_by(Asset::created_at.desc()).get().await?;
    let total = Asset::query().count().await?;
    let available = Asset::query().filter(Asset::status.eq("available")).count().await?;
    let borrowed = Asset::query().filter(Asset::status.eq("borrowed")).count().await?;
    let maintenance = Asset::query().filter(Asset::status.eq("maintenance")).count().await?;
    let pending = Asset::query().filter(Asset::status.eq("pending")).count().await?;
    let active_loans = Borrowing::query()
        .filter(Borrowing::movement_type.eq("loan"))
        .filter(Borrowing::status.eq("borrowed"))
        .count()
        .await?;
    let total_requests = Borrowing::query()
        .filter(Borrowing::movement_type.eq("request"))
        .count()
        .await?;
    let pending_requests = Borrowing::query()
        .filter(Borrowing::movement_type.eq("request"))
        .filter(Borrowing::status.eq("pending"))
        .count()
        .await?;
    let active_requests = Borrowing::query()
        .filter(Borrowing::movement_type.eq("request"))
        .filter(Borrowing::status.eq("borrowed"))
        .count()
        .await?;
    let stats = ReportStats {
        total,
        available,
        borrowed,
        maintenance,
        pending,
        active_loans,
        total_requests,
        pending_requests,
        active_requests,
    };

    Ok(inertia::render("Reports", props! { assets, stats }))
}
