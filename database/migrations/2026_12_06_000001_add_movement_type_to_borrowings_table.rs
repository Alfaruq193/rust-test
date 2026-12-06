use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .alter("borrowings", |table| {
            table.string("movement_type").default("loan").index();
        })
        .await
}
