use app::models::{RolePermission, User};
use laravel::model::create;
use laravel::testing::prelude::*;

async fn user(role: &'static str, email: &'static str) -> laravel::Result<User> {
    create!(User {
        name: role,
        ite_id: format!("ITE-{}", email.to_uppercase().replace(['@', '.'], "-")),
        email,
        role,
        password: "password",
    })
    .await
}

#[laravel::test]
async fn admins_can_edit_user_permissions_and_super_admins_can_edit_admin_permissions(
    app: Application,
) -> laravel::Result<()> {
    let admin = user("admin", "perm-admin@example.test").await?;
    let super_admin = user("super_admin", "perm-super@example.test").await?;

    app.put("/roles/user/permissions")
        .acting_as(&admin)
        .json(json!({ "permissions": ["view_borrowings"] }))
        .await
        .assert_redirect();
    assert_eq!(RolePermission::for_role("user").await?, vec!["view_borrowings"]);

    let ordinary = user("user", "perm-user@example.test").await?;
    app.get("/assets").acting_as(&ordinary).await.assert_forbidden();
    app.get("/borrowings").acting_as(&ordinary).await.assert_ok();

    app.put("/roles/admin/permissions")
        .acting_as(&admin)
        .json(json!({ "permissions": ["view_assets"] }))
        .await
        .assert_forbidden();

    app.put("/roles/admin/permissions")
        .acting_as(&super_admin)
        .json(json!({ "permissions": ["view_assets"] }))
        .await
        .assert_redirect();
    app.get("/reports").acting_as(&admin).await.assert_forbidden();
    app.get("/users").acting_as(&admin).await.assert_forbidden();
    app.get("/assets").acting_as(&admin).await.assert_ok();

    app.put("/roles/super_admin/permissions")
        .acting_as(&super_admin)
        .json(json!({ "permissions": ["view_assets"] }))
        .await
        .assert_forbidden();

    Ok(())
}

#[laravel::test]
async fn ordinary_users_cannot_edit_permissions_and_unknown_permissions_are_rejected(
    app: Application,
) -> laravel::Result<()> {
    let ordinary = user("user", "perm-viewer@example.test").await?;
    let super_admin = user("super_admin", "perm-owner@example.test").await?;

    app.put("/roles/user/permissions")
        .acting_as(&ordinary)
        .json(json!({ "permissions": ["view_assets"] }))
        .await
        .assert_forbidden();

    app.put("/roles/user/permissions")
        .acting_as(&super_admin)
        .json(json!({ "permissions": ["view_assets", "not_a_permission"] }))
        .await
        .assert_status(422);

    app.get("/users").acting_as(&ordinary).await.assert_forbidden();
    app.get("/activity-logs").acting_as(&ordinary).await.assert_forbidden();

    app.get("/users")
        .acting_as(&super_admin)
        .await
        .assert_inertia()
        .component("Users")
        .has("permission_catalog")
        .has_count("permission_catalog", 10)
        .has_count("role_permissions", 3)
        .has_count("editable_roles", 2);

    Ok(())
}
