use app::models::{User, activity_log::record_activity};
use laravel::model::create;
use laravel::testing::prelude::*;

async fn user(role: &'static str, email: &'static str) -> laravel::Result<User> {
    create!(User {
        name: role,
        ite_id: format!("ITE-{role}"),
        email,
        role,
        password: "password",
    })
    .await
}

#[laravel::test]
async fn role_access_matches_each_feature(app: Application) -> laravel::Result<()> {
    let ordinary = user("user", "ordinary@example.test").await?;
    let admin = user("admin", "admin-access@example.test").await?;
    let super_admin = user("super_admin", "super@example.test").await?;

    app.get("/assets").acting_as(&ordinary).await.assert_ok();
    app.get("/borrowings").acting_as(&ordinary).await.assert_ok();
    app.get("/schedule").acting_as(&ordinary).await.assert_ok();
    app.get("/profile").acting_as(&ordinary).await.assert_ok();
    app.get("/categories").acting_as(&ordinary).await.assert_forbidden();
    app.get("/reports").acting_as(&ordinary).await.assert_forbidden();
    app.get("/users").acting_as(&ordinary).await.assert_forbidden();
    app.get("/settings").acting_as(&ordinary).await.assert_forbidden();
    app.get("/requests").acting_as(&ordinary).await.assert_ok();
    app.get("/activity-logs").acting_as(&ordinary).await.assert_forbidden();

    app.get("/assets").acting_as(&admin).await.assert_ok();
    app.get("/categories").acting_as(&admin).await.assert_ok();
    app.get("/reports").acting_as(&admin).await.assert_ok();
    app.get("/users").acting_as(&admin).await.assert_ok();
    app.get("/settings").acting_as(&admin).await.assert_forbidden();
    app.get("/activity-logs").acting_as(&admin).await.assert_ok();

    app.get("/users").acting_as(&super_admin).await.assert_ok();
    app.get("/settings").acting_as(&super_admin).await.assert_ok();
    app.get("/activity-logs").acting_as(&super_admin).await.assert_ok();
    Ok(())
}

#[laravel::test]
async fn activity_logs_are_scoped_by_viewer_role(app: Application) -> laravel::Result<()> {
    let ordinary = user("user", "log-user@example.test").await?;
    let admin = user("admin", "log-admin@example.test").await?;
    let super_admin = user("super_admin", "log-super@example.test").await?;

    record_activity(&ordinary, "Aktivitas user", "Aset", None, "Log user".to_string()).await?;
    record_activity(&admin, "Aktivitas admin", "Aset", None, "Log admin".to_string()).await?;
    record_activity(
        &super_admin,
        "Aktivitas superadmin",
        "Aset",
        None,
        "Log superadmin".to_string(),
    )
    .await?;

    app.get("/activity-logs")
        .acting_as(&admin)
        .await
        .assert_inertia()
        .component("ActivityLogs")
        .has_count("activities", 2);
    app.get("/activity-logs")
        .acting_as(&super_admin)
        .await
        .assert_inertia()
        .component("ActivityLogs")
        .has_count("activities", 3);
    Ok(())
}
