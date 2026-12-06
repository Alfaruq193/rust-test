use laravel::model::{create, model};
use laravel::time::Timestamp;

use crate::models::User;

#[model]
pub struct ActivityLog {
    pub id: u64,
    pub actor_id: Option<u64>,
    pub actor_name: String,
    pub actor_role: String,
    pub action: String,
    pub entity_type: String,
    pub entity_id: Option<u64>,
    pub description: String,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

pub async fn record_activity(
    actor: &User,
    action: &str,
    entity_type: &str,
    entity_id: Option<u64>,
    description: String,
) -> laravel::Result<()> {
    let actor_id = actor.id;
    let actor_name = actor.name.clone();
    let actor_role = actor.role.clone();
    create!(ActivityLog {
        actor_id: Some(actor_id),
        actor_name,
        actor_role,
        action: action.to_string(),
        entity_type: entity_type.to_string(),
        entity_id,
        description,
    })
    .await?;
    Ok(())
}
