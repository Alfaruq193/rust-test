use laravel::auth::Authenticated;
use laravel::inertia::{self, Page, props};
use laravel::model::{create, update};
use laravel::prelude::*;

use crate::models::{Category, Unit, User, activity_log::record_activity};

pub async fn index(user: Authenticated<User>) -> laravel::Result<Page> {
    if !user.can_manage_categories().await? {
        return Err(laravel::abort(403));
    }
    let categories = Category::query().order_by(Category::name.asc()).get().await?;
    let units = Unit::query().order_by(Unit::name.asc()).get().await?;
    Ok(inertia::render("Categories", props! { categories, units }))
}

#[laravel::input(fills = Category)]
#[validate(authenticated)]
pub struct CategoryInput {
    #[validate(required, max_length(100), unique(Category::name))]
    pub name: String,
}

#[laravel::input]
#[validate(authenticated)]
pub struct RenameCategory {
    #[validate(required, max_length(100), unique(Category::name, ignore = route("category")))]
    pub name: String,
}

pub async fn store(user: Authenticated<User>, Valid(input): Valid<CategoryInput>) -> laravel::Result<Redirect> {
    if !user.can_manage_categories().await? {
        return Err(laravel::abort(403));
    }
    let category = create!(Category { ..input }).await?;
    record_activity(
        &user,
        "Kategori ditambahkan",
        "Kategori",
        Some(category.id),
        format!("Kategori {} ditambahkan.", category.name),
    )
    .await?;
    Ok(Redirect::back())
}

pub async fn rename(
    user: Authenticated<User>,
    mut category: Category,
    Valid(input): Valid<RenameCategory>,
) -> laravel::Result<Redirect> {
    if !user.can_manage_categories().await? {
        return Err(laravel::abort(403));
    }
    let old_name = category.name.clone();
    let new_name = input.name.clone();
    let description = format!("Kategori {} diubah menjadi {}.", old_name, new_name);
    update!(category { name: new_name.clone() }).await?;
    update!(crate::models::Asset::query().filter(crate::models::Asset::category.eq(old_name.clone())) { category: new_name })
        .await?;
    record_activity(
        &user,
        "Kategori diubah",
        "Kategori",
        Some(category.id),
        description,
    )
    .await?;
    Ok(Redirect::back())
}

pub async fn destroy(user: Authenticated<User>, category: Category) -> laravel::Result<Redirect> {
    if !user.can_manage_categories().await? {
        return Err(laravel::abort(403));
    }
    let used = crate::models::Asset::query()
        .filter(crate::models::Asset::category.eq(category.name.clone()))
        .count()
        .await?;
    if used > 0 {
        return Err(laravel::abort(409));
    }
    let category_id = category.id;
    let category_name = category.name.clone();
    category.delete().await?;
    record_activity(
        &user,
        "Kategori dihapus",
        "Kategori",
        Some(category_id),
        format!("Kategori {} dihapus.", category_name),
    )
    .await?;
    Ok(Redirect::back())
}
