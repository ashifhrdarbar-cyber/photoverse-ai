#![allow(unused_imports)]

use tauri::{
    AppHandle, Emitter, Manager, Runtime, State, WebviewUrl, WebviewWindowBuilder, WindowEvent,
    menu::{MenuBuilder, MenuItemBuilder, PredefinedMenuItem, SubmenuBuilder},
    tray::{TrayIconBuilder, TrayIconEvent},
};
use tauri_plugin_log::{Target, TargetKind};
use tauri_plugin_store::StoreExt;

mod ai;
mod commands;
mod db;
mod error;
mod metadata;
mod models;
mod scanner;
mod utils;

// Embed database migrations
use sqlx::migrate::MigrateDatabase;
sqlx::migrate!("./migrations");

use ai::AIEngine;
use commands::*;
use db::Database;
use error::AppError;
use metadata::MetadataExtractor;
use models::*;
use scanner::Scanner;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default()
        .plugin(
            tauri_plugin_log::Builder::default()
                .targets([
                    Target::new(TargetKind::Stdout),
                    Target::new(TargetKind::LogDir {
                        file_name: Some("photoverse-ai.log".to_string()),
                    }),
                    Target::new(TargetKind::Webview),
                ])
                .level(log::LevelFilter::Info)
                .build(),
        )
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_store::Builder::default().build())
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(tauri_plugin_process::init())
        .setup(|app| {
            // Initialize database
            let db = Database::new(app.handle()).expect("Failed to initialize database");
            app.manage(db);

            // Initialize scanner
            let scanner = Scanner::new(app.handle().clone());
            app.manage(scanner);

            // Initialize metadata extractor
            let metadata_extractor = MetadataExtractor::new();
            app.manage(metadata_extractor);

            // Initialize AI engine
            let ai_engine =
                AIEngine::new(app.handle().clone()).expect("Failed to initialize AI engine");
            app.manage(ai_engine);

            // Setup menu
            setup_menu(app.handle())?;

            // Setup system tray
            setup_tray(app.handle())?;

            // Start background services
            start_background_services(app.handle())?;

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            // Database commands
            get_media_items,
            get_media_item,
            search_media,
            get_media_count,
            // Scanner commands
            start_scan,
            stop_scan,
            get_scan_status,
            add_scan_path,
            remove_scan_path,
            get_scan_paths,
            // Metadata commands
            extract_metadata,
            refresh_metadata,
            // Album commands
            create_album,
            get_albums,
            get_album,
            update_album,
            delete_album,
            add_to_album,
            remove_from_album,
            // Favorites commands
            toggle_favorite,
            get_favorites,
            // People/Face commands
            get_people,
            get_person,
            update_person,
            merge_people,
            split_person,
            get_faces_for_media,
            // Search commands
            search_by_text,
            search_by_filters,
            get_search_suggestions,
            // Duplicate commands
            find_duplicates,
            get_duplicate_groups,
            mark_duplicate_resolution,
            // Settings commands
            get_settings,
            update_settings,
            // Drive commands
            get_drives,
            get_drive_info,
            // Thumbnail commands
            get_thumbnail,
            // Video commands
            get_video_info,
            generate_video_thumbnail,
            // Creative Studio commands
            create_video_project,
            get_video_projects,
            export_video,
            // Stats commands
            get_library_stats,
            // Import/Export commands
            export_catalog,
            import_catalog,
        ])
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                // Hide to tray instead of closing
                if let Some(tray) = window.app_handle().tray_by_id("main") {
                    let _ = tray.set_visible(true);
                }
                window.hide().unwrap();
                api.prevent_close();
            }
        });

    builder
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

