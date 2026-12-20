use crate::error::{AppError, Result};
use crate::models::*;
use chrono::{DateTime, Utc};
use sqlx::sqlite::{SqliteConnectOptions, SqliteJournalMode, SqliteSynchronous};
use sqlx::{Row, Sqlite, SqlitePool, Transaction};
use std::path::PathBuf;
use std::str::FromStr;
use std::sync::Arc;
use tauri::Manager;
use tokio::sync::RwLock;
use tracing::{debug, error, info, warn};
use uuid::Uuid;

pub struct Database {
    pool: SqlitePool,
    app_handle: tauri::AppHandle,
}

impl Database {
    pub fn new(app_handle: tauri::AppHandle) -> Result<Self> {
        let app_data_dir = app_handle
            .path()
            .app_data_dir()
            .map_err(|e| AppError::Config(e.to_string()))?;

        std::fs::create_dir_all(&app_data_dir)?;

        let db_path = app_data_dir.join("photoverse.db");
        let db_url = format!("sqlite://{}?mode=rwc", db_path.display());

        info!("Opening database at: {}", db_path.display());

        let connect_options = SqliteConnectOptions::from_str(&db_url)?
            .create_if_missing(true)
            .journal_mode(SqliteJournalMode::Wal)
            .synchronous(SqliteSynchronous::Normal)
            .busy_timeout(std::time::Duration::from_secs(30))
            .pragma("cache_size", "-32768")
            .pragma("temp_store", "memory")
            .pragma("mmap_size", "268435456")
            .pragma("page_size", "4096");

        let pool = SqlitePool::connect_with(connect_options)
            .await
            .map_err(|e| AppError::Database(e))?;

        let db = Self { pool, app_handle };
        db.run_migrations().await?;
        db.initialize_default_data().await?;

        Ok(db)
    }

    pub fn pool(&self) -> &SqlitePool {
        &self.pool
    }

    async fn run_migrations(&self) -> Result<()> {
        info!("Running database migrations...");

        sqlx::migrate!("./migrations")
            .run(&self.pool)
            .await
            .map_err(|e| AppError::Database(e))?;

        info!("Migrations completed successfully");
        Ok(())
    }

