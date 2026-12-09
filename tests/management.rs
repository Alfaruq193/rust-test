use app::models::{ActivityLog, Asset, Borrowing, User};
use laravel::model::create;
use laravel::testing::prelude::*;

#[laravel::test]
async fn category_changes_are_applied_to_existing_assets(app: Application) -> laravel::Result<()> {
    let admin = create!(User {
        name: "Asset Admin",
        ite_id: "ITE-CATEGORY-ADMIN",
        email: "category-admin@example.test",
        role: "admin",
        password: "password",
    })
    .await?;

    app.post("/categories")
        .acting_as(&admin)
        .form([("name", "Computer")])
        .await
        .assert_redirect();
    app.post("/assets")
        .acting_as(&admin)
        .form([
            ("asset_code", "AST-CATEGORY"),
            ("name", "Office laptop"),
            ("category", "Computer"),
        ])
        .await
        .assert_redirect_to("/");
    app.assert_database_has(
        "assets",
        json!({ "asset_code": "AST-CATEGORY", "category": "Computer" }),
    )
    .await;

    let category: app::models::Category = app::models::Category::query()
        .filter(app::models::Category::name.eq("Computer"))
        .first()
        .await?
        .expect("the category was created");
    app.put(format!("/categories/{}", category.id))
        .acting_as(&admin)
        .form([("name", "Computing")])
        .await
        .assert_redirect();
    app.assert_database_has(
        "assets",
        json!({ "asset_code": "AST-CATEGORY", "category": "Computing" }),
    )
    .await;
    let asset = Asset::query()
        .filter(Asset::asset_code.eq("AST-CATEGORY"))
        .first()
        .await?
        .expect("the asset was created");
    app.put(format!("/assets/{}", asset.id))
        .acting_as(&admin)
        .from("/assets")
        .form([
            ("name", "Updated office laptop"),
            ("category", "Computing"),
            ("location", "Floor 2"),
        ])
        .await
        .assert_redirect_back();
    app.assert_database_has(
        "assets",
        json!({ "id": asset.id, "name": "Updated office laptop", "location": "Floor 2" }),
    )
    .await;
    app.delete(format!("/categories/{}", category.id))
        .acting_as(&admin)
        .await
        .assert_status(409);

    Ok(())
}

#[laravel::test]
async fn users_can_update_their_profile(app: Application) -> laravel::Result<()> {
    let user = create!(User {
        name: "Before Name",
        ite_id: "ITE-PROFILE-USER",
        email: "profile@example.test",
        role: "user",
        password: "password",
    })
    .await?;

    app.put("/profile")
        .acting_as(&user)
        .form([
            ("name", "After Name"),
            ("ite_id", "ITE-PROFILE-UPDATED"),
            ("email", "updated-profile@example.test"),
            ("password", "new-password-123"),
        ])
        .await
        .assert_redirect();
    app.assert_database_has(
        "users",
        json!({ "id": user.id, "name": "After Name", "ite_id": "ITE-PROFILE-UPDATED", "email": "updated-profile@example.test" }),
    )
    .await;

    app.put("/profile")
        .acting_as(&user)
        .form([
            ("name", "After Name"),
            ("ite_id", "ITE-PROFILE-UPDATED"),
            ("email", "updated-profile@example.test"),
        ])
        .await
        .assert_redirect();

    app.post("/login")
        .form([("ite_id", "ITE-PROFILE-UPDATED"), ("password", "new-password-123")])
        .await
        .assert_redirect_to("/");
    Ok(())
}

#[laravel::test]
async fn super_admin_can_create_accounts_and_cannot_remove_the_last_super_admin(
    app: Application,
) -> laravel::Result<()> {
    let super_admin = create!(User {
        name: "Primary Admin",
        ite_id: "ITE-PRIMARY-ADMIN",
        email: "primary-admin@example.test",
        role: "super_admin",
        password: "password",
    })
    .await?;

    app.post("/users")
        .acting_as(&super_admin)
        .form([
            ("name", "New User"),
            ("ite_id", "ITE-NEW-USER"),
            ("email", "new-user@example.test"),
            ("password", "secure-password"),
            ("role", "user"),
        ])
        .await
        .assert_redirect();
    app.assert_database_has("users", json!({ "email": "new-user@example.test", "role": "user" }))
        .await;

    app.put(format!("/users/{}", super_admin.id))
        .acting_as(&super_admin)
        .form([
            ("name", "Primary Admin"),
            ("ite_id", "ITE-PRIMARY-ADMIN"),
            ("email", "primary-admin@example.test"),
            ("role", "admin"),
        ])
        .await
        .assert_status(409);
    Ok(())
}

