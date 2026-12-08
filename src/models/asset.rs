use laravel::model::{HasMany, model};
use laravel::time::Timestamp;

use crate::models::Borrowing;

#[model]
pub struct Asset {
    pub id: u64,
    pub asset_code: String,
    pub name: String,
    pub category: String,
    pub unit: String,
    pub serial_number: Option<String>,
    pub status: String,
    pub location: Option<String>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[has_many]
    pub borrowings: HasMany<Borrowing>,
}
