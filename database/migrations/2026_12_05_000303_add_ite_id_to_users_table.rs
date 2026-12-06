use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .alter("users", |table| {
            table.string("ite_id").nullable().unique();
        })
        .await?;

    tx.query("UPDATE users SET ite_id = 'ITE-' || id::text WHERE ite_id IS NULL")
        .update()
        .await?;

    Ok(())
}
