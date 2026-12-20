use crate::ai::AIEngine;
use crate::db::Database;
use crate::error::{AppError, Result};
use crate::metadata::MetadataExtractor;
use crate::models::*;
use crate::scanner::Scanner;
use base64::{Engine as _, engine::general_purpose};
use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use std::sync::Arc;
use tauri::{AppHandle, Emitter, Manager, State, WebviewUrl, WebviewWindowBuilder};
use tokio::sync::Mutex;
use tracing::{debug, error, info, warn};
use uuid::Uuid;

// Media commands
#[tauri::command]
pub async fn get_media_items(
    db: State<'_, Database>,
    filters: Option<SearchFilters>,
    limit: Option<i32>,
    offset: Option<i32>,
) -> Result<Vec<MediaItem>> {
    db.get_media_items(filters, limit, offset).await
}

#[tauri::command]
pub async fn get_media_item(db: State<'_, Database>, id: String) -> Result<Option<MediaItem>> {
    let uuid = Uuid::parse_str(&id)?;
    db.get_media_item(uuid).await
}

#[tauri::command]
pub async fn search_media(
    db: State<'_, Database>,
    query: String,
    limit: Option<i32>,
) -> Result<Vec<MediaItem>> {
    db.search_media(&query, limit.unwrap_or(50)).await
}

#[tauri::command]
pub async fn get_media_count(
    db: State<'_, Database>,
    filters: Option<SearchFilters>,
) -> Result<i64> {
    db.get_media_count(filters).await
}

// Scanner commands
#[tauri::command]
pub async fn start_scan(
    scanner: State<'_, Scanner>,
    drive_id: Option<String>,
    path_id: Option<String>,
) -> Result<()> {
    let drive_uuid = drive_id.map(|s| Uuid::parse_str(&s)).transpose()?;
    let path_uuid = path_id.map(|s| Uuid::parse_str(&s)).transpose()?;
    scanner.start_scan(drive_uuid, path_uuid).await
}

#[tauri::command]
pub async fn stop_scan(scanner: State<'_, Scanner>) -> Result<()> {
    scanner.stop_scan().await
}

#[tauri::command]
pub async fn get_scan_status(scanner: State<'_, Scanner>) -> Result<ScanProgress> {
    scanner.get_status().await
}

#[tauri::command]
pub async fn add_scan_path(
    db: State<'_, Database>,
    drive_id: String,
    path: String,
    is_recursive: bool,
) -> Result<ScanPath> {
    let drive_uuid = Uuid::parse_str(&drive_id)?;
    let scan_path = ScanPath {
        id: Uuid::new_v4(),
        drive_id: drive_uuid,
        path,
        is_recursive,
        is_excluded: false,
        last_scanned: None,
        file_count: 0,
        error_count: 0,
        created_at: Utc::now(),
    };
    db.add_scan_path(&scan_path).await?;
    Ok(scan_path)
}

#[tauri::command]
pub async fn remove_scan_path(db: State<'_, Database>, path_id: String) -> Result<()> {
    let uuid = Uuid::parse_str(&path_id)?;
    db.remove_scan_path(uuid).await
}

#[tauri::command]
pub async fn get_scan_paths(
    db: State<'_, Database>,
    drive_id: Option<String>,
) -> Result<Vec<ScanPath>> {
    let drive_uuid = drive_id.map(|s| Uuid::parse_str(&s)).transpose()?;
    db.get_scan_paths(drive_uuid).await
}

// Metadata commands
#[tauri::command]
pub async fn extract_metadata(
    extractor: State<'_, MetadataExtractor>,
    file_path: String,
) -> Result<MediaItem> {
    extractor.extract(&file_path).await
}

