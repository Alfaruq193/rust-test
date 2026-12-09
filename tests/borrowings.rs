use app::models::{ActivityLog, Asset, Borrowing, User};
use laravel::model::create;
use laravel::testing::prelude::*;

#[laravel::test]
async fn borrowing_actions_follow_the_valid_status_transitions(app: Application) -> laravel::Result<()> {
    let admin = create!(User {
        name: "Asset Admin",
        ite_id: "ITE-BORROW-ADMIN",
        email: "admin@example.test",
        role: "admin",
        password: "password",
    })
    .await?;
    let requester = create!(User {
        name: "Requester",
        ite_id: "ITE-BORROW-USER",
        email: "requester@example.test",
        role: "user",
        password: "password",
    })
    .await?;
    let asset = create!(Asset {
        asset_code: "AST-TRANSITION",
        name: "Test laptop",
        category: "Laptop",
        unit: "Unit",
        serial_number: None::<String>,
        status: "pending",
        location: None::<String>,
    })
    .await?;
    let borrowing = create!(Borrowing {
        asset_id: asset.id,
        requested_by: Some(requester.id),
        borrower_name: "Requester",
        department: None::<String>,
        movement_type: "loan",
        borrowed_at: laravel::now(),
        due_date: laravel::now(),
        returned_at: None::<laravel::time::Timestamp>,
        status: "pending",
        notes: None::<String>,
    })
    .await?;

    app.post(format!("/borrowings/{}/approve", borrowing.id))
        .acting_as(&requester)
        .await
        .assert_forbidden();
    app.post(format!("/borrowings/{}/approve", borrowing.id))
        .acting_as(&admin)
        .await
        .assert_redirect();
    app.assert_database_has("borrowings", json!({ "id": borrowing.id, "status": "borrowed" }))
        .await;
    app.assert_database_has("assets", json!({ "id": asset.id, "status": "borrowed" }))
        .await;

    app.post(format!("/borrowings/{}/approve", borrowing.id))
        .acting_as(&admin)
        .await
        .assert_status(409);
    app.post(format!("/borrowings/{}/return", borrowing.id))
        .acting_as(&admin)
        .await
        .assert_redirect();
    app.assert_database_has("borrowings", json!({ "id": borrowing.id, "status": "returned" }))
        .await;
    app.assert_database_has("assets", json!({ "id": asset.id, "status": "available" }))
        .await;
    app.post(format!("/borrowings/{}/return", borrowing.id))
        .acting_as(&admin)
        .await
        .assert_status(409);

    Ok(())
}

#[laravel::test]
async fn asset_requests_are_stored_separately_from_loans(app: Application) -> laravel::Result<()> {
    let requester = create!(User {
        name: "Request Owner",
        ite_id: "ITE-ASSET-REQUEST",
        email: "request-owner@example.test",
        role: "user",
        password: "password",
    })
    .await?;
    let asset = create!(Asset {
        asset_code: "AST-REQUEST-001",
        name: "Request laptop",
        category: "Laptop",
        unit: "Unit",
        serial_number: None::<String>,
        status: "available",
        location: None::<String>,
    })
    .await?;

    app.post("/requests")
        .acting_as(&requester)
        .form([
            ("asset_id", asset.id.to_string()),
            ("borrower_name", "Request Owner".to_string()),
            ("borrowed_at", "2026-12-06T08:30:00.000Z".to_string()),
        ])
        .await
        .assert_redirect_to("/");

    app.assert_database_has(
        "borrowings",
        json!({ "asset_id": asset.id, "requested_by": requester.id, "movement_type": "request", "status": "pending" }),
    )
    .await;
    app.assert_database_has("assets", json!({ "id": asset.id, "status": "pending" }))
        .await;
    assert_eq!(
        ActivityLog::query()
            .filter(ActivityLog::action.eq("Permintaan diajukan"))
            .count()
            .await?,
        1
    );
    Ok(())
}

#[laravel::test]
async fn borrowing_rejects_due_date_before_borrowed_at(app: Application) -> laravel::Result<()> {
    let borrower = create!(User {
        name: "Date Check User",
        ite_id: "ITE-DATE-CHECK",
        email: "date-check@example.test",
        role: "user",
        password: "password",
    })
    .await?;
    let asset = create!(Asset {
        asset_code: "AST-DATE-CHECK",
        name: "Date Check Laptop",
        category: "Laptop",
        unit: "Unit",
        serial_number: None::<String>,
        status: "available",
        location: None::<String>,
    })
    .await?;

    app.post("/borrowings")
        .acting_as(&borrower)
        .json(json!({
            "asset_id": asset.id,
            "borrower_name": "Date Check User",
            "borrowed_at": "2026-12-10T10:00:00.000Z",
            "due_date": "2026-12-09T23:59:59.000Z",
        }))
        .await
        .assert_status(422);

    assert_eq!(
        Borrowing::query()
            .filter(Borrowing::asset_id.eq(asset.id))
            .count()
            .await?,
        0
    );
    Ok(())
}