    async fn initialize_default_data(&self) -> Result<()> {
        // Insert default categories
        let categories = vec![
            // People categories
            (
                Uuid::new_v4(),
                "family",
                "Family",
                CategoryType::People,
                Some("users".to_string()),
                Some("#FF6B6B".to_string()),
                1,
            ),
            (
                Uuid::new_v4(),
                "friends",
                "Friends",
                CategoryType::People,
                Some("users".to_string()),
                Some("#4ECDC4".to_string()),
                2,
            ),
            (
                Uuid::new_v4(),
                "children",
                "Children",
                CategoryType::People,
                Some("user".to_string()),
                Some("#FFD93D".to_string()),
                3,
            ),
            (
                Uuid::new_v4(),
                "groups",
                "Groups",
                CategoryType::People,
                Some("users".to_string()),
                Some("#6BCB77".to_string()),
                4,
            ),
            // Place categories
            (
                Uuid::new_v4(),
                "beach",
                "Beaches",
                CategoryType::Place,
                Some("waves".to_string()),
                Some("#00B4D8".to_string()),
                10,
            ),
            (
                Uuid::new_v4(),
                "mountain",
                "Mountains",
                CategoryType::Place,
                Some("mountain".to_string()),
                Some("#2D6A4F".to_string()),
                11,
            ),
            (
                Uuid::new_v4(),
                "city",
                "Cities",
                CategoryType::Place,
                Some("building-2".to_string()),
                Some("#4361EE".to_string()),
                12,
            ),
            (
                Uuid::new_v4(),
                "park",
                "Parks",
                CategoryType::Place,
                Some("trees".to_string()),
                Some("#40916C".to_string()),
                13,
            ),
            (
                Uuid::new_v4(),
                "restaurant",
                "Restaurants",
                CategoryType::Place,
                Some("utensils-crossed".to_string()),
                Some("#F77F00".to_string()),
                14,
            ),
            (
                Uuid::new_v4(),
                "hotel",
                "Hotels",
                CategoryType::Place,
                Some("bed".to_string()),
                Some("#7209B7".to_string()),
                15,
            ),
            (
                Uuid::new_v4(),
                "airport",
                "Airports",
                CategoryType::Place,
                Some("plane".to_string()),
                Some("#560BAD".to_string()),
                16,
            ),
            (
                Uuid::new_v4(),
                "tourist_attraction",
                "Tourist Attractions",
                CategoryType::Place,
                Some("landmark".to_string()),
                Some("#B5179E".to_string()),
                17,
            ),
            // Subject categories
            (
                Uuid::new_v4(),
                "animals",
                "Animals",
                CategoryType::Subject,
                Some("paw-print".to_string()),
                Some("#8D99AE".to_string()),
                20,
            ),
            (
                Uuid::new_v4(),
                "dogs",
                "Dogs",
                CategoryType::Subject,
                Some("dog".to_string()),
                Some("#A8D5BA".to_string()),
                21,
            ),
            (
                Uuid::new_v4(),
                "cats",
                "Cats",
                CategoryType::Subject,
                Some("cat".to_string()),
                Some("#FFB4A2".to_string()),
                22,
            ),
            (
                Uuid::new_v4(),
                "cars",
                "Cars",
                CategoryType::Subject,
                Some("car".to_string()),
                Some("#E9C46A".to_string()),
                23,
            ),
            (
                Uuid::new_v4(),
                "buildings",
                "Buildings",
                CategoryType::Subject,
                Some("building".to_string()),
                Some("#6A994E".to_string()),
                24,
            ),
            (
                Uuid::new_v4(),
                "flowers",
                "Flowers",
                CategoryType::Subject,
                Some("flower-2".to_string()),
                Some("#F94144".to_string()),
                25,
            ),
            (
                Uuid::new_v4(),
                "food",
                "Food",
                CategoryType::Subject,
                Some("cookie".to_string()),
                Some("#F3722C".to_string()),
                26,
            ),
            (
                Uuid::new_v4(),
                "nature",
                "Nature",
                CategoryType::Subject,
                Some("leaf".to_string()),
                Some("#277DA1".to_string()),
                27,
            ),
            (
                Uuid::new_v4(),
                "sports",
                "Sports",
                CategoryType::Subject,
                Some("trophy".to_string()),
                Some("#F9844A".to_string()),
                28,
            ),
            (
                Uuid::new_v4(),
                "documents",
                "Documents",
                CategoryType::Subject,
                Some("file-text".to_string()),
                Some("#43AA8B".to_string()),
                29,
            ),
            (
                Uuid::new_v4(),
                "artwork",
                "Artwork",
                CategoryType::Subject,
                Some("palette".to_string()),
                Some("#577590".to_string()),
                30,
            ),
            // Event categories
            (
                Uuid::new_v4(),
                "wedding",
                "Weddings",
                CategoryType::Event,
                Some("heart".to_string()),
                Some("#E85D75".to_string()),
                40,
            ),
            (
                Uuid::new_v4(),
                "birthday",
                "Birthdays",
                CategoryType::Event,
                Some("gift".to_string()),
                Some("#EAE2B7".to_string()),
                41,
            ),
            (
                Uuid::new_v4(),
                "holiday",
                "Holidays",
                CategoryType::Event,
                Some("star".to_string()),
                Some("#F8F9FA".to_string()),
                42,
            ),
            (
                Uuid::new_v4(),
                "vacation",
                "Vacations",
                CategoryType::Event,
                Some("sun".to_string()),
                Some("#D8E2DC".to_string()),
                43,
            ),
            (
                Uuid::new_v4(),
                "graduation",
                "Graduations",
                CategoryType::Event,
                Some("graduation-cap".to_string()),
                Some("#F1FAEE".to_string()),
                44,
            ),
            (
                Uuid::new_v4(),
                "party",
                "Parties",
                CategoryType::Event,
                Some("music".to_string()),
                Some("#A8DADC".to_string()),
                45,
            ),
            (
                Uuid::new_v4(),
                "family_gathering",
                "Family Gatherings",
                CategoryType::Event,
                Some("users".to_string()),
                Some("#457B9D".to_string()),
                46,
            ),
            (
                Uuid::new_v4(),
                "business_event",
                "Business Events",
                CategoryType::Event,
                Some("briefcase".to_string()),
                Some("#1D3557".to_string()),
                47,
            ),
        ];

        for (id, name, display_name, cat_type, icon, color, sort_order) in categories {
            sqlx::query(
                r#"
                INSERT OR IGNORE INTO categories (id, name, display_name, category_type, icon, color, is_system, sort_order, created_at)
                VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)
                "#,
            )
            .bind(id.to_string())
            .bind(name)
            .bind(display_name)
            .bind(cat_type as i32)
            .bind(icon)
            .bind(color)
            .bind(sort_order)
            .bind(Utc::now())
            .execute(&self.pool)
            .await?;
        }

        // Insert default system albums
        let system_albums = vec![
            (
                Uuid::new_v4(),
                "All Photos",
                "All photos in your library",
                AlbumType::Manual,
                0,
            ),
            (
                Uuid::new_v4(),
                "Videos",
                "All videos in your library",
                AlbumType::Manual,
                1,
            ),
            (
                Uuid::new_v4(),
                "Favorites",
                "Your favorite photos and videos",
                AlbumType::Favorite,
                2,
            ),
            (
                Uuid::new_v4(),
                "Recently Added",
                "Photos and videos added recently",
                AlbumType::Date,
                3,
            ),
            (
                Uuid::new_v4(),
                "Screenshots",
                "Screenshot images",
                AlbumType::Manual,
                4,
            ),
            (
                Uuid::new_v4(),
                "RAW Photos",
                "RAW format photographs",
                AlbumType::Manual,
                5,
            ),
            (
                Uuid::new_v4(),
                "Panoramas",
                "Panoramic photographs",
                AlbumType::Manual,
                6,
            ),
            (
                Uuid::new_v4(),
                "Portraits",
                "Portrait photographs",
                AlbumType::Manual,
                7,
            ),
            (
                Uuid::new_v4(),
                "Burst Photos",
                "Burst mode photographs",
                AlbumType::Manual,
                8,
            ),
            (
                Uuid::new_v4(),
                "Edited Photos",
                "Edited photographs",
                AlbumType::Manual,
                9,
            ),
            (
                Uuid::new_v4(),
                "Hidden",
                "Hidden photos and videos",
                AlbumType::Manual,
                10,
            ),
        ];

