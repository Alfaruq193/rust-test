use laravel::auth::Authenticated;
use laravel::db;
use laravel::inertia::{self, Page, props};
use laravel::model::{create, update};
use laravel::prelude::*;
use laravel::validation::ValidatesRequest;

use crate::models::{Asset, Category, Unit, User, activity_log::record_activity};

async fn can_manage_categories_request(request: &Request) -> laravel::Result<bool> {
    let Some(user) = request.user::<User>().await? else {
        return Ok(false);
    };
    user.can_manage_categories().await
}

pub async fn index(user: Authenticated<User>) -> laravel::Result<Page> {
    if !user.can_manage_categories().await? {
        return Err(laravel::abort(403));
    }
    let categories = Category::query().order_by(Category::name.asc()).get().await?;
    let units = Unit::query().order_by(Unit::name.asc()).get().await?;
    Ok(inertia::render("Categories", props! { categories, units }))
}

#[laravel::input(fills = Category)]
pub struct CategoryInput {
    #[validate(required, max_length(100), unique(Category::name))]
    pub name: String,
}

impl ValidatesRequest for CategoryInput {
    async fn authorize(request: &Request) -> laravel::Result<bool> {
        can_manage_categories_request(request).await
    }
}

#[laravel::input]
pub struct RenameCategory {
    #[validate(required, max_length(100), unique(Category::name, ignore = route("category")))]
    pub name: String,
}

impl ValidatesRequest for RenameCategory {
    async fn authorize(request: &Request) -> laravel::Result<bool> {
        can_manage_categories_request(request).await
    }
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
    category: Category,
    Valid(input): Valid<RenameCategory>,
) -> laravel::Result<Redirect> {
    if !user.can_manage_categories().await? {
        return Err(laravel::abort(403));
    }
    let category_id = category.id;
    let new_name = input.name.trim().to_string();
    db::transaction(async |_| {
        let Some(mut category) = Category::query()
            .filter(Category::id.eq(category_id))
            .lock_for_update()
            .first()
            .await?
        else {
            return Err(laravel::abort(404));
        };
        let old_name = category.name.clone();
        let description = format!("Kategori {} diubah menjadi {}.", old_name, new_name);
        update!(category { name: new_name.clone() }).await?;
        update!(Asset::query().filter(Asset::category.eq(old_name)) { category: new_name }).await?;
        record_activity(&user, "Kategori diubah", "Kategori", Some(category.id), description).await?;
        Ok(())
    })
    .await?;
    Ok(Redirect::back())
}

pub async fn destroy(user: Authenticated<User>, category: Category) -> laravel::Result<Redirect> {
    if !user.can_manage_categories().await? {
        return Err(laravel::abort(403));
    }
    let category_id = category.id;
    db::transaction(async |_| {
        let Some(category) = Category::query()
            .filter(Category::id.eq(category_id))
            .lock_for_update()
            .first()
            .await?
        else {
            return Err(laravel::abort(404));
        };
        let used = Asset::query()
            .filter(Asset::category.eq(category.name.clone()))
            .count()
            .await?;
        if used > 0 {
            return Err(laravel::abort(409));
        }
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
        Ok(())
    })
    .await?;
    Ok(Redirect::back())
}