#[tauri::command]
pub async fn refresh_metadata(
    db: State<'_, Database>,
    extractor: State<'_, MetadataExtractor>,
    media_id: String,
) -> Result<MediaItem> {
    let uuid = Uuid::parse_str(&media_id)?;
    let item = db
        .get_media_item(uuid)
        .await?
        .ok_or_else(|| AppError::NotFound("Media item not found".to_string()))?;

    let updated = extractor.extract(&item.file_path).await?;
    db.update_media_item(&updated).await?;
    Ok(updated)
}

// Album commands
#[tauri::command]
pub async fn create_album(
    db: State<'_, Database>,
    name: String,
    description: Option<String>,
    album_type: AlbumType,
    smart_criteria: Option<String>,
) -> Result<Album> {
    let album = Album {
        id: Uuid::new_v4(),
        name,
        description,
        cover_media_id: None,
        album_type,
        smart_criteria,
        is_system: false,
        sort_order: 0,
        created_at: Utc::now(),
        updated_at: Utc::now(),
        created_by: Some("user".to_string()),
    };
    db.create_album(&album).await?;
    Ok(album)
}

#[tauri::command]
pub async fn get_albums(
    db: State<'_, Database>,
    album_type: Option<AlbumType>,
) -> Result<Vec<Album>> {
    db.get_albums(album_type).await
}

#[tauri::command]
pub async fn get_album(db: State<'_, Database>, id: String) -> Result<Option<Album>> {
    let uuid = Uuid::parse_str(&id)?;
    db.get_album(uuid).await
}

#[tauri::command]
pub async fn update_album(
    db: State<'_, Database>,
    id: String,
    name: Option<String>,
    description: Option<String>,
    cover_media_id: Option<String>,
    sort_order: Option<i32>,
) -> Result<Album> {
    let uuid = Uuid::parse_str(&id)?;
    let mut album = db
        .get_album(uuid)
        .await?
        .ok_or_else(|| AppError::NotFound("Album not found".to_string()))?;

    if let Some(n) = name {
        album.name = n;
    }
    if let Some(d) = description {
        album.description = Some(d);
    }
    if let Some(c) = cover_media_id {
        album.cover_media_id = Some(Uuid::parse_str(&c)?);
    }
    if let Some(s) = sort_order {
        album.sort_order = s;
    }
    album.updated_at = Utc::now();

    db.update_album(&album).await?;
    Ok(album)
}

#[tauri::command]
pub async fn delete_album(db: State<'_, Database>, id: String) -> Result<()> {
    let uuid = Uuid::parse_str(&id)?;
    db.delete_album(uuid).await
}

#[tauri::command]
pub async fn add_to_album(
    db: State<'_, Database>,
    album_id: String,
    media_id: String,
) -> Result<()> {
    let album_uuid = Uuid::parse_str(&album_id)?;
    let media_uuid = Uuid::parse_str(&media_id)?;

    // Get current count for position
    let media = db.get_album_media(album_uuid).await?;
    let position = media.len() as i32;

    db.add_media_to_album(album_uuid, media_uuid, position)
        .await
}

#[tauri::command]
pub async fn remove_from_album(
    db: State<'_, Database>,
    album_id: String,
    media_id: String,
) -> Result<()> {
    let album_uuid = Uuid::parse_str(&album_id)?;
    let media_uuid = Uuid::parse_str(&media_id)?;
    db.remove_media_from_album(album_uuid, media_uuid).await
}

// Favorites commands
#[tauri::command]
pub async fn toggle_favorite(db: State<'_, Database>, media_id: String) -> Result<MediaItem> {
    let uuid = Uuid::parse_str(&media_id)?;
    let mut item = db
        .get_media_item(uuid)
        .await?
        .ok_or_else(|| AppError::NotFound("Media item not found".to_string()))?;

    item.is_favorite = !item.is_favorite;
    item.updated_at = Utc::now();
    db.update_media_item(&item).await?;
    Ok(item)
}

