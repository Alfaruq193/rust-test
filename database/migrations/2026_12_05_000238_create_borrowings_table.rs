use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("borrowings", |table| {
            table.id();
            table.foreign_id("asset_id").constrained();
            table.string("borrower_name");
            table.string("department").nullable();
            table.timestamp("borrowed_at");
            table.timestamp("due_date");
            table.timestamp("returned_at").nullable();
            table.string("status").index(); // borrowed, returned, overdue
            table.text("notes").nullable();
            table.timestamps();
        })
        .await
}
