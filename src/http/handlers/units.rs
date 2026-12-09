use laravel::auth::Authenticated;
use laravel::db;
use laravel::model::{create, update};
use laravel::prelude::*;
use laravel::validation::ValidatesRequest;

use crate::models::{Asset, Unit, User, activity_log::record_activity};

async fn can_manage_categories_request(request: &Request) -> laravel::Result<bool> {
    let Some(user) = request.user::<User>().await? else {
        return Ok(false);
    };
    user.can_manage_categories().await
}

#[laravel::input(fills = Unit)]
pub struct UnitInput {
    #[validate(required, max_length(50), unique(Unit::name))]
    pub name: String,
}

impl ValidatesRequest for UnitInput {
    async fn authorize(request: &Request) -> laravel::Result<bool> {
        can_manage_categories_request(request).await
    }
}

#[laravel::input]
pub struct RenameUnit {
    #[validate(required, max_length(50), unique(Unit::name, ignore = route("unit")))]
    pub name: String,
}

impl ValidatesRequest for RenameUnit {
    async fn authorize(request: &Request) -> laravel::Result<bool> {
        can_manage_categories_request(request).await
    }
}

pub async fn store(user: Authenticated<User>, Valid(input): Valid<UnitInput>) -> laravel::Result<Redirect> {
    if !user.can_manage_categories().await? {
        return Err(laravel::abort(403));
    }
    let unit = create!(Unit { ..input }).await?;
    record_activity(
        &user,
        "Satuan ditambahkan",
        "Kategori",
        Some(unit.id),
        format!("Satuan {} ditambahkan.", unit.name),
    )
    .await?;
    Ok(Redirect::back())
}

pub async fn rename(
    user: Authenticated<User>,
    unit: Unit,
    Valid(input): Valid<RenameUnit>,
) -> laravel::Result<Redirect> {
    if !user.can_manage_categories().await? {
        return Err(laravel::abort(403));
    }
    let unit_id = unit.id;
    let new_name = input.name.trim().to_string();
    db::transaction(async |_| {
        let Some(mut unit) = Unit::query()
            .filter(Unit::id.eq(unit_id))
            .lock_for_update()
            .first()
            .await?
        else {
            return Err(laravel::abort(404));
        };
        let old_name = unit.name.clone();
        let description = format!("Satuan {} diubah menjadi {}.", old_name, new_name);
        update!(unit { name: new_name.clone() }).await?;
        update!(Asset::query().filter(Asset::unit.eq(old_name)) { unit: new_name }).await?;
        record_activity(&user, "Satuan diubah", "Kategori", Some(unit.id), description).await?;
        Ok(())
    })
    .await?;
    Ok(Redirect::back())
}

pub async fn destroy(user: Authenticated<User>, unit: Unit) -> laravel::Result<Redirect> {
    if !user.can_manage_categories().await? {
        return Err(laravel::abort(403));
    }
    let unit_id = unit.id;
    db::transaction(async |_| {
        let Some(unit) = Unit::query()
            .filter(Unit::id.eq(unit_id))
            .lock_for_update()
            .first()
            .await?
        else {
            return Err(laravel::abort(404));
        };
        let used = Asset::query().filter(Asset::unit.eq(unit.name.clone())).count().await?;
        if used > 0 {
            return Err(laravel::abort(409));
        }
        let unit_name = unit.name.clone();
        unit.delete().await?;
        record_activity(
            &user,
            "Satuan dihapus",
            "Kategori",
            Some(unit_id),
            format!("Satuan {} dihapus.", unit_name),
        )
        .await?;
        Ok(())
    })
    .await?;
    Ok(Redirect::back())
}