#[tauri::command]
pub async fn get_favorites(
    db: State<'_, Database>,
    limit: Option<i32>,
    offset: Option<i32>,
) -> Result<Vec<MediaItem>> {
    let mut filters = SearchFilters::default();
    filters.is_favorite = Some(true);
    db.get_media_items(Some(filters), limit, offset).await
}

// People/Face commands
#[tauri::command]
pub async fn get_people(db: State<'_, Database>) -> Result<Vec<Person>> {
    db.get_people().await
}

#[tauri::command]
pub async fn get_person(db: State<'_, Database>, id: String) -> Result<Option<Person>> {
    let uuid = Uuid::parse_str(&id)?;
    db.get_person(uuid).await
}

#[tauri::command]
pub async fn update_person(
    db: State<'_, Database>,
    id: String,
    name: Option<String>,
    display_name: Option<String>,
    alias: Option<String>,
    is_favorite: Option<bool>,
    is_hidden: Option<bool>,
) -> Result<Person> {
    let uuid = Uuid::parse_str(&id)?;
    let mut person = db
        .get_person(uuid)
        .await?
        .ok_or_else(|| AppError::NotFound("Person not found".to_string()))?;

    if let Some(n) = name {
        person.name = n;
    }
    if let Some(d) = display_name {
        person.display_name = Some(d);
    }
    if let Some(a) = alias {
        person.alias = Some(a);
    }
    if let Some(f) = is_favorite {
        person.is_favorite = f;
    }
    if let Some(h) = is_hidden {
        person.is_hidden = h;
    }
    person.updated_at = Utc::now();

    db.upsert_person(&person).await?;
    Ok(person)
}

#[tauri::command]
pub async fn merge_people(
    db: State<'_, Database>,
    source_id: String,
    target_id: String,
) -> Result<()> {
    let source_uuid = Uuid::parse_str(&source_id)?;
    let target_uuid = Uuid::parse_str(&target_id)?;
    db.merge_people(source_uuid, target_uuid).await
}

#[tauri::command]
pub async fn split_person(
    db: State<'_, Database>,
    person_id: String,
    face_ids: Vec<String>,
    new_name: String,
) -> Result<Person> {
    let person_uuid = Uuid::parse_str(&person_id)?;
    let face_uuids: Vec<Uuid> = face_ids
        .iter()
        .map(|s| Uuid::parse_str(s))
        .collect::<Result<_, _>>()?;

    // Create new person
    let new_person = Person {
        id: Uuid::new_v4(),
        name: new_name,
        display_name: None,
        alias: None,
        birth_date: None,
        profile_face_id: face_uuids.first().copied(),
        face_count: face_uuids.len() as i32,
        media_count: 0, // Will be updated
        is_favorite: false,
        is_hidden: false,
        group_id: None,
        color: None,
        created_at: Utc::now(),
        updated_at: Utc::now(),
    };

    // TODO: Update faces to point to new person
    // This would require a transaction to update faces and recalculate counts

    db.upsert_person(&new_person).await?;
    Ok(new_person)
}

#[tauri::command]
pub async fn get_faces_for_media(db: State<'_, Database>, media_id: String) -> Result<Vec<Face>> {
    let uuid = Uuid::parse_str(&media_id)?;
    db.get_faces_for_media(uuid).await
}

// Search commands
#[tauri::command]
pub async fn search_by_text(
    db: State<'_, Database>,
    query: String,
    limit: Option<i32>,
) -> Result<Vec<MediaItem>> {
    db.search_media(&query, limit.unwrap_or(50)).await
}

#[tauri::command]
pub async fn search_by_filters(
    db: State<'_, Database>,
    filters: SearchFilters,
    limit: Option<i32>,
    offset: Option<i32>,
) -> Result<Vec<MediaItem>> {
    db.get_media_items(Some(filters), limit, offset).await
}

