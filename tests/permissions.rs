use app::models::{Asset, RolePermission, User};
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
        .has_count("permission_catalog", 11)
        .has_count("role_permissions", 3)
        .has_count("editable_roles", 2);

    Ok(())
}

#[laravel::test]
async fn create_requests_permission_is_enforced_independently_from_create_borrowings(
    app: Application,
) -> laravel::Result<()> {
    let admin = user("admin", "perm-req-admin@example.test").await?;
    let ordinary = user("user", "perm-req-user@example.test").await?;
    let asset = create!(Asset {
        asset_code: "AST-PERM-REQ",
        name: "Request Permission Laptop",
        category: "Laptop",
        unit: "Unit",
        serial_number: None::<String>,
        status: "available",
        location: Some("Gudang IT".to_string()),
    })
    .await?;

    app.put("/roles/user/permissions")
        .acting_as(&admin)
        .json(json!({ "permissions": ["view_assets", "create_requests"] }))
        .await
        .assert_redirect();

    app.get("/requests").acting_as(&ordinary).await.assert_ok();
    app.post("/borrowings")
        .acting_as(&ordinary)
        .form([
            ("asset_id", asset.id.to_string()),
            ("borrower_name", ordinary.name.clone()),
            ("borrowed_at", "2026-12-07T09:00:00.000Z".to_string()),
            ("due_date", "2026-12-10T23:59:59.000Z".to_string()),
        ])
        .await
        .assert_forbidden();
    app.post("/requests")
        .acting_as(&ordinary)
        .form([
            ("asset_id", asset.id.to_string()),
            ("borrower_name", ordinary.name.clone()),
            ("borrowed_at", "2026-12-07T09:00:00.000Z".to_string()),
        ])
        .await
        .assert_redirect();

    app.put("/roles/user/permissions")
        .acting_as(&admin)
        .json(json!({ "permissions": ["view_assets", "create_borrowings"] }))
        .await
        .assert_redirect();

    let second_asset = create!(Asset {
        asset_code: "AST-PERM-REQ-2",
        name: "Loan Only Laptop",
        category: "Laptop",
        unit: "Unit",
        serial_number: None::<String>,
        status: "available",
        location: None::<String>,
    })
    .await?;

    app.get("/requests").acting_as(&ordinary).await.assert_forbidden();
    app.post("/requests")
        .acting_as(&ordinary)
        .form([
            ("asset_id", second_asset.id.to_string()),
            ("borrower_name", ordinary.name.clone()),
            ("borrowed_at", "2026-12-07T09:00:00.000Z".to_string()),
        ])
        .await
        .assert_forbidden();

    Ok(())
}
