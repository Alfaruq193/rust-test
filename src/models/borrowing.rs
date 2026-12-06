use laravel::model::{BelongsTo, model};
use laravel::time::Timestamp;

use crate::models::Asset;

#[model]
pub struct Borrowing {
    pub id: u64,
    pub asset_id: u64,
    pub requested_by: Option<u64>,
    pub borrower_name: String,
    pub department: Option<String>,
    pub movement_type: String,
    pub borrowed_at: Timestamp,
    pub due_date: Timestamp,
    pub returned_at: Option<Timestamp>,
    pub status: String,
    pub notes: Option<String>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub asset: BelongsTo<Asset>,
}
