use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("activity_logs", |table| {
            table.id();
            table.big_integer("actor_id").nullable().index();
            table.string("actor_name");
            table.string("actor_role").index();
            table.string("action").index();
            table.string("entity_type").index();
            table.big_integer("entity_id").nullable();
            table.text("description");
            table.timestamps();
        })
        .await
}
