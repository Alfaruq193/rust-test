use crate::models::{Asset, Borrowing, Category, Unit, User};
use laravel::auth::Authenticated;
use laravel::inertia::{self, Page, props};

#[derive(serde::Serialize)]
struct DashboardStats {
    total: u64,
    available: u64,
    borrowed: u64,
    maintenance: u64,
}

pub async fn show(user: Authenticated<User>) -> laravel::Result<Page> {
    let can_view_assets = user.can_view_assets().await?;
    let assets = if can_view_assets {
        Asset::query().order_by(Asset::created_at.desc()).get().await?
    } else {
        Vec::new()
    };
    let borrowings = if user.can_manage_borrowings().await? {
        Borrowing::query().order_by(Borrowing::created_at.desc()).get().await?
    } else if user.can_view_borrowings().await?
        || user.can_create_borrowings().await?
        || user.can_create_requests().await?
    {
        Borrowing::query()
            .filter(Borrowing::requested_by.eq(Some(user.id)))
            .order_by(Borrowing::created_at.desc())
            .get()
            .await?
    } else {
        Vec::new()
    };
    let stats = if can_view_assets {
        let total = Asset::query().count().await?;
        let available = Asset::query().filter(Asset::status.eq("available")).count().await?;
        let borrowed = Asset::query().filter(Asset::status.eq("borrowed")).count().await?;
        let maintenance = Asset::query().filter(Asset::status.eq("maintenance")).count().await?;
        DashboardStats {
            total,
            available,
            borrowed,
            maintenance,
        }
    } else {
        DashboardStats {
            total: 0,
            available: 0,
            borrowed: 0,
            maintenance: 0,
        }
    };
    let categories = if can_view_assets {
        Category::query().order_by(Category::name.asc()).get().await?
    } else {
        Vec::new()
    };
    let units = if can_view_assets {
        Unit::query().order_by(Unit::name.asc()).get().await?
    } else {
        Vec::new()
    };

    Ok(inertia::render(
        "Welcome",
        props! {
            assets,
            borrowings,
            categories,
            units,
            stats,
        },
    ))
}
