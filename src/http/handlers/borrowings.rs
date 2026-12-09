use laravel::auth::Authenticated;
use laravel::db;
use laravel::inertia::{self, Page, props};
use laravel::model::{create, update};
use laravel::prelude::*;
use laravel::validation::ValidatesRequest;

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
pub struct StoreBorrowing {
    #[validate(required, exists(Asset::id))]
    pub asset_id: u64,
    #[validate(required, max_length(255))]
    pub borrower_name: String,
    #[validate(max_length(255))]
    pub department: Option<String>,
    #[validate(required)]
    pub borrowed_at: laravel::time::Timestamp,
    #[validate(required, after_or_equal(borrowed_at))]
    pub due_date: laravel::time::Timestamp,
    #[validate(max_length(2000))]
    pub notes: Option<String>,
}

impl ValidatesRequest for StoreBorrowing {
    async fn authorize(request: &Request) -> laravel::Result<bool> {
        let Some(user) = request.user::<User>().await? else {
            return Ok(false);
        };
        user.can_create_borrowings().await
    }
}

#[laravel::input]
pub struct StoreRequest {
    #[validate(required, exists(Asset::id))]
    pub asset_id: u64,
    #[validate(required, max_length(255))]
    pub borrower_name: String,
    #[validate(max_length(255))]
    pub department: Option<String>,
    #[validate(required)]
    pub borrowed_at: laravel::time::Timestamp,
    #[validate(after_or_equal(borrowed_at))]
    pub due_date: Option<laravel::time::Timestamp>,
    #[validate(max_length(2000))]
    pub notes: Option<String>,
}

impl ValidatesRequest for StoreRequest {
    async fn authorize(request: &Request) -> laravel::Result<bool> {
        let Some(user) = request.user::<User>().await? else {
            return Ok(false);
        };
        user.can_create_requests().await
    }
}

pub async fn store(user: Authenticated<User>, Valid(input): Valid<StoreBorrowing>) -> laravel::Result<Redirect> {
    if !user.can_create_borrowings().await? {
        return Err(laravel::abort(403));
    }
    store_movement((*user).clone(), input, "loan").await
}

pub async fn store_request(user: Authenticated<User>, Valid(input): Valid<StoreRequest>) -> laravel::Result<Redirect> {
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

async fn store_movement(user: User, input: StoreBorrowing, movement_type: &'static str) -> laravel::Result<Redirect> {
    db::transaction(async |_| {
        let Some(mut asset) = Asset::query()
            .filter(Asset::id.eq(input.asset_id))
            .lock_for_update()
            .first()
            .await?
        else {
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
        let activity_type = if movement_type == "request" {
            "Permintaan"
        } else {
            "Peminjaman"
        };
        record_activity(
            &user,
            if movement_type == "request" {
                "Permintaan diajukan"
            } else {
                "Peminjaman diajukan"
            },
            activity_type,
            Some(movement.id),
            format!(
                "{} mengajukan {} untuk aset {} ({}).",
                user.name,
                activity_type.to_lowercase(),
                asset.name,
                asset.asset_code
            ),
        )
        .await?;
        Ok(())
    })
    .await?;

    Ok(Redirect::back())
}

pub async fn approve(user: Authenticated<User>, borrowing: Borrowing) -> laravel::Result<Redirect> {
    if !user.can_manage_borrowings().await? {
        return Err(laravel::abort(403));
    }
    let borrowing_id = borrowing.id;
    db::transaction(async |_| {
        let Some(mut borrowing) = Borrowing::query()
            .filter(Borrowing::id.eq(borrowing_id))
            .lock_for_update()
            .first()
            .await?
        else {
            return Err(laravel::abort(404));
        };
        if borrowing.status != "pending" {
            return Err(laravel::abort(409));
        }
        let mut asset = Asset::query()
            .filter(Asset::id.eq(borrowing.asset_id))
            .lock_for_update()
            .first()
            .await?;
        update!(borrowing { status: "borrowed" }).await?;
        if let Some(asset) = &mut asset {
            update!(asset { status: "borrowed" }).await?;
        }
        let activity_type = if borrowing.movement_type == "request" {
            "Permintaan"
        } else {
            "Peminjaman"
        };
        record_activity(
            &user,
            "Transaksi disetujui",
            activity_type,
            Some(borrowing.id),
            format!("{} untuk aset ID {} disetujui.", activity_type, borrowing.asset_id),
        )
        .await?;
        Ok(())
    })
    .await?;

    Ok(Redirect::back())
}

pub async fn reject(user: Authenticated<User>, borrowing: Borrowing) -> laravel::Result<Redirect> {
    if !user.can_manage_borrowings().await? {
        return Err(laravel::abort(403));
    }
    let borrowing_id = borrowing.id;
    db::transaction(async |_| {
        let Some(mut borrowing) = Borrowing::query()
            .filter(Borrowing::id.eq(borrowing_id))
            .lock_for_update()
            .first()
            .await?
        else {
            return Err(laravel::abort(404));
        };
        if borrowing.status != "pending" {
            return Err(laravel::abort(409));
        }
        let mut asset = Asset::query()
            .filter(Asset::id.eq(borrowing.asset_id))
            .lock_for_update()
            .first()
            .await?;
        update!(borrowing { status: "rejected" }).await?;
        if let Some(asset) = &mut asset {
            update!(asset { status: "available" }).await?;
        }
        let activity_type = if borrowing.movement_type == "request" {
            "Permintaan"
        } else {
            "Peminjaman"
        };
        record_activity(
            &user,
            "Transaksi ditolak",
            activity_type,
            Some(borrowing.id),
            format!("{} untuk aset ID {} ditolak.", activity_type, borrowing.asset_id),
        )
        .await?;
        Ok(())
    })
    .await?;

    Ok(Redirect::back())
}

pub async fn return_asset(user: Authenticated<User>, borrowing: Borrowing) -> laravel::Result<Redirect> {
    if !user.can_manage_borrowings().await? {
        return Err(laravel::abort(403));
    }
    let borrowing_id = borrowing.id;
    db::transaction(async |_| {
        let Some(mut borrowing) = Borrowing::query()
            .filter(Borrowing::id.eq(borrowing_id))
            .lock_for_update()
            .first()
            .await?
        else {
            return Err(laravel::abort(404));
        };
        if borrowing.status != "borrowed" {
            return Err(laravel::abort(409));
        }
        let mut asset = Asset::query()
            .filter(Asset::id.eq(borrowing.asset_id))
            .lock_for_update()
            .first()
            .await?;
        update!(borrowing {
            status: "returned",
            returned_at: Some(laravel::now())
        })
        .await?;
        if let Some(asset) = &mut asset {
            update!(asset { status: "available" }).await?;
        }
        let activity_type = if borrowing.movement_type == "request" {
            "Permintaan"
        } else {
            "Peminjaman"
        };
        record_activity(
            &user,
            if borrowing.movement_type == "request" {
                "Permintaan diselesaikan"
            } else {
                "Aset dikembalikan"
            },
            activity_type,
            Some(borrowing.id),
            format!("{} untuk aset ID {} selesai.", activity_type, borrowing.asset_id),
        )
        .await?;
        Ok(())
    })
    .await?;

    Ok(Redirect::back())
}