#[tauri::command]
pub async fn get_search_suggestions(db: State<'_, Database>, query: String) -> Result<Vec<String>> {
    let search_query = format!("%{}%", query);
    let suggestions = sqlx::query_scalar(
        "SELECT DISTINCT file_name FROM media_items WHERE file_name LIKE ? LIMIT 10",
    )
    .bind(&search_query)
    .fetch_all(db.pool())
    .await?;
    Ok(suggestions)
}

// Duplicate commands
#[tauri::command]
pub async fn find_duplicates(
    db: State<'_, Database>,
    scanner: State<'_, Scanner>,
    duplicate_type: DuplicateType,
    threshold: Option<f32>,
) -> Result<Vec<DuplicateGroup>> {
    scanner
        .find_duplicates(duplicate_type, threshold.unwrap_or(0.95))
        .await
}

#[tauri::command]
pub async fn get_duplicate_groups(db: State<'_, Database>) -> Result<Vec<DuplicateGroup>> {
    db.get_duplicate_groups().await
}

#[tauri::command]
pub async fn get_duplicate_members(
    db: State<'_, Database>,
    group_id: String,
) -> Result<Vec<DuplicateMember>> {
    let uuid = Uuid::parse_str(&group_id)?;
    db.get_duplicate_members(uuid).await
}

#[tauri::command]
pub async fn mark_duplicate_resolution(
    db: State<'_, Database>,
    group_id: String,
    resolution: DuplicateResolution,
    keep_media_ids: Vec<String>,
) -> Result<()> {
    let uuid = Uuid::parse_str(&group_id)?;
    // TODO: Implement duplicate resolution
    Ok(())
}

// Settings commands
#[tauri::command]
pub async fn get_settings(db: State<'_, Database>) -> Result<Vec<AppSettings>> {
    db.get_all_settings().await
}

#[tauri::command]
pub async fn update_settings(
    db: State<'_, Database>,
    settings: Vec<(String, String)>,
) -> Result<()> {
    for (key, value) in settings {
        db.set_setting(&key, &value).await?;
    }
    Ok(())
}

// Drive commands
#[tauri::command]
pub async fn get_drives(db: State<'_, Database>) -> Result<Vec<Drive>> {
    db.get_drives().await
}

#[tauri::command]
pub async fn get_drive_info(db: State<'_, Database>, id: String) -> Result<Option<Drive>> {
    let uuid = Uuid::parse_str(&id)?;
    db.get_drive(uuid).await
}

// Thumbnail commands
#[tauri::command]
pub async fn get_thumbnail(app: AppHandle, media_id: String, size: Option<u32>) -> Result<String> {
    let uuid = Uuid::parse_str(&media_id)?;
    let db: State<'_, Database> = app.state();

    let item = db
        .get_media_item(uuid)
        .await?
        .ok_or_else(|| AppError::NotFound("Media item not found".to_string()))?;

    if let Some(thumb_path) = &item.thumbnail_path {
        // Check if thumbnail exists
        if std::path::Path::new(thumb_path).exists() {
            return Ok(thumb_path.clone());
        }
    }

    // Generate thumbnail if not exists
    let thumbnail_dir = app
        .path()
        .app_data_dir()
        .map_err(|e| AppError::Config(e.to_string()))?
        .join("thumbnails");
    std::fs::create_dir_all(&thumbnail_dir)?;

    let thumb_filename = format!("{}_{}.jpg", uuid, size.unwrap_or(256));
    let thumb_path = thumbnail_dir.join(&thumb_filename);

    // Generate thumbnail using image crate
    generate_thumbnail(&item.file_path, &thumb_path, size.unwrap_or(256)).await?;

    // Update database
    let mut updated_item = item;
    updated_item.thumbnail_path = Some(thumb_path.to_string_lossy().to_string());
    db.update_media_item(&updated_item).await?;

    Ok(thumb_path.to_string_lossy().to_string())
}

