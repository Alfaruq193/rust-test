use laravel::auth::{Authenticate, RedirectIfAuthenticated};
use laravel::http::middleware::PreventRequestForgery;
use laravel::prelude::*;

use crate::http::handlers::{assets, auth, borrowings, categories, units, users, welcome};

pub fn routes(route: &mut Router) {
    route.middleware(RedirectIfAuthenticated).group(|route| {
        route.get("/login", auth::login);
        route.post("/login", auth::authenticate);
    });

    route.middleware(Authenticate).group(|route| {
        route.get("/", welcome::show);
        route.get("/dashboard", welcome::show);
        route.post("/logout", auth::logout);
        route.get("/profile", auth::profile);
        route.put("/profile", auth::update_profile);
        route.get("/assets", assets::index);
        route.post("/categories", categories::store);
        route.put("/categories/{category}", categories::rename);
        route.delete("/categories/{category}", categories::destroy);
        route.get("/categories", categories::index);
        route.post("/units", units::store);
        route.put("/units/{unit}", units::rename);
        route.delete("/units/{unit}", units::destroy);
        route.post("/assets", assets::store);
        route.put("/assets/{asset}", assets::update_asset);
        route.delete("/assets/{asset}", assets::destroy);
        route.post("/assets/{asset}/maintenance", assets::maintenance);
        route.post("/assets/{asset}/available", assets::available);
        route.post("/borrowings", borrowings::store);
        route.get("/borrowings", borrowings::index);
        route.post("/requests", borrowings::store_request);
        route.get("/requests", crate::http::handlers::requests::index);
        route.post("/borrowings/{borrowing}/approve", borrowings::approve);
        route.post("/borrowings/{borrowing}/reject", borrowings::reject);
        route.post("/borrowings/{borrowing}/return", borrowings::return_asset);
        route.get("/schedule", crate::http::handlers::schedule::index);
        route.get("/reports", crate::http::handlers::reports::show);
        route.get("/activity-logs", crate::http::handlers::activity_logs::index);
        route.get("/settings", auth::settings);
        route.get("/users", users::index);
        route.post("/users", users::store);
        route.put("/users/{user}", users::update_user);
        route.delete("/users/{user}", users::destroy_user);
        route.put("/roles/{role}/permissions", users::update_permissions);
    });

    route
        .fallback(async || laravel::abort(404))
        .without_middleware::<PreventRequestForgery>();
}