        for (id, name, description, album_type, sort_order) in system_albums {
            sqlx::query(
                r#"
                INSERT OR IGNORE INTO albums (id, name, description, album_type, is_system, sort_order, created_at, updated_at)
                VALUES (?, ?, ?, ?, 1, ?, ?, ?)
                "#,
            )
            .bind(id.to_string())
            .bind(name)
            .bind(description)
            .bind(album_type as i32)
            .bind(sort_order)
            .bind(Utc::now())
            .bind(Utc::now())
            .execute(&self.pool)
            .await?;
        }

        // Insert default settings
        let settings = vec![
            (
                "library.scan_on_startup",
                "true",
                "general",
                "Automatically scan for new media on startup",
            ),
            (
                "library.auto_scan_interval",
                "3600",
                "general",
                "Auto scan interval in seconds (0 to disable)",
            ),
            (
                "library.generate_thumbnails",
                "true",
                "general",
                "Generate thumbnails for media",
            ),
            (
                "library.thumbnail_size",
                "256",
                "general",
                "Thumbnail size in pixels",
            ),
            (
                "library.preview_size",
                "1920",
                "general",
                "Preview size in pixels",
            ),
            (
                "library.watch_folders",
                "true",
                "general",
                "Watch folders for changes",
            ),
            (
                "ai.face_recognition_enabled",
                "true",
                "ai",
                "Enable face detection and recognition",
            ),
            (
                "ai.face_min_confidence",
                "0.6",
                "ai",
                "Minimum confidence for face recognition",
            ),
            (
                "ai.auto_categorize",
                "true",
                "ai",
                "Automatically categorize media",
            ),
            (
                "ai.categorize_confidence",
                "0.7",
                "ai",
                "Minimum confidence for auto-categorization",
            ),
            (
                "ai.use_gpu",
                "true",
                "ai",
                "Use GPU acceleration for AI inference",
            ),
            (
                "performance.max_concurrent_scans",
                "2",
                "performance",
                "Maximum concurrent drive scans",
            ),
            (
                "performance.max_concurrent_ai",
                "1",
                "performance",
                "Maximum concurrent AI tasks",
            ),
            (
                "performance.thumbnail_cache_size",
                "10000",
                "performance",
                "Maximum thumbnails to keep in memory",
            ),
            (
                "ui.theme",
                "system",
                "ui",
                "UI theme: light, dark, or system",
            ),
            (
                "ui.grid_size",
                "medium",
                "ui",
                "Grid thumbnail size: small, medium, large",
            ),
            ("ui.show_hidden", "false", "ui", "Show hidden media"),
            (
                "ui.group_by_date",
                "true",
                "ui",
                "Group media by date in library view",
            ),
            (
                "privacy.store_face_embeddings",
                "true",
                "privacy",
                "Store face embeddings locally",
            ),
            (
                "privacy.allow_cloud_ai",
                "false",
                "privacy",
                "Allow cloud AI processing (requires consent)",
            ),
            (
                "advanced.exiftool_path",
                "",
                "advanced",
                "Custom path to exiftool executable",
            ),
            (
                "advanced.ffmpeg_path",
                "",
                "advanced",
                "Custom path to ffmpeg executable",
            ),
            (
                "advanced.database_backup_interval",
                "86400",
                "advanced",
                "Database backup interval in seconds",
            ),
            (
                "advanced.max_log_size",
                "10485760",
                "advanced",
                "Maximum log file size in bytes",
            ),
        ];

        for (key, value, category, description) in settings {
            sqlx::query(
                r#"
                INSERT OR IGNORE INTO app_settings (id, key, value, category, description, is_system, updated_at)
                VALUES (?, ?, ?, ?, ?, 1, ?)
                "#,
            )
            .bind(Uuid::new_v4().to_string())
            .bind(key)
            .bind(value)
            .bind(category)
            .bind(description)
            .bind(Utc::now())
            .execute(&self.pool)
            .await?;
        }