async fn generate_thumbnail(source: &str, dest: &std::path::Path, size: u32) -> Result<()> {
    use image::GenericImageView;
    let img = image::open(source)?;
    let thumbnail = img.thumbnail(size, size);
    thumbnail.save(dest)?;
    Ok(())
}

// Video commands
#[tauri::command]
pub async fn get_video_info(app: AppHandle, media_id: String) -> Result<VideoInfo> {
    let uuid = Uuid::parse_str(&media_id)?;
    let db: State<'_, Database> = app.state();

    let item = db
        .get_media_item(uuid)
        .await?
        .ok_or_else(|| AppError::NotFound("Media item not found".to_string()))?;

    // Use ffprobe to get detailed video info
    let ffprobe_path = crate::scanner::Scanner::get_ffprobe_path();
    let output = std::process::Command::new(&ffprobe_path)
        .args([
            "-v",
            "quiet",
            "-print_format",
            "json",
            "-show_format",
            "-show_streams",
            &item.file_path,
        ])
        .output()?;

    let info: serde_json::Value = serde_json::from_slice(&output.stdout)?;

    Ok(VideoInfo {
        duration: item.duration.unwrap_or(0.0),
        width: item.width.unwrap_or(0),
        height: item.height.unwrap_or(0),
        frame_rate: item.frame_rate.unwrap_or(0.0),
        codec: info["streams"][0]["codec_name"]
            .as_str()
            .unwrap_or("unknown")
            .to_string(),
        bitrate: info["format"]["bit_rate"]
            .as_str()
            .unwrap_or("0")
            .parse()
            .unwrap_or(0),
        format: info["format"]["format_name"]
            .as_str()
            .unwrap_or("unknown")
            .to_string(),
    })
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct VideoInfo {
    pub duration: f64,
    pub width: i32,
    pub height: i32,
    pub frame_rate: f64,
    pub codec: String,
    pub bitrate: i64,
    pub format: String,
}

#[tauri::command]
pub async fn generate_video_thumbnail(
    app: AppHandle,
    media_id: String,
    timestamp: Option<f64>,
) -> Result<String> {
    let uuid = Uuid::parse_str(&media_id)?;
    let db: State<'_, Database> = app.state();

    let item = db
        .get_media_item(uuid)
        .await?
        .ok_or_else(|| AppError::NotFound("Media item not found".to_string()))?;

    let thumbnail_dir = app
        .path()
        .app_data_dir()
        .map_err(|e| AppError::Config(e.to_string()))?
        .join("thumbnails");
    std::fs::create_dir_all(&thumbnail_dir)?;

    let thumb_filename = format!("{}_video_{}.jpg", uuid, timestamp.unwrap_or(0.0) as u64);
    let thumb_path = thumbnail_dir.join(&thumb_filename);

    let ts = timestamp.unwrap_or(1.0);
    let ffmpeg_path = crate::scanner::Scanner::get_ffmpeg_path();
    std::process::Command::new(&ffmpeg_path)
        .args([
            "-y",
            "-ss",
            &ts.to_string(),
            "-i",
            &item.file_path,
            "-vframes",
            "1",
            "-vf",
            "scale=320:-1",
            thumb_path.to_str().unwrap(),
        ])
        .output()?;

    Ok(thumb_path.to_string_lossy().to_string())
}

// Creative Studio commands
#[tauri::command]
pub async fn create_video_project(
    db: State<'_, Database>,
    name: String,
    aspect_ratio: AspectRatio,
) -> Result<VideoProject> {
    let project = VideoProject {
        id: Uuid::new_v4(),
        name,
        description: None,
        aspect_ratio,
        duration: None,
        timeline_data: "{}".to_string(),
        thumbnail_path: None,
        export_path: None,
        status: ProjectStatus::Draft,
        created_at: Utc::now(),
        updated_at: Utc::now(),
    };

    sqlx::query(
        r#"
        INSERT INTO video_projects (id, name, description, aspect_ratio, duration, timeline_data, thumbnail_path, export_path, status, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        "#,
    )
    .bind(project.id.to_string())
    .bind(&project.name)
    .bind(&project.description)
    .bind(project.aspect_ratio as i32)
    .bind(project.duration)
    .bind(&project.timeline_data)
    .bind(&project.thumbnail_path)
    .bind(&project.export_path)
    .bind(project.status as i32)
    .bind(project.created_at)
    .bind(project.updated_at)
    .execute(db.pool())
    .await?;

    Ok(project)
}

#[tauri::command]
pub async fn get_video_projects(db: State<'_, Database>) -> Result<Vec<VideoProject>> {
    let projects =
        sqlx::query_as::<_, VideoProject>("SELECT * FROM video_projects ORDER BY updated_at DESC")
            .fetch_all(db.pool())
            .await?;
    Ok(projects)
}

#[tauri::command]
pub async fn export_video(
    app: AppHandle,
    project_id: String,
    output_path: String,
    quality: String,
) -> Result<String> {
    let uuid = Uuid::parse_str(&project_id)?;
    let db: State<'_, Database> = app.state();

    let project = sqlx::query_as::<_, VideoProject>("SELECT * FROM video_projects WHERE id = ?")
        .bind(uuid.to_string())
        .fetch_optional(db.pool())
        .await?
        .ok_or_else(|| AppError::NotFound("Project not found".to_string()))?;

    // TODO: Implement video export using ffmpeg
    // This would parse timeline_data and render the video

    Ok(output_path)
}

// Stats commands
#[tauri::command]
pub async fn get_library_stats(db: State<'_, Database>) -> Result<LibraryStats> {
    db.get_library_stats().await
}

// Import/Export commands
#[tauri::command]
pub async fn export_catalog(db: State<'_, Database>, app: AppHandle, path: String) -> Result<()> {
    let backup_path = std::path::PathBuf::from(path);
    db.backup_database(&backup_path).await
}

#[tauri::command]
pub async fn import_catalog(app: AppHandle, path: String) -> Result<()> {
    // TODO: Implement catalog import
    Ok(())
}

// Window management commands
#[tauri::command]
pub async fn open_creative_studio(app: AppHandle) -> Result<()> {
    let window = WebviewWindowBuilder::new(
        &app,
        "creative-studio",
        WebviewUrl::App("/creative-studio".into()),
    )
    .title("Creative Studio")
    .inner_size(1400.0, 900.0)
    .min_inner_size(1000.0, 700.0)
    .center()
    .build()?;

    Ok(())
}

#[tauri::command]
pub async fn open_video_editor(app: AppHandle, project_id: Option<String>) -> Result<()> {
    let url = if let Some(id) = project_id {
        format!("/video-editor?project={}", id)
    } else {
        "/video-editor".to_string()
    };

    let window = WebviewWindowBuilder::new(&app, "video-editor", WebviewUrl::App(url.into()))
        .title("Video Editor")
        .inner_size(1600.0, 900.0)
        .min_inner_size(1200.0, 700.0)
        .center()
        .build()?;

    Ok(())
}

#[tauri::command]
pub async fn open_teleprompter(app: AppHandle) -> Result<()> {
    let window = WebviewWindowBuilder::new(
        &app,
        "teleprompter",
        WebviewUrl::App("/teleprompter".into()),
    )
    .title("Teleprompter")
    .inner_size(800.0, 600.0)
    .min_inner_size(600.0, 400.0)
    .center()
    .build()?;

    Ok(())
}

#[tauri::command]
pub async fn minimize_to_tray(app: AppHandle) -> Result<()> {
    if let Some(window) = app.get_webview_window("main") {
        window.hide()?;
    }
    Ok(())
}

#[tauri::command]
pub async fn show_window(app: AppHandle) -> Result<()> {
    if let Some(window) = app.get_webview_window("main") {
        window.show()?;
        window.set_focus()?;
    }
    Ok(())
}
