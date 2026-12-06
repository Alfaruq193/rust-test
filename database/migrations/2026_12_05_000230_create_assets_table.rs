use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("assets", |table| {
            table.id();
            table.string("asset_code").unique();
            table.string("name");
            table.string("category");
            table.string("serial_number").nullable();
            table.string("status").index(); // available, borrowed, maintenance, retired
            table.string("location").nullable();
            table.timestamps();
        })
        .await
}