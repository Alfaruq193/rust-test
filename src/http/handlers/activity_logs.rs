use laravel::auth::Authenticated;
use laravel::inertia::{self, Page, props};

use crate::models::{ActivityLog, User};

pub async fn index(user: Authenticated<User>) -> laravel::Result<Page> {
    if !user.can_view_activity_logs().await? {
        return Err(laravel::abort(403));
    }

    let activities = if user.role == "super_admin" {
        ActivityLog::query()
            .order_by(ActivityLog::created_at.desc())
            .get()
            .await?
    } else {
        ActivityLog::query()
            .filter(ActivityLog::actor_role.ne("super_admin"))
            .order_by(ActivityLog::created_at.desc())
            .get()
            .await?
    };

    Ok(inertia::render("ActivityLogs", props! { activities }))
}
