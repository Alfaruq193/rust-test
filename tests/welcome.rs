use laravel::model::create;
use laravel::testing::prelude::*;

use app::models::User;

#[laravel::test]
async fn guests_are_redirected_to_login(app: Application) {
    app.get("/").await.assert_redirect_to("/login");
}

#[laravel::test]
async fn an_authenticated_user_can_see_the_welcome_page(app: Application) -> laravel::Result<()> {
    let user = create!(User {
        name: "Test User",
        ite_id: "ITE-WELCOME-USER",
        email: "welcome@example.test",
        role: "user",
        password: "password",
    })
    .await?;

    app.get("/").acting_as(&user).await.assert_ok();
    Ok(())
}