#[laravel::test]
async fn deleting_a_user_keeps_borrowing_history_and_protects_super_admins(app: Application) -> laravel::Result<()> {
    let super_admin = create!(User {
        name: "Delete Manager",
        ite_id: "ITE-DELETE-MANAGER",
        email: "delete-manager@example.test",
        role: "super_admin",
        password: "password",
    })
    .await?;
    let user = create!(User {
        name: "Account to Delete",
        ite_id: "ITE-DELETE-USER",
        email: "delete-user@example.test",
        role: "user",
        password: "password",
    })
    .await?;
    let asset = create!(Asset {
        asset_code: "AST-DELETE-USER",
        name: "Borrowed laptop",
        category: "Laptop",
        unit: "Unit",
        serial_number: None::<String>,
        status: "borrowed",
        location: None::<String>,
    })
    .await?;
    let borrowing = create!(Borrowing {
        asset_id: asset.id,
        requested_by: Some(user.id),
        borrower_name: user.name.clone(),
        department: None::<String>,
        movement_type: "loan",
        borrowed_at: laravel::now(),
        due_date: laravel::now(),
        returned_at: None::<laravel::time::Timestamp>,
        status: "borrowed",
        notes: None::<String>,
    })
    .await?;

    app.delete(format!("/users/{}", user.id))
        .acting_as(&super_admin)
        .await
        .assert_redirect();

    assert!(User::find(user.id).await?.is_none());
    app.assert_database_has(
        "borrowings",
        json!({ "id": borrowing.id, "requested_by": null, "borrower_name": "Account to Delete" }),
    )
    .await;

    app.delete(format!("/users/{}", super_admin.id))
        .acting_as(&super_admin)
        .await
        .assert_forbidden();
    Ok(())
}

#[laravel::test]
async fn assets_can_be_edited_and_deleted_with_database_sync(app: Application) -> laravel::Result<()> {
    let admin = create!(User {
        name: "Inventory Admin",
        ite_id: "ITE-INVENTORY-ADMIN",
        email: "inventory-admin@example.test",
        role: "admin",
        password: "password",
    })
    .await?;
    let ordinary = create!(User {
        name: "Inventory Viewer",
        ite_id: "ITE-INVENTORY-USER",
        email: "inventory-user@example.test",
        role: "user",
        password: "password",
    })
    .await?;
    let asset = create!(Asset {
        asset_code: "AST-SYNC-001",
        name: "MacBook Air M2",
        category: "Laptop",
        unit: "Unit",
        serial_number: Some("SN-OLD-001".to_string()),
        status: "available",
        location: Some("Gudang IT".to_string()),
    })
    .await?;

    app.put(format!("/assets/{}", asset.id))
        .acting_as(&ordinary)
        .from("/assets")
        .form([
            ("asset_code", "AST-SYNC-FORBIDDEN"),
            ("name", "Forbidden Edit"),
            ("category", "Laptop"),
        ])
        .await
        .assert_forbidden();
    app.delete(format!("/assets/{}", asset.id))
        .acting_as(&ordinary)
        .from("/assets")
        .await
        .assert_forbidden();

    app.put(format!("/assets/{}", asset.id))
        .acting_as(&admin)
        .from("/assets")
        .form([
            ("asset_code", "AST-SYNC-002"),
            ("name", "MacBook Pro M3"),
            ("category", "Ultrabook"),
            ("serial_number", "SN-NEW-002"),
            ("location", "Lantai 3"),
        ])
        .await
        .assert_redirect_back();

    app.assert_database_has(
        "assets",
        json!({
            "id": asset.id,
            "asset_code": "AST-SYNC-002",
            "name": "MacBook Pro M3",
            "category": "Ultrabook",
            "serial_number": "SN-NEW-002",
            "location": "Lantai 3",
        }),
    )
    .await;
    app.assert_database_has("categories", json!({ "name": "Ultrabook" }))
        .await;
    assert_eq!(
        ActivityLog::query()
            .filter(ActivityLog::action.eq("Aset diperbarui"))
            .filter(ActivityLog::entity_id.eq(Some(asset.id)))
            .count()
            .await?,
        1
    );

    let borrowing = create!(Borrowing {
        asset_id: asset.id,
        requested_by: Some(ordinary.id),
        borrower_name: ordinary.name.clone(),
        department: Some("IT".to_string()),
        movement_type: "loan",
        borrowed_at: laravel::now(),
        due_date: laravel::now(),
        returned_at: Some(laravel::now()),
        status: "returned",
        notes: None::<String>,
    })
    .await?;

    app.get("/assets")
        .acting_as(&ordinary)
        .await
        .assert_inertia()
        .component("Assets")
        .has("assets")
        .has("categories")
        .has("borrowings")
        .has_count("borrowings", 1);

    app.delete(format!("/assets/{}", asset.id))
        .acting_as(&admin)
        .from("/assets")
        .await
        .assert_redirect_back();

    assert!(Asset::find(asset.id).await?.is_none());
    assert!(Borrowing::find(borrowing.id).await?.is_none());
    assert_eq!(
        ActivityLog::query()
            .filter(ActivityLog::action.eq("Aset dihapus"))
            .filter(ActivityLog::entity_id.eq(Some(asset.id)))
            .count()
            .await?,
        1
    );

    app.post("/assets")
        .acting_as(&admin)
        .from("/assets")
        .form([
            ("asset_code", "AST-FROM-ASSETS"),
            ("name", "Switch 24 Port"),
            ("category", "Network"),
        ])
        .await
        .assert_redirect_back();

    let created = Asset::query()
        .filter(Asset::asset_code.eq("AST-FROM-ASSETS"))
        .first()
        .await?
        .expect("asset created from /assets");
    app.post(format!("/assets/{}/available", created.id))
        .acting_as(&admin)
        .await
        .assert_status(409);
    app.post(format!("/assets/{}/maintenance", created.id))
        .acting_as(&admin)
        .from("/assets")
        .await
        .assert_redirect_back();
    app.post(format!("/assets/{}/maintenance", created.id))
        .acting_as(&admin)
        .await
        .assert_status(409);

    Ok(())
}

