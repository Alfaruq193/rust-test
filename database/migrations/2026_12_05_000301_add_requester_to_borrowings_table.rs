use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .alter("borrowings", |table| {
            table.foreign_id("requested_by").nullable().references("users");
        })
        .await
}
