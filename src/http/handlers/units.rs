use laravel::auth::Authenticated;
use laravel::model::{create, update};
use laravel::prelude::*;

use crate::models::{Asset, Unit, User, activity_log::record_activity};

#[laravel::input(fills = Unit)]
#[validate(authenticated)]
pub struct UnitInput {
    #[validate(required, max_length(50), unique(Unit::name))]
    pub name: String,
}

#[laravel::input]
#[validate(authenticated)]
pub struct RenameUnit {
    #[validate(required, max_length(50), unique(Unit::name, ignore = route("unit")))]
    pub name: String,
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
    mut unit: Unit,
    Valid(input): Valid<RenameUnit>,
) -> laravel::Result<Redirect> {
    if !user.can_manage_categories().await? {
        return Err(laravel::abort(403));
    }
    let old_name = unit.name.clone();
    let new_name = input.name.clone();
    let description = format!("Satuan {} diubah menjadi {}.", old_name, new_name);
    update!(unit { name: new_name.clone() }).await?;
    update!(Asset::query().filter(Asset::unit.eq(old_name)) { unit: new_name }).await?;
    record_activity(&user, "Satuan diubah", "Kategori", Some(unit.id), description).await?;
    Ok(Redirect::back())
}

pub async fn destroy(user: Authenticated<User>, unit: Unit) -> laravel::Result<Redirect> {
    if !user.can_manage_categories().await? {
        return Err(laravel::abort(403));
    }
    let used = Asset::query().filter(Asset::unit.eq(unit.name.clone())).count().await?;
    if used > 0 {
        return Err(laravel::abort(409));
    }
    let unit_id = unit.id;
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
    Ok(Redirect::back())
}
