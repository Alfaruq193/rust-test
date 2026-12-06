use app::models::User;
use laravel::model::create;
use laravel::testing::prelude::*;

#[laravel::test]
async fn users_can_log_in_and_log_out(app: Application) -> laravel::Result<()> {
    let user = create!(User {
        name: "Login User",
        ite_id: "ITE-LOGIN-01",
        email: "login@example.test",
        role: "user",
        password: "correct-password",
    })
    .await?;

    app.post("/login")
        .form([("ite_id", "ITE-LOGIN-01"), ("password", "correct-password")])
        .await
        .assert_redirect_to("/")
        .assert_authenticated_as(&user);

    app.post("/logout").await.assert_redirect_to("/login").assert_guest();
    Ok(())
}
