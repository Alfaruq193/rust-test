use laravel::auth::Authenticated;
use laravel::inertia::{self, Page, props};
use laravel::model::{create, update};
use laravel::prelude::*;

use crate::models::{Asset, Borrowing, User, activity_log::record_activity};

pub async fn index(user: Authenticated<User>) -> laravel::Result<Page> {
    if !user.can_view_borrowings().await? && !user.can_create_borrowings().await? {
        return Err(laravel::abort(403));
    }
    let borrowings = if user.can_manage_borrowings().await? {
        Borrowing::query()
            .filter(Borrowing::movement_type.eq("loan"))
            .order_by(Borrowing::created_at.desc())
            .get()
            .await?
    } else {
        Borrowing::query()
            .filter(Borrowing::requested_by.eq(Some(user.id)))
            .filter(Borrowing::movement_type.eq("loan"))
            .order_by(Borrowing::created_at.desc())
            .get()
            .await?
    };
    let assets = Asset::query().get().await?;
    Ok(inertia::render("Borrowings", props! { borrowings, assets }))
}

#[laravel::input(fills = Borrowing)]
#[validate(anyone)]
pub struct StoreBorrowing {
    #[validate(required, exists(Asset::id))]
    pub asset_id: u64,
    #[validate(required, max_length(255))]
    pub borrower_name: String,
    #[validate(max_length(255))]
    pub department: Option<String>,
    #[validate(required)]
    pub borrowed_at: laravel::time::Timestamp,
    #[validate(required)]
    pub due_date: laravel::time::Timestamp,
    #[validate(max_length(2000))]
    pub notes: Option<String>,
}

#[laravel::input]
#[validate(anyone)]
pub struct StoreRequest {
    #[validate(required, exists(Asset::id))]
    pub asset_id: u64,
    #[validate(required, max_length(255))]
    pub borrower_name: String,
    #[validate(max_length(255))]
    pub department: Option<String>,
    #[validate(required)]
    pub borrowed_at: laravel::time::Timestamp,
    pub due_date: Option<laravel::time::Timestamp>,
    #[validate(max_length(2000))]
    pub notes: Option<String>,
}

pub async fn store(user: Authenticated<User>, Valid(input): Valid<StoreBorrowing>) -> laravel::Result<Redirect> {
    if !user.can_create_borrowings().await? {
        return Err(laravel::abort(403));
    }
    store_movement((*user).clone(), input, "loan").await
}

pub async fn store_request(
    user: Authenticated<User>,
    Valid(input): Valid<StoreRequest>,
) -> laravel::Result<Redirect> {
    if !user.can_create_requests().await? {
        return Err(laravel::abort(403));
    }
    let borrowing_input = StoreBorrowing {
        asset_id: input.asset_id,
        borrower_name: input.borrower_name,
        department: input.department,
        borrowed_at: input.borrowed_at,
        due_date: input.due_date.unwrap_or(input.borrowed_at),
        notes: input.notes,
    };
    store_movement((*user).clone(), borrowing_input, "request").await
}

async fn store_movement(
    user: User,
    input: StoreBorrowing,
    movement_type: &'static str,
) -> laravel::Result<Redirect> {
    let Some(mut asset) = Asset::find(input.asset_id).await? else {
        return Err(laravel::abort(404));
    };
    if asset.status != "available" {
        return Err(laravel::abort(409));
    }

    let borrower_name = if user.role == "user" {
        user.name.clone()
    } else {
        input.borrower_name.clone()
    };
    let borrowed_at = input.borrowed_at;
    let movement = create!(Borrowing {
        requested_by: Some(user.id),
        borrower_name,
        movement_type,
        borrowed_at,
        status: "pending",
        ..input
    })
    .await?;
    update!(asset { status: "pending" }).await?;
    let activity_type = if movement_type == "request" { "Permintaan" } else { "Peminjaman" };
    record_activity(
        &user,
        if movement_type == "request" { "Permintaan diajukan" } else { "Peminjaman diajukan" },
        activity_type,
        Some(movement.id),
        format!("{} mengajukan {} untuk aset {} ({}).", user.name, activity_type.to_lowercase(), asset.name, asset.asset_code),
    )
    .await?;

    Ok(Redirect::back())
}

pub async fn approve(user: Authenticated<User>, mut borrowing: Borrowing) -> laravel::Result<Redirect> {
    if !user.can_manage_borrowings().await? {
        return Err(laravel::abort(403));
    }
    if borrowing.status != "pending" {
        return Err(laravel::abort(409));
    }
    let mut asset = Asset::find(borrowing.asset_id).await?;
    update!(borrowing { status: "borrowed" }).await?;
    if let Some(asset) = &mut asset {
        update!(asset { status: "borrowed" }).await?;
    }
    let activity_type = if borrowing.movement_type == "request" { "Permintaan" } else { "Peminjaman" };
    record_activity(
        &user,
        "Transaksi disetujui",
        activity_type,
        Some(borrowing.id),
        format!("{} untuk aset ID {} disetujui.", activity_type, borrowing.asset_id),
    )
    .await?;

    Ok(Redirect::back())
}

pub async fn reject(user: Authenticated<User>, mut borrowing: Borrowing) -> laravel::Result<Redirect> {
    if !user.can_manage_borrowings().await? {
        return Err(laravel::abort(403));
    }
    if borrowing.status != "pending" {
        return Err(laravel::abort(409));
    }
    let mut asset = Asset::find(borrowing.asset_id).await?;
    update!(borrowing { status: "rejected" }).await?;
    if let Some(asset) = &mut asset {
        update!(asset { status: "available" }).await?;
    }
    let activity_type = if borrowing.movement_type == "request" { "Permintaan" } else { "Peminjaman" };
    record_activity(
        &user,
        "Transaksi ditolak",
        activity_type,
        Some(borrowing.id),
        format!("{} untuk aset ID {} ditolak.", activity_type, borrowing.asset_id),
    )
    .await?;

    Ok(Redirect::back())
}

pub async fn return_asset(user: Authenticated<User>, mut borrowing: Borrowing) -> laravel::Result<Redirect> {
    if !user.can_manage_borrowings().await? {
        return Err(laravel::abort(403));
    }
    if borrowing.status != "borrowed" {
        return Err(laravel::abort(409));
    }
    let mut asset = Asset::find(borrowing.asset_id).await?;
    update!(borrowing {
        status: "returned",
        returned_at: Some(laravel::now())
    })
    .await?;
    if let Some(asset) = &mut asset {
        update!(asset { status: "available" }).await?;
    }
    let activity_type = if borrowing.movement_type == "request" { "Permintaan" } else { "Peminjaman" };
    record_activity(
        &user,
        if borrowing.movement_type == "request" { "Permintaan diselesaikan" } else { "Aset dikembalikan" },
        activity_type,
        Some(borrowing.id),
        format!("{} untuk aset ID {} selesai.", activity_type, borrowing.asset_id),
    )
    .await?;

    Ok(Redirect::back())
}
