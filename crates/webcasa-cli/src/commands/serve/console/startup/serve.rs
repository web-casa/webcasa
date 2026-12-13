// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

//! Step 9: install the assembled routers where other components reach them,
//! bind the listeners and serve until shutdown.

use super::*;

/// What [`serve`] needs besides the plugins and the assembled routers.
pub(super) struct ServeInputs {
    pub(super) db: Arc<DbConnection>,
    pub(super) config: Arc<ServerConfig>,
    pub(super) cookie_crypto: Arc<CookieCrypto>,
    pub(super) ready_flag: Arc<std::sync::atomic::AtomicBool>,
    pub(super) post_init: PostInit,
    pub(super) startup_state: Arc<webcasa_core::console_startup::ConsoleStartupState>,
}

/// Start the platform-console listener when configured, hand the console
/// router to the console-proxy dispatcher and the API to external plugins,
/// then bind the public-only, public and admin listeners, flip `/readyz` and
/// serve until the shutdown signal.
pub(super) async fn serve(
    _plugin_manager: &PluginManager,
    routers: ConsoleRouters,
    inputs: ServeInputs,
) -> anyhow::Result<()> {
    let ConsoleRouters {
        ingress_app,
        public_app,
        admin_app,
        platform_router,
        console_router: _,
        plugin_api_router: _,
        admin_gate_handle,
    } = routers;
    let ServeInputs {
        db: _,
        config,
        cookie_crypto: _,
        ready_flag,
        post_init: _,
        startup_state,
    } = inputs;

    if let (Some(router), Some(addr)) = (platform_router, PLATFORM_CONSOLE_ADDR.get()) {
        let platform_app = Router::new()
            .nest("/api", router)
            .fallback(serve_original_console)
            .layer(axum::middleware::from_fn(track_server_errors))
            .layer(axum::middleware::from_fn_with_state(
                admin_gate_handle.clone(),
                crate::commands::serve::admin_gate::admin_gate,
            ));
        let listener = bind_console_listener(addr).await?;
        info!("Platform console (original Web.Casa UI) listening on {addr}");
        tokio::spawn(async move {
            if let Err(e) = axum::serve(
                listener,
                platform_app.into_make_service_with_connect_info::<std::net::SocketAddr>(),
            )
            .await
            {
                tracing::error!("Platform console listener failed: {e}");
            }
        });
    }

    info!("Plugin system initialized successfully with static file serving");

    let shutdown_signal = async move {
        #[cfg(unix)]
        {
            let mut sigterm =
                tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate()).ok();
            tokio::select! {
                _ = tokio::signal::ctrl_c() => {
                    info!("Console API received SIGINT, stopping background services...");
                }
                _ = async {
                    if let Some(ref mut stream) = sigterm {
                        stream.recv().await;
                    } else {
                        std::future::pending::<()>().await;
                    }
                } => {
                    info!("Console API received SIGTERM, stopping background services...");
                }
            }
        }
        #[cfg(not(unix))]
        {
            let _ = tokio::signal::ctrl_c().await;
            info!("Console API received shutdown signal, stopping background services...");
        }
    }
    .shared();

    // Bound before `/readyz` flips, so a proxy that is told the console is
    // ready can already reach the public-only surface.
    let ingress = match (config.public_surface_address(), ingress_app) {
        (Some(address), Some(app)) => {
            let listener = bind_console_listener(address).await?;
            info!(
                "Console PUBLIC-ONLY API server listening on {} (third-party callbacks, ADR-051)",
                address
            );
            Some((listener, app))
        }
        _ => None,
    };
    let ingress_fut = serve_public_only(ingress, shutdown_signal.clone());

    match config.console_admin_address.as_deref() {
        Some(admin_addr) if !admin_addr.is_empty() => {
            // Two-listener mode: public + admin on separate addresses.
            let public_listener = bind_console_listener(&config.console_address).await?;
            info!(
                "Console PUBLIC API server listening on {}",
                config.console_address
            );
            let admin_listener = bind_console_listener(admin_addr).await?;
            info!("Console ADMIN API server listening on {}", admin_addr);

            // Routers, middleware, and both listeners are ready; flip
            // `/readyz` to 200. `ready_signal` already fired earlier, right
            // after plugin init -- see that call site for why the two are
            // deliberately decoupled.
            ready_flag.store(true, std::sync::atomic::Ordering::Relaxed);
            startup_state.mark_running();

            // On its own, the public surface has no fallback: an unknown
            // route would be a bare 404. (In single-listener mode the admin
            // app's fallback answers it.)
            let public_app = public_app.fallback(webcasa_core::api_problems::api_route_not_found);
            let public_fut = axum::serve(
                public_listener,
                public_app.into_make_service_with_connect_info::<std::net::SocketAddr>(),
            )
            .with_graceful_shutdown(shutdown_signal.clone());

            let admin_fut = axum::serve(
                admin_listener,
                admin_app.into_make_service_with_connect_info::<std::net::SocketAddr>(),
            )
            .with_graceful_shutdown(shutdown_signal);

            tokio::try_join!(public_fut, admin_fut, ingress_fut)?;
        }
        _ => {
            // Single-listener mode (backwards compatible): merge public + admin
            // and serve from `console_address`. Admin gate still applies if
            // configured, but it now gates the merged surface — operators who
            // want network-layer isolation should set TEMPS_CONSOLE_ADMIN_ADDRESS.
            let merged = Router::new().merge(public_app).merge(admin_app);

            let listener = bind_console_listener(&config.console_address).await?;
            info!("Console API server listening on {}", config.console_address);

            // Routers, middleware, and the listener are ready; flip `/readyz`
            // to 200. `ready_signal` already fired earlier, right after
            // plugin init -- see that call site for why the two are
            // deliberately decoupled.
            ready_flag.store(true, std::sync::atomic::Ordering::Relaxed);
            startup_state.mark_running();

            let console_fut = axum::serve(
                listener,
                merged.into_make_service_with_connect_info::<std::net::SocketAddr>(),
            )
            .with_graceful_shutdown(shutdown_signal);

            tokio::try_join!(console_fut, ingress_fut)?;
        }
    }

    info!("Console API server exited");
    Ok(())
}
