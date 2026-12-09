use laravel::auth::Authenticated;
use laravel::db;
use laravel::inertia::{self, Page, props};
use laravel::model::{create, update};
use laravel::prelude::*;
use laravel::validation::ValidatesRequest;

use crate::models::{Asset, Borrowing, Category, Unit, User, activity_log::record_activity};

async fn can_manage_assets_request(request: &Request) -> laravel::Result<bool> {
    let Some(user) = request.user::<User>().await? else {
        return Ok(false);
    };
    user.can_manage_assets().await
}

pub async fn index(user: Authenticated<User>) -> laravel::Result<Page> {
    if !user.can_view_assets().await? {
        return Err(laravel::abort(403));
    }
    let assets = Asset::query().order_by(Asset::created_at.desc()).get().await?;
    let categories = Category::query().order_by(Category::name.asc()).get().await?;
    let units = Unit::query().order_by(Unit::name.asc()).get().await?;
    let borrowings = if user.can_manage_borrowings().await? {
        Borrowing::query().order_by(Borrowing::created_at.desc()).get().await?
    } else if user.can_view_borrowings().await? {
        Borrowing::query()
            .filter(Borrowing::requested_by.eq(Some(user.id)))
            .order_by(Borrowing::created_at.desc())
            .get()
            .await?
    } else {
        Vec::new()
    };
    Ok(inertia::render(
        "Assets",
        props! { assets, categories, units, borrowings },
    ))
}

#[laravel::input]
pub struct StoreAsset {
    #[validate(required, max_length(64), unique(Asset::asset_code))]
    pub asset_code: String,
    #[validate(required, max_length(255))]
    pub name: String,
    #[validate(required, max_length(100))]
    pub category: String,
    #[validate(max_length(50))]
    pub unit: Option<String>,
    #[validate(max_length(255))]
    pub serial_number: Option<String>,
    #[validate(max_length(255))]
    pub location: Option<String>,
}

impl ValidatesRequest for StoreAsset {
    async fn authorize(request: &Request) -> laravel::Result<bool> {
        can_manage_assets_request(request).await
    }
}

#[laravel::input]
pub struct UpdateAsset {
    #[validate(max_length(64), unique(Asset::asset_code, ignore = route("asset")))]
    pub asset_code: Option<String>,
    #[validate(required, max_length(255))]
    pub name: String,
    #[validate(required, max_length(100))]
    pub category: String,
    #[validate(max_length(50))]
    pub unit: Option<String>,
    #[validate(max_length(255))]
    pub serial_number: Option<String>,
    #[validate(max_length(255))]
    pub location: Option<String>,
}

impl ValidatesRequest for UpdateAsset {
    async fn authorize(request: &Request) -> laravel::Result<bool> {
        can_manage_assets_request(request).await
    }
}

pub async fn update_asset(
    user: Authenticated<User>,
    mut asset: Asset,
    Valid(input): Valid<UpdateAsset>,
) -> laravel::Result<Redirect> {
    if !user.can_manage_assets().await? {
        return Err(laravel::abort(403));
    }
    let category_name = input.category.trim().to_string();
    let next_unit = input
        .unit
        .map(|value| value.trim().to_string())
        .filter(|value| !value.is_empty())
        .unwrap_or_else(|| asset.unit.clone());
    let next_code = input.asset_code.unwrap_or_else(|| asset.asset_code.clone());
    db::transaction(async |_| {
        Category::first_or_create(Category::name.eq(category_name.clone()), create!(Category { .. })).await?;
        Unit::first_or_create(Unit::name.eq(next_unit.clone()), create!(Unit { .. })).await?;
        update!(asset {
            asset_code: next_code,
            name: input.name,
            category: category_name,
            unit: next_unit,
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
        Ok(())
    })
    .await?;
    Ok(Redirect::back())
}

pub async fn store(user: Authenticated<User>, Valid(input): Valid<StoreAsset>) -> laravel::Result<Redirect> {
    if !user.can_manage_assets().await? {
        return Err(laravel::abort(403));
    }
    let category_name = input.category.trim().to_string();
    let unit = input
        .unit
        .map(|value| value.trim().to_string())
        .filter(|value| !value.is_empty())
        .unwrap_or_else(|| "Unit".to_string());
    db::transaction(async |_| {
        Category::first_or_create(Category::name.eq(category_name.clone()), create!(Category { .. })).await?;
        Unit::first_or_create(Unit::name.eq(unit.clone()), create!(Unit { .. })).await?;
        let asset = create!(Asset {
            asset_code: input.asset_code,
            name: input.name,
            category: category_name,
            unit,
            serial_number: input.serial_number,
            status: "available",
            location: input.location,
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
        Ok(())
    })
    .await?;

    Ok(Redirect::back())
}

pub async fn destroy(user: Authenticated<User>, asset: Asset) -> laravel::Result<Redirect> {
    if !user.can_manage_assets().await? {
        return Err(laravel::abort(403));
    }
    let asset_id = asset.id;
    db::transaction(async |_| {
        let Some(asset) = Asset::query()
            .filter(Asset::id.eq(asset_id))
            .lock_for_update()
            .first()
            .await?
        else {
            return Err(laravel::abort(404));
        };
        if asset.status == "borrowed" || asset.status == "pending" {
            return Err(laravel::abort(409));
        }
        Borrowing::query()
            .filter(Borrowing::asset_id.eq(asset.id))
            .delete()
            .await?;
        let description = format!("Aset {} ({}) dihapus.", asset.name, asset.asset_code);
        asset.delete().await?;
        record_activity(&user, "Aset dihapus", "Aset", Some(asset_id), description).await?;
        Ok(())
    })
    .await?;

    Ok(Redirect::back())
}

pub async fn maintenance(user: Authenticated<User>, asset: Asset) -> laravel::Result<Redirect> {
    if !user.can_manage_assets().await? {
        return Err(laravel::abort(403));
    }
    let asset_id = asset.id;
    db::transaction(async |_| {
        let Some(mut asset) = Asset::query()
            .filter(Asset::id.eq(asset_id))
            .lock_for_update()
            .first()
            .await?
        else {
            return Err(laravel::abort(404));
        };
        if asset.status != "available" {
            return Err(laravel::abort(409));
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
        Ok(())
    })
    .await?;

    Ok(Redirect::back())
}

pub async fn available(user: Authenticated<User>, asset: Asset) -> laravel::Result<Redirect> {
    if !user.can_manage_assets().await? {
        return Err(laravel::abort(403));
    }
    let asset_id = asset.id;
    db::transaction(async |_| {
        let Some(mut asset) = Asset::query()
            .filter(Asset::id.eq(asset_id))
            .lock_for_update()
            .first()
            .await?
        else {
            return Err(laravel::abort(404));
        };
        if asset.status != "maintenance" {
            return Err(laravel::abort(409));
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
        Ok(())
    })
    .await?;

    Ok(Redirect::back())
}
