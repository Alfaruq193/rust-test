use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("role_permissions", |table| {
            table.id();
            table.string("role").unique();
            table.text("permissions");
            table.timestamps();
        })
        .await
}