#[laravel::test]
async fn unit_categories_sync_with_assets_and_block_deletion_when_in_use(app: Application) -> laravel::Result<()> {
    let admin = create!(User {
        name: "Unit Admin",
        ite_id: "ITE-UNIT-ADMIN",
        email: "unit-admin@example.test",
        role: "admin",
        password: "password",
    })
    .await?;

    app.post("/units")
        .acting_as(&admin)
        .form([("name", "Pcs")])
        .await
        .assert_redirect();

    app.get("/categories")
        .acting_as(&admin)
        .await
        .assert_inertia()
        .component("Categories")
        .has("categories")
        .has("units")
        .has_count("units", 1);

    app.post("/assets")
        .acting_as(&admin)
        .from("/assets")
        .form([
            ("asset_code", "AST-UNIT-001"),
            ("name", "HDMI Cable"),
            ("category", "Aksesoris"),
            ("unit", "Pcs"),
        ])
        .await
        .assert_redirect_back();

    app.assert_database_has("assets", json!({ "asset_code": "AST-UNIT-001", "unit": "Pcs" }))
        .await;

    let unit = app::models::Unit::query()
        .filter(app::models::Unit::name.eq("Pcs"))
        .first()
        .await?
        .expect("unit created");

    app.put(format!("/units/{}", unit.id))
        .acting_as(&admin)
        .form([("name", "Unit Kerja")])
        .await
        .assert_redirect();

    app.assert_database_has("assets", json!({ "asset_code": "AST-UNIT-001", "unit": "Unit Kerja" }))
        .await;

    app.delete(format!("/units/{}", unit.id))
        .acting_as(&admin)
        .await
        .assert_status(409);

    Ok(())
}

#[laravel::test]
async fn active_or_pending_assets_cannot_be_deleted(app: Application) -> laravel::Result<()> {
    let admin = create!(User {
        name: "Delete Guard Admin",
        ite_id: "ITE-DEL-GUARD",
        email: "del-guard@example.test",
        role: "admin",
        password: "password",
    })
    .await?;
    let borrowed = create!(Asset {
        asset_code: "AST-DEL-BORROWED",
        name: "Borrowed Asset",
        category: "Laptop",
        unit: "Unit",
        serial_number: None::<String>,
        status: "borrowed",
        location: None::<String>,
    })
    .await?;
    let pending = create!(Asset {
        asset_code: "AST-DEL-PENDING",
        name: "Pending Asset",
        category: "Laptop",
        unit: "Unit",
        serial_number: None::<String>,
        status: "pending",
        location: None::<String>,
    })
    .await?;

    app.delete(format!("/assets/{}", borrowed.id))
        .acting_as(&admin)
        .await
        .assert_status(409);
    app.delete(format!("/assets/{}", pending.id))
        .acting_as(&admin)
        .await
        .assert_status(409);

    assert!(Asset::find(borrowed.id).await?.is_some());
    assert!(Asset::find(pending.id).await?.is_some());
    Ok(())
}