fn setup_menu(app: &AppHandle) -> Result<(), Box<dyn std::error::Error>> {
    let file_menu = SubmenuBuilder::new(app, "File")
        .item(
            &MenuItemBuilder::new("Add Folder")
                .id("add_folder")
                .accelerator("Ctrl+O")
                .build(app)?,
        )
        .item(
            &MenuItemBuilder::new("Add Drive")
                .id("add_drive")
                .accelerator("Ctrl+Shift+O")
                .build(app)?,
        )
        .separator()
        .item(
            &MenuItemBuilder::new("Import Catalog")
                .id("import_catalog")
                .build(app)?,
        )
        .item(
            &MenuItemBuilder::new("Export Catalog")
                .id("export_catalog")
                .build(app)?,
        )
        .separator()
        .item(
            &MenuItemBuilder::new("Preferences")
                .id("preferences")
                .accelerator("Ctrl+,")
                .build(app)?,
        )
        .separator()
        .item(
            &MenuItemBuilder::new("Quit")
                .id("quit")
                .accelerator("Ctrl+Q")
                .build(app)?,
        )
        .build()?;

    let edit_menu = SubmenuBuilder::new(app, "Edit")
        .item(
            &MenuItemBuilder::new("Undo")
                .id("undo")
                .accelerator("Ctrl+Z")
                .build(app)?,
        )
        .item(
            &MenuItemBuilder::new("Redo")
                .id("redo")
                .accelerator("Ctrl+Shift+Z")
                .build(app)?,
        )
        .separator()
        .item(
            &MenuItemBuilder::new("Select All")
                .id("select_all")
                .accelerator("Ctrl+A")
                .build(app)?,
        )
        .item(
            &MenuItemBuilder::new("Deselect All")
                .id("deselect_all")
                .accelerator("Ctrl+Shift+A")
                .build(app)?,
        )
        .build()?;

    let view_menu = SubmenuBuilder::new(app, "View")
        .item(
            &MenuItemBuilder::new("Zoom In")
                .id("zoom_in")
                .accelerator("Ctrl+=")
                .build(app)?,
        )
        .item(
            &MenuItemBuilder::new("Zoom Out")
                .id("zoom_out")
                .accelerator("Ctrl+-")
                .build(app)?,
        )
        .item(
            &MenuItemBuilder::new("Actual Size")
                .id("actual_size")
                .accelerator("Ctrl+0")
                .build(app)?,
        )
        .separator()
        .item(
            &MenuItemBuilder::new("Fullscreen")
                .id("fullscreen")
                .accelerator("F11")
                .build(app)?,
        )
        .item(
            &MenuItemBuilder::new("Slideshow")
                .id("slideshow")
                .accelerator("Ctrl+Shift+F")
                .build(app)?,
        )
        .build()?;

    let library_menu = SubmenuBuilder::new(app, "Library")
        .item(
            &MenuItemBuilder::new("All Photos")
                .id("all_photos")
                .accelerator("Ctrl+1")
                .build(app)?,
        )
        .item(
            &MenuItemBuilder::new("Videos")
                .id("videos")
                .accelerator("Ctrl+2")
                .build(app)?,
        )
        .item(
            &MenuItemBuilder::new("Favorites")
                .id("favorites")
                .accelerator("Ctrl+3")
                .build(app)?,
        )
        .item(
            &MenuItemBuilder::new("People")
                .id("people")
                .accelerator("Ctrl+4")
                .build(app)?,
        )
        .item(
            &MenuItemBuilder::new("Places")
                .id("places")
                .accelerator("Ctrl+5")
                .build(app)?,
        )
        .item(
            &MenuItemBuilder::new("Events")
                .id("events")
                .accelerator("Ctrl+6")
                .build(app)?,
        )
        .separator()
        .item(
            &MenuItemBuilder::new("Albums")
                .id("albums")
                .accelerator("Ctrl+7")
                .build(app)?,
        )
        .item(
            &MenuItemBuilder::new("Duplicates")
                .id("duplicates")
                .accelerator("Ctrl+8")
                .build(app)?,
        )
        .item(
            &MenuItemBuilder::new("Offline Media")
                .id("offline")
                .accelerator("Ctrl+9")
                .build(app)?,
        )
        .build()?;

    let tools_menu = SubmenuBuilder::new(app, "Tools")
        .item(
            &MenuItemBuilder::new("Scan for New Media")
                .id("scan_new")
                .accelerator("F5")
                .build(app)?,
        )
        .item(
            &MenuItemBuilder::new("Find Duplicates")
                .id("find_duplicates")
                .build(app)?,
        )
        .item(
            &MenuItemBuilder::new("Analyze Faces")
                .id("analyze_faces")
                .build(app)?,
        )
        .item(
            &MenuItemBuilder::new("Categorize Media")
                .id("categorize")
                .build(app)?,
        )
        .separator()
        .item(
            &MenuItemBuilder::new("Creative Studio")
                .id("creative_studio")
                .accelerator("Ctrl+Shift+C")
                .build(app)?,
        )
        .build()?;

    let help_menu = SubmenuBuilder::new(app, "Help")
        .item(
            &MenuItemBuilder::new("Documentation")
                .id("docs")
                .build(app)?,
        )
        .item(
            &MenuItemBuilder::new("Keyboard Shortcuts")
                .id("shortcuts")
                .build(app)?,
        )
        .separator()
        .item(
            &MenuItemBuilder::new("About PhotoVerse AI")
                .id("about")
                .build(app)?,
        )
        .build()?;

    let menu = MenuBuilder::new(app)
        .item(&file_menu)
        .item(&edit_menu)
        .item(&view_menu)
        .item(&library_menu)
        .item(&tools_menu)
        .item(&help_menu)
        .build()?;

    app.set_menu(menu)?;
    Ok(())
}

fn setup_tray(app: &AppHandle) -> Result<(), Box<dyn std::error::Error>> {
    let show_item = MenuItemBuilder::new("Show PhotoVerse AI")
        .id("show")
        .build(app)?;
    let scan_item = MenuItemBuilder::new("Scan for New Media")
        .id("tray_scan")
        .build(app)?;
    let pause_item = MenuItemBuilder::new("Pause Scanning")
        .id("tray_pause")
        .build(app)?;
    let quit_item = MenuItemBuilder::new("Quit").id("tray_quit").build(app)?;

    let menu = MenuBuilder::new(app)
        .item(&show_item)
        .separator()
        .item(&scan_item)
        .item(&pause_item)
        .separator()
        .item(&quit_item)
        .build()?;

    TrayIconBuilder::new()
        .id("main")
        .icon(app.default_window_icon().unwrap().clone())
        .menu(&menu)
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click { .. } = event {
                let app = tray.app_handle();
                if let Some(window) = app.get_webview_window("main") {
                    let _ = window.show();
                    let _ = window.set_focus();
                }
            }
        })
        .on_menu_event(|app, event| {
            match event.id.as_ref() {
                "show" => {
                    if let Some(window) = app.get_webview_window("main") {
                        let _ = window.show();
                        let _ = window.set_focus();
                    }
                }
                "tray_scan" => {
                    // Trigger scan
                    let _ = app.emit("trigger-scan", ());
                }
                "tray_pause" => {
                    // Toggle pause
                    let _ = app.emit("toggle-pause-scan", ());
                }
                "tray_quit" => {
                    app.exit(0);
                }
                _ => {}
            }
        })
        .build(app)?;

    Ok(())
}

fn start_background_services(app: &AppHandle) -> Result<(), Box<dyn std::error::Error>> {
    // Start automatic drive monitoring
    let app_handle = app.clone();
    tauri::async_runtime::spawn(async move {
        // Drive monitoring would go here
        loop {
            tokio::time::sleep(tokio::time::Duration::from_secs(30)).await;
            // Check for drive changes
        }
    });

    Ok(())
}
