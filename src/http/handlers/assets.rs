use laravel::auth::Authenticated;
use laravel::inertia::{self, Page, props};
use laravel::model::{create, update};
use laravel::prelude::*;

use crate::models::{Asset, Borrowing, Category, User, activity_log::record_activity};

pub async fn index(user: Authenticated<User>) -> laravel::Result<Page> {
    if !user.can_view_assets().await? {
        return Err(laravel::abort(403));
    }
    let assets = Asset::query().order_by(Asset::created_at.desc()).get().await?;
    let categories = Category::query().order_by(Category::name.asc()).get().await?;
    Ok(inertia::render("Assets", props! { assets, categories }))
}

#[laravel::input(fills = Asset)]
#[validate(anyone)]
pub struct StoreAsset {
    #[validate(required, max_length(64), unique(Asset::asset_code))]
    pub asset_code: String,
    #[validate(required, max_length(255))]
    pub name: String,
    #[validate(required, exists(Category::name))]
    pub category: String,
    #[validate(max_length(255))]
    pub serial_number: Option<String>,
    #[validate(max_length(255))]
    pub location: Option<String>,
}

#[laravel::input]
#[validate(authenticated)]
pub struct UpdateAsset {
    #[validate(max_length(64), unique(Asset::asset_code, ignore = route("asset")))]
    pub asset_code: Option<String>,
    #[validate(required, max_length(255))]
    pub name: String,
    #[validate(required, max_length(100))]
    pub category: String,
    #[validate(max_length(255))]
    pub serial_number: Option<String>,
    #[validate(max_length(255))]
    pub location: Option<String>,
}

pub async fn update_asset(
    user: Authenticated<User>,
    mut asset: Asset,
    Valid(input): Valid<UpdateAsset>,
) -> laravel::Result<Redirect> {
    if !user.can_manage_assets().await? {
        return Err(laravel::abort(403));
    }
    let category_exists = Category::query()
        .filter(Category::name.eq(input.category.clone()))
        .first()
        .await?
        .is_some();
    if !category_exists {
        create!(Category {
            name: input.category.clone(),
        })
        .await?;
    }
    let next_code = input.asset_code.unwrap_or_else(|| asset.asset_code.clone());
    update!(asset {
        asset_code: next_code,
        name: input.name,
        category: input.category,
        serial_number: input.serial_number,
        location: input.location,
    })
    .await?;
    record_activity(
        &user,
        "Aset diperbarui",
        "Aset",
        Some(asset.id),
        format!("Data aset {} ({}) diperbarui.", asset.name, asset.asset_code),
    )
    .await?;
    Ok(Redirect::back())
}

pub async fn store(user: Authenticated<User>, Valid(input): Valid<StoreAsset>) -> laravel::Result<Redirect> {
    if !user.can_manage_assets().await? {
        return Err(laravel::abort(403));
    }
    let asset = create!(Asset {
        status: "available",
        ..input
    })
    .await?;
    record_activity(
        &user,
        "Aset ditambahkan",
        "Aset",
        Some(asset.id),
        format!("Aset {} ({}) ditambahkan.", asset.name, asset.asset_code),
    )
    .await?;

    Ok(Redirect::to("/"))
}

pub async fn destroy(user: Authenticated<User>, asset: Asset) -> laravel::Result<Redirect> {
    if !user.can_manage_assets().await? {
        return Err(laravel::abort(403));
    }
    let borrowings = Borrowing::query()
        .filter(Borrowing::asset_id.eq(asset.id))
        .get()
        .await?;
    for borrowing in borrowings {
        borrowing.delete().await?;
    }
    let asset_id = asset.id;
    let description = format!("Aset {} ({}) dihapus.", asset.name, asset.asset_code);
    asset.delete().await?;
    record_activity(&user, "Aset dihapus", "Aset", Some(asset_id), description).await?;

    Ok(Redirect::back())
}

pub async fn maintenance(user: Authenticated<User>, mut asset: Asset) -> laravel::Result<Redirect> {
    if !user.can_manage_assets().await? {
        return Err(laravel::abort(403));
    }
    update!(asset { status: "maintenance" }).await?;
    record_activity(
        &user,
        "Aset masuk maintenance",
        "Aset",
        Some(asset.id),
        format!("Aset {} ditandai untuk maintenance.", asset.asset_code),
    )
    .await?;

    Ok(Redirect::back())
}

pub async fn available(user: Authenticated<User>, mut asset: Asset) -> laravel::Result<Redirect> {
    if !user.can_manage_assets().await? {
        return Err(laravel::abort(403));
    }
    update!(asset { status: "available" }).await?;
    record_activity(
        &user,
        "Aset tersedia kembali",
        "Aset",
        Some(asset.id),
        format!("Aset {} ditandai tersedia.", asset.asset_code),
    )
    .await?;

    Ok(Redirect::back())
}