        Ok(())
    }

    // Media item queries
    pub async fn get_media_items(
        &self,
        filters: Option<SearchFilters>,
        limit: Option<i32>,
        offset: Option<i32>,
    ) -> Result<Vec<MediaItem>> {
        let mut query = String::from("SELECT * FROM media_items WHERE 1=1");

        if let Some(f) = &filters {
            if let Some(media_types) = &f.media_types {
                let types: Vec<String> = media_types.iter().map(|t| format!("'{}'", t)).collect();
                query.push_str(&format!(" AND media_type IN ({})", types.join(",")));
            }
            if f.is_favorite == Some(true) {
                query.push_str(" AND is_favorite = 1");
            }
            if f.is_hidden == Some(true) {
                query.push_str(" AND is_hidden = 1");
            }
            if let Some(drive_ids) = &f.drive_ids {
                let ids: Vec<String> = drive_ids.iter().map(|id| format!("'{}'", id)).collect();
                query.push_str(&format!(" AND drive_id IN ({})", ids.join(",")));
            }
            if let Some(date_from) = f.date_from {
                query.push_str(&format!(" AND taken_at >= '{}'", date_from.to_rfc3339()));
            }
            if let Some(date_to) = f.date_to {
                query.push_str(&format!(" AND taken_at <= '{}'", date_to.to_rfc3339()));
            }
            if let Some(min_rating) = f.min_rating {
                query.push_str(&format!(" AND rating >= {}", min_rating));
            }
            if let Some(is_offline) = f.is_offline {
                query.push_str(&format!(
                    " AND is_offline = {}",
                    if is_offline { 1 } else { 0 }
                ));
            }
        }

        let sort_by = filters
            .as_ref()
            .and_then(|f| f.sort_by)
            .unwrap_or(SortBy::DateTaken);
        let sort_order = filters
            .as_ref()
            .and_then(|f| f.sort_order)
            .unwrap_or(SortOrder::Desc);

        let order_column = match sort_by {
            SortBy::DateTaken => "taken_at",
            SortBy::DateAdded => "indexed_at",
            SortBy::DateModified => "modified_at",
            SortBy::FileName => "file_name",
            SortBy::FileSize => "file_size",
            SortBy::Rating => "rating",
            SortBy::Random => "RANDOM()",
        };

        query.push_str(&format!(" ORDER BY {} {}", order_column, sort_order));

        if let Some(l) = limit {
            query.push_str(&format!(" LIMIT {}", l));
        }
        if let Some(o) = offset {
            query.push_str(&format!(" OFFSET {}", o));
        }

        let items = sqlx::query_as::<_, MediaItem>(&query)
            .fetch_all(&self.pool)
            .await?;

        Ok(items)
    }

    pub async fn get_media_item(&self, id: Uuid) -> Result<Option<MediaItem>> {
        let item = sqlx::query_as::<_, MediaItem>("SELECT * FROM media_items WHERE id = ?")
            .bind(id.to_string())
            .fetch_optional(&self.pool)
            .await?;

        Ok(item)
    }

    pub async fn get_media_count(&self, filters: Option<SearchFilters>) -> Result<i64> {
        let mut query = String::from("SELECT COUNT(*) FROM media_items WHERE 1=1");

        if let Some(f) = &filters {
            if let Some(media_types) = &f.media_types {
                let types: Vec<String> = media_types.iter().map(|t| format!("'{}'", t)).collect();
                query.push_str(&format!(" AND media_type IN ({})", types.join(",")));
            }
            if f.is_favorite == Some(true) {
                query.push_str(" AND is_favorite = 1");
            }
            if f.is_hidden == Some(true) {
                query.push_str(" AND is_hidden = 1");
            }
            if let Some(drive_ids) = &f.drive_ids {
                let ids: Vec<String> = drive_ids.iter().map(|id| format!("'{}'", id)).collect();
                query.push_str(&format!(" AND drive_id IN ({})", ids.join(",")));
            }
            if let Some(date_from) = f.date_from {
                query.push_str(&format!(" AND taken_at >= '{}'", date_from.to_rfc3339()));
            }
            if let Some(date_to) = f.date_to {
                query.push_str(&format!(" AND taken_at <= '{}'", date_to.to_rfc3339()));
            }
        }

        let count: i64 = sqlx::query_scalar(&query).fetch_one(&self.pool).await?;

        Ok(count)
    }

    pub async fn insert_media_item(&self, item: &MediaItem) -> Result<()> {
        sqlx::query(
            r#"
            INSERT INTO media_items (
                id, file_path, file_name, file_extension, file_size, mime_type, media_type,
                drive_id, relative_path, hash, perceptual_hash, width, height, duration,
                frame_rate, created_at, updated_at, indexed_at, taken_at, modified_at,
                is_favorite, is_hidden, rating, orientation, camera_make, camera_model,
                lens_model, focal_length, aperture, iso, exposure_time, gps_latitude,
                gps_longitude, gps_altitude, color_space, software, artist, copyright,
                thumbnail_path, preview_path, is_offline, duplicate_group_id
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            "#,
        )
        .bind(item.id.to_string())
        .bind(&item.file_path)
        .bind(&item.file_name)
        .bind(&item.file_extension)
        .bind(item.file_size)
        .bind(&item.mime_type)
        .bind(item.media_type as i32)
        .bind(item.drive_id.to_string())
        .bind(&item.relative_path)
        .bind(&item.hash)
        .bind(&item.perceptual_hash)
        .bind(item.width)
        .bind(item.height)
        .bind(item.duration)
        .bind(item.frame_rate)
        .bind(item.created_at)
        .bind(item.updated_at)
        .bind(item.indexed_at)
        .bind(item.taken_at)
        .bind(item.modified_at)
        .bind(item.is_favorite)
        .bind(item.is_hidden)
        .bind(item.rating)
        .bind(item.orientation)
        .bind(&item.camera_make)
        .bind(&item.camera_model)
        .bind(&item.lens_model)
        .bind(item.focal_length)
        .bind(item.aperture)
        .bind(item.iso)
        .bind(&item.exposure_time)
        .bind(item.gps_latitude)
        .bind(item.gps_longitude)
        .bind(item.gps_altitude)
        .bind(&item.color_space)
        .bind(&item.software)
        .bind(&item.artist)
        .bind(&item.copyright)
        .bind(&item.thumbnail_path)
        .bind(&item.preview_path)
        .bind(item.is_offline)
        .bind(item.duplicate_group_id.map(|id| id.to_string()))
        .execute(&self.pool)
        .await?;

        Ok(())
    }

    pub async fn update_media_item(&self, item: &MediaItem) -> Result<()> {
        sqlx::query(
            r#"
            UPDATE media_items SET
                file_path = ?, file_name = ?, file_extension = ?, file_size = ?,
                mime_type = ?, media_type = ?, drive_id = ?, relative_path = ?,
                hash = ?, perceptual_hash = ?, width = ?, height = ?, duration = ?,
                frame_rate = ?, updated_at = ?, taken_at = ?, modified_at = ?,
                is_favorite = ?, is_hidden = ?, rating = ?, orientation = ?,
                camera_make = ?, camera_model = ?, lens_model = ?, focal_length = ?,
                aperture = ?, iso = ?, exposure_time = ?, gps_latitude = ?,
                gps_longitude = ?, gps_altitude = ?, color_space = ?, software = ?,
                artist = ?, copyright = ?, thumbnail_path = ?, preview_path = ?,
                is_offline = ?, duplicate_group_id = ?
            WHERE id = ?
            "#,
        )
        .bind(&item.file_path)
        .bind(&item.file_name)
        .bind(&item.file_extension)
        .bind(item.file_size)
        .bind(&item.mime_type)
        .bind(item.media_type as i32)
        .bind(item.drive_id.to_string())
        .bind(&item.relative_path)
        .bind(&item.hash)
        .bind(&item.perceptual_hash)
        .bind(item.width)
        .bind(item.height)
        .bind(item.duration)
        .bind(item.frame_rate)
        .bind(item.updated_at)
        .bind(item.taken_at)
        .bind(item.modified_at)
        .bind(item.is_favorite)
        .bind(item.is_hidden)
        .bind(item.rating)
        .bind(item.orientation)
        .bind(&item.camera_make)
        .bind(&item.camera_model)
        .bind(&item.lens_model)
        .bind(item.focal_length)
        .bind(item.aperture)
        .bind(item.iso)
        .bind(&item.exposure_time)
        .bind(item.gps_latitude)
        .bind(item.gps_longitude)
        .bind(item.gps_altitude)
        .bind(&item.color_space)
        .bind(&item.software)
        .bind(&item.artist)
        .bind(&item.copyright)
        .bind(&item.thumbnail_path)
        .bind(&item.preview_path)
        .bind(item.is_offline)
        .bind(item.duplicate_group_id.map(|id| id.to_string()))
        .bind(item.id.to_string())
        .execute(&self.pool)
        .await?;

        Ok(())
    }

    pub async fn upsert_media_item(&self, item: &MediaItem) -> Result<()> {
        if self.get_media_item(item.id).await?.is_some() {
            self.update_media_item(item).await
        } else {
            self.insert_media_item(item).await
        }
    }

    pub async fn delete_media_item(&self, id: Uuid) -> Result<()> {
        sqlx::query("DELETE FROM media_items WHERE id = ?")
            .bind(id.to_string())
            .execute(&self.pool)
            .await?;
        Ok(())
    }

    // Drive queries
    pub async fn get_drives(&self) -> Result<Vec<Drive>> {
        let drives = sqlx::query_as::<_, Drive>("SELECT * FROM drives ORDER BY name")
            .fetch_all(&self.pool)
            .await?;
        Ok(drives)
    }

    pub async fn get_drive(&self, id: Uuid) -> Result<Option<Drive>> {
        let drive = sqlx::query_as::<_, Drive>("SELECT * FROM drives WHERE id = ?")
            .bind(id.to_string())
            .fetch_optional(&self.pool)
            .await?;
        Ok(drive)
    }

    pub async fn upsert_drive(&self, drive: &Drive) -> Result<()> {
        sqlx::query(
            r#"
            INSERT INTO drives (
                id, name, mount_point, file_system, total_space, free_space,
                drive_type, is_removable, is_network, serial_number, volume_label,
                last_seen, last_scanned, scan_status, media_count, video_count,
                is_indexed, excluded_paths
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
                name = excluded.name,
                mount_point = excluded.mount_point,
                file_system = excluded.file_system,
                total_space = excluded.total_space,
                free_space = excluded.free_space,
                drive_type = excluded.drive_type,
                is_removable = excluded.is_removable,
                is_network = excluded.is_network,
                serial_number = excluded.serial_number,
                volume_label = excluded.volume_label,
                last_seen = excluded.last_seen,
                last_scanned = excluded.last_scanned,
                scan_status = excluded.scan_status,
                media_count = excluded.media_count,
                video_count = excluded.video_count,
                is_indexed = excluded.is_indexed,
                excluded_paths = excluded.excluded_paths
            "#,
        )
        .bind(drive.id.to_string())
        .bind(&drive.name)
        .bind(&drive.mount_point)
        .bind(&drive.file_system)
        .bind(drive.total_space)
        .bind(drive.free_space)
        .bind(drive.drive_type as i32)
        .bind(drive.is_removable)
        .bind(drive.is_network)
        .bind(&drive.serial_number)
        .bind(&drive.volume_label)
        .bind(drive.last_seen)
        .bind(drive.last_scanned)
        .bind(drive.scan_status as i32)
        .bind(drive.media_count)
        .bind(drive.video_count)
        .bind(drive.is_indexed)
        .bind(serde_json::to_string(&drive.excluded_paths)?)
        .execute(&self.pool)
        .await?;
        Ok(())
    }

    // Scan path queries
    pub async fn get_scan_paths(&self, drive_id: Option<Uuid>) -> Result<Vec<ScanPath>> {
        let mut query = String::from("SELECT * FROM scan_paths WHERE 1=1");
        if let Some(did) = drive_id {
            query.push_str(&format!(" AND drive_id = '{}'", did));
        }
        query.push_str(" ORDER BY path");

        let paths = sqlx::query_as::<_, ScanPath>(&query)
            .fetch_all(&self.pool)
            .await?;
        Ok(paths)
    }

    pub async fn add_scan_path(&self, path: &ScanPath) -> Result<()> {
        sqlx::query(
            r#"
            INSERT INTO scan_paths (id, drive_id, path, is_recursive, is_excluded, file_count, error_count, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            "#,
        )
        .bind(path.id.to_string())
        .bind(path.drive_id.to_string())
        .bind(&path.path)
        .bind(path.is_recursive)
        .bind(path.is_excluded)
        .bind(path.file_count)
        .bind(path.error_count)
        .bind(path.created_at)
        .execute(&self.pool)
        .await?;
        Ok(())
    }

    pub async fn remove_scan_path(&self, id: Uuid) -> Result<()> {
        sqlx::query("DELETE FROM scan_paths WHERE id = ?")
            .bind(id.to_string())
            .execute(&self.pool)
            .await?;
        Ok(())
    }

    // Album queries
    pub async fn get_albums(&self, album_type: Option<AlbumType>) -> Result<Vec<Album>> {
        let mut query = String::from("SELECT * FROM albums WHERE 1=1");
        if let Some(t) = album_type {
            query.push_str(&format!(" AND album_type = {}", t as i32));
        }
        query.push_str(" ORDER BY sort_order, name");

        let albums = sqlx::query_as::<_, Album>(&query)
            .fetch_all(&self.pool)
            .await?;
        Ok(albums)
    }

    pub async fn get_album(&self, id: Uuid) -> Result<Option<Album>> {
        let album = sqlx::query_as::<_, Album>("SELECT * FROM albums WHERE id = ?")
            .bind(id.to_string())
            .fetch_optional(&self.pool)
            .await?;
        Ok(album)
    }

    pub async fn create_album(&self, album: &Album) -> Result<()> {
        sqlx::query(
            r#"
            INSERT INTO albums (id, name, description, cover_media_id, album_type, smart_criteria, is_system, sort_order, created_at, updated_at, created_by)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            "#,
        )
        .bind(album.id.to_string())
        .bind(&album.name)
        .bind(&album.description)
        .bind(album.cover_media_id.map(|id| id.to_string()))
        .bind(album.album_type as i32)
        .bind(&album.smart_criteria)
        .bind(album.is_system)
        .bind(album.sort_order)
        .bind(album.created_at)
        .bind(album.updated_at)
        .bind(&album.created_by)
        .execute(&self.pool)
        .await?;
        Ok(())
    }

    pub async fn update_album(&self, album: &Album) -> Result<()> {
        sqlx::query(
            r#"
            UPDATE albums SET
                name = ?, description = ?, cover_media_id = ?, album_type = ?,
                smart_criteria = ?, is_system = ?, sort_order = ?, updated_at = ?
            WHERE id = ?
            "#,
        )
        .bind(&album.name)
        .bind(&album.description)
        .bind(album.cover_media_id.map(|id| id.to_string()))
        .bind(album.album_type as i32)
        .bind(&album.smart_criteria)
        .bind(album.is_system)
        .bind(album.sort_order)
        .bind(album.updated_at)
        .bind(album.id.to_string())
        .execute(&self.pool)
        .await?;
        Ok(())
    }

    pub async fn delete_album(&self, id: Uuid) -> Result<()> {
        sqlx::query("DELETE FROM albums WHERE id = ?")
            .bind(id.to_string())
            .execute(&self.pool)
            .await?;
        Ok(())
    }

    pub async fn add_media_to_album(
        &self,
        album_id: Uuid,
        media_id: Uuid,
        position: i32,
    ) -> Result<()> {
        sqlx::query(
            "INSERT OR IGNORE INTO album_media (id, album_id, media_id, position, added_at) VALUES (?, ?, ?, ?, ?)"
        )
        .bind(Uuid::new_v4().to_string())
        .bind(album_id.to_string())
        .bind(media_id.to_string())
        .bind(position)
        .bind(Utc::now())
        .execute(&self.pool)
        .await?;
        Ok(())
    }

    pub async fn remove_media_from_album(&self, album_id: Uuid, media_id: Uuid) -> Result<()> {
        sqlx::query("DELETE FROM album_media WHERE album_id = ? AND media_id = ?")
            .bind(album_id.to_string())
            .bind(media_id.to_string())
            .execute(&self.pool)
            .await?;
        Ok(())
    }

    pub async fn get_album_media(&self, album_id: Uuid) -> Result<Vec<MediaItem>> {
        let media = sqlx::query_as::<_, MediaItem>(
            r#"
            SELECT mi.* FROM media_items mi
            JOIN album_media am ON mi.id = am.media_id
            WHERE am.album_id = ?
            ORDER BY am.position
            "#,
        )
        .bind(album_id.to_string())
        .fetch_all(&self.pool)
        .await?;
        Ok(media)
    }

    // People/Face queries
    pub async fn get_people(&self) -> Result<Vec<Person>> {
        let people = sqlx::query_as::<_, Person>("SELECT * FROM people ORDER BY name")
            .fetch_all(&self.pool)
            .await?;
        Ok(people)
    }

    pub async fn get_person(&self, id: Uuid) -> Result<Option<Person>> {
        let person = sqlx::query_as::<_, Person>("SELECT * FROM people WHERE id = ?")
            .bind(id.to_string())
            .fetch_optional(&self.pool)
            .await?;
        Ok(person)
    }

    pub async fn upsert_person(&self, person: &Person) -> Result<()> {
        sqlx::query(
            r#"
            INSERT INTO people (id, name, display_name, alias, birth_date, profile_face_id, face_count, media_count, is_favorite, is_hidden, group_id, color, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
                name = excluded.name,
                display_name = excluded.display_name,
                alias = excluded.alias,
                birth_date = excluded.birth_date,
                profile_face_id = excluded.profile_face_id,
                face_count = excluded.face_count,
                media_count = excluded.media_count,
                is_favorite = excluded.is_favorite,
                is_hidden = excluded.is_hidden,
                group_id = excluded.group_id,
                color = excluded.color,
                updated_at = excluded.updated_at
            "#,
        )
        .bind(person.id.to_string())
        .bind(&person.name)
        .bind(&person.display_name)
        .bind(&person.alias)
        .bind(person.birth_date)
        .bind(person.profile_face_id.map(|id| id.to_string()))
        .bind(person.face_count)
        .bind(person.media_count)
        .bind(person.is_favorite)
        .bind(person.is_hidden)
        .bind(person.group_id.map(|id| id.to_string()))
        .bind(&person.color)
        .bind(person.created_at)
        .bind(person.updated_at)
        .execute(&self.pool)
        .await?;
        Ok(())
    }

    pub async fn merge_people(&self, source_id: Uuid, target_id: Uuid) -> Result<()> {
        let mut tx = self.pool.begin().await?;

        // Update faces to point to target person
        sqlx::query("UPDATE faces SET person_id = ? WHERE person_id = ?")
            .bind(target_id.to_string())
            .bind(source_id.to_string())
            .execute(&mut *tx)
            .await?;

        // Update media counts
        let source = self.get_person(source_id).await?;
        let target = self.get_person(target_id).await?;

        if let (Some(s), Some(mut t)) = (source, target) {
            t.face_count += s.face_count;
            t.media_count += s.media_count;
            t.updated_at = Utc::now();
            self.upsert_person(&t).await?;
        }

        // Delete source person
        sqlx::query("DELETE FROM people WHERE id = ?")
            .bind(source_id.to_string())
            .execute(&mut *tx)
            .await?;

        tx.commit().await?;
        Ok(())
    }

    // Face queries
    pub async fn get_faces_for_media(&self, media_id: Uuid) -> Result<Vec<Face>> {
        let faces = sqlx::query_as::<_, Face>("SELECT * FROM faces WHERE media_id = ?")
            .bind(media_id.to_string())
            .fetch_all(&self.pool)
            .await?;
        Ok(faces)
    }

    pub async fn insert_face(&self, face: &Face) -> Result<()> {
        sqlx::query(
            r#"
            INSERT INTO faces (id, person_id, media_id, embedding, bounding_box, confidence, quality_score, landmarks, pose, age_estimate, gender_estimate, emotion, is_verified, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            "#,
        )
        .bind(face.id.to_string())
        .bind(face.person_id.map(|id| id.to_string()))
        .bind(face.media_id.to_string())
        .bind(serde_json::to_string(&face.embedding)?)
        .bind(serde_json::to_string(&face.bounding_box)?)
        .bind(face.confidence)
        .bind(face.quality_score)
        .bind(face.landmarks.as_ref().map(serde_json::to_string).transpose()?)
        .bind(face.pose.as_ref().map(serde_json::to_string).transpose()?)
        .bind(face.age_estimate)
        .bind(&face.gender_estimate)
        .bind(&face.emotion)
        .bind(face.is_verified)
        .bind(face.created_at)
        .execute(&self.pool)
        .await?;
        Ok(())
    }

    // Category queries
    pub async fn get_categories(
        &self,
        category_type: Option<CategoryType>,
    ) -> Result<Vec<Category>> {
        let mut query = String::from("SELECT * FROM categories WHERE 1=1");
        if let Some(t) = category_type {
            query.push_str(&format!(" AND category_type = {}", t as i32));
        }
        query.push_str(" ORDER BY sort_order, name");

        let categories = sqlx::query_as::<_, Category>(&query)
            .fetch_all(&self.pool)
            .await?;
        Ok(categories)
    }

    // Tag queries
    pub async fn get_tags(&self) -> Result<Vec<Tag>> {
        let tags = sqlx::query_as::<_, Tag>("SELECT * FROM tags ORDER BY usage_count DESC, name")
            .fetch_all(&self.pool)
            .await?;
        Ok(tags)
    }

    // Search
    pub async fn search_media(&self, query: &str, limit: i32) -> Result<Vec<MediaItem>> {
        let search_query = format!("%{}%", query);
        let items = sqlx::query_as::<_, MediaItem>(
            r#"
            SELECT * FROM media_items
            WHERE file_name LIKE ? OR file_path LIKE ?
            ORDER BY
                CASE WHEN file_name LIKE ? THEN 0 ELSE 1 END,
                taken_at DESC
            LIMIT ?
            "#,
        )
        .bind(&search_query)
        .bind(&search_query)
        .bind(&search_query)
        .bind(limit)
        .fetch_all(&self.pool)
        .await?;
        Ok(items)
    }

    // Settings
    pub async fn get_setting(&self, key: &str) -> Result<Option<String>> {
        let value: Option<String> =
            sqlx::query_scalar("SELECT value FROM app_settings WHERE key = ?")
                .bind(key)
                .fetch_optional(&self.pool)
                .await?;
        Ok(value)
    }

    pub async fn set_setting(&self, key: &str, value: &str) -> Result<()> {
        sqlx::query(
            "INSERT OR REPLACE INTO app_settings (id, key, value, category, updated_at) VALUES (?, ?, ?, (SELECT category FROM app_settings WHERE key = ?), ?)"
        )
        .bind(Uuid::new_v4().to_string())
        .bind(key)
        .bind(value)
        .bind(key)
        .bind(Utc::now())
        .execute(&self.pool)
        .await?;
        Ok(())
    }

    pub async fn get_all_settings(&self) -> Result<Vec<AppSettings>> {
        let settings =
            sqlx::query_as::<_, AppSettings>("SELECT * FROM app_settings ORDER BY category, key")
                .fetch_all(&self.pool)
                .await?;
        Ok(settings)
    }

    // Statistics
    pub async fn get_library_stats(&self) -> Result<LibraryStats> {
        let total_media: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM media_items")
            .fetch_one(&self.pool)
            .await?;
        let total_images: i64 =
            sqlx::query_scalar("SELECT COUNT(*) FROM media_items WHERE media_type = 0")
                .fetch_one(&self.pool)
                .await?;
        let total_videos: i64 =
            sqlx::query_scalar("SELECT COUNT(*) FROM media_items WHERE media_type = 1")
                .fetch_one(&self.pool)
                .await?;
        let total_size: i64 =
            sqlx::query_scalar("SELECT COALESCE(SUM(file_size), 0) FROM media_items")
                .fetch_one(&self.pool)
                .await?;
        let total_people: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM people")
            .fetch_one(&self.pool)
            .await?;
        let total_albums: i64 =
            sqlx::query_scalar("SELECT COUNT(*) FROM albums WHERE is_system = 0")
                .fetch_one(&self.pool)
                .await?;
        let total_categories: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM categories")
            .fetch_one(&self.pool)
            .await?;
        let total_duplicates: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM duplicate_members")
            .fetch_one(&self.pool)
            .await?;
        let offline_media: i64 =
            sqlx::query_scalar("SELECT COUNT(*) FROM media_items WHERE is_offline = 1")
                .fetch_one(&self.pool)
                .await?;
        let favorite_count: i64 =
            sqlx::query_scalar("SELECT COUNT(*) FROM media_items WHERE is_favorite = 1")
                .fetch_one(&self.pool)
                .await?;
        let hidden_count: i64 =
            sqlx::query_scalar("SELECT COUNT(*) FROM media_items WHERE is_hidden = 1")
                .fetch_one(&self.pool)
                .await?;

        // By year
        let by_year_rows = sqlx::query("SELECT CAST(strftime('%Y', taken_at) AS INTEGER) as year, COUNT(*) as count FROM media_items WHERE taken_at IS NOT NULL GROUP BY year ORDER BY year DESC")
            .fetch_all(&self.pool)
            .await?;
        let mut by_year = HashMap::new();
        for row in by_year_rows {
            by_year.insert(row.get("year"), row.get("count"));
        }

        // By camera
        let by_camera_rows = sqlx::query("SELECT camera_make, COUNT(*) as count FROM media_items WHERE camera_make IS NOT NULL GROUP BY camera_make ORDER BY count DESC LIMIT 20")
            .fetch_all(&self.pool)
            .await?;
        let mut by_camera = HashMap::new();
        for row in by_camera_rows {
            by_camera.insert(row.get("camera_make"), row.get("count"));
        }

        // By drive
        let drives = self.get_drives().await?;
        let mut by_drive = HashMap::new();
        for drive in drives {
            let media_count: i64 =
                sqlx::query_scalar("SELECT COUNT(*) FROM media_items WHERE drive_id = ?")
                    .bind(drive.id.to_string())
                    .fetch_one(&self.pool)
                    .await?;
            let total_size: i64 = sqlx::query_scalar(
                "SELECT COALESCE(SUM(file_size), 0) FROM media_items WHERE drive_id = ?",
            )
            .bind(drive.id.to_string())
            .fetch_one(&self.pool)
            .await?;
            by_drive.insert(
                drive.id,
                DriveStats {
                    drive_id: drive.id,
                    drive_name: drive.name,
                    media_count,
                    total_size,
                    free_space: drive.free_space,
                    is_online: drive.scan_status != ScanStatus::Error,
                },
            );
        }

        Ok(LibraryStats {
            total_media,
            total_images,
            total_videos,
            total_size,
            total_people,
            total_albums,
            total_categories,
            total_duplicates,
            offline_media,
            favorite_count,
            hidden_count,
            by_year,
            by_camera,
            by_drive,
        })
    }

    // Duplicate queries
    pub async fn get_duplicate_groups(&self) -> Result<Vec<DuplicateGroup>> {
        let groups = sqlx::query_as::<_, DuplicateGroup>(
            "SELECT * FROM duplicate_groups ORDER BY created_at DESC",
        )
        .fetch_all(&self.pool)
        .await?;
        Ok(groups)
    }

    pub async fn get_duplicate_members(&self, group_id: Uuid) -> Result<Vec<DuplicateMember>> {
        let members = sqlx::query_as::<_, DuplicateMember>(
            "SELECT * FROM duplicate_members WHERE group_id = ?",
        )
        .bind(group_id.to_string())
        .fetch_all(&self.pool)
        .await?;
        Ok(members)
    }

    // Backup/Restore
    pub async fn backup_database(&self, backup_path: &PathBuf) -> Result<()> {
        let backup = self.pool.backup(backup_path).await?;
        backup.step(-1).await?;
        backup.finish().await?;
        Ok(())
    }
}

use std::collections::HashMap;
