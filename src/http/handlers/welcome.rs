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
    let assets = Asset::query().order_by(Asset::created_at.desc()).get().await?;
    let borrowings = if user.can_manage_borrowings().await? {
        Borrowing::query().order_by(Borrowing::created_at.desc()).get().await?
    } else {
        Borrowing::query()
            .filter(Borrowing::requested_by.eq(Some(user.id)))
            .order_by(Borrowing::created_at.desc())
            .get()
            .await?
    };
    let total = Asset::query().count().await?;
    let available = Asset::query().filter(Asset::status.eq("available")).count().await?;
    let borrowed = Asset::query().filter(Asset::status.eq("borrowed")).count().await?;
    let maintenance = Asset::query().filter(Asset::status.eq("maintenance")).count().await?;
    let stats = DashboardStats {
        total,
        available,
        borrowed,
        maintenance,
    };
    let categories = Category::query().order_by(Category::name.asc()).get().await?;
    let units = Unit::query().order_by(Unit::name.asc()).get().await?;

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
