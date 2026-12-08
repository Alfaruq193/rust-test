use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .alter("assets", |table| {
            table.string("unit").default("Unit");
        })
        .await
}
