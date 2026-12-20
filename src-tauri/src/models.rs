use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use std::collections::HashMap;
use uuid::Uuid;

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct MediaItem {
    pub id: Uuid,
    pub file_path: String,
    pub file_name: String,
    pub file_extension: String,
    pub file_size: i64,
    pub mime_type: String,
    pub media_type: MediaType,
    pub drive_id: Uuid,
    pub relative_path: String,
    pub hash: Option<String>,
    pub perceptual_hash: Option<String>,
    pub width: Option<i32>,
    pub height: Option<i32>,
    pub duration: Option<f64>,
    pub frame_rate: Option<f64>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
    pub indexed_at: DateTime<Utc>,
    pub taken_at: Option<DateTime<Utc>>,
    pub modified_at: Option<DateTime<Utc>>,
    pub is_favorite: bool,
    pub is_hidden: bool,
    pub rating: i32,
    pub orientation: Option<i32>,
    pub camera_make: Option<String>,
    pub camera_model: Option<String>,
    pub lens_model: Option<String>,
    pub focal_length: Option<f64>,
    pub aperture: Option<f64>,
    pub iso: Option<i32>,
    pub exposure_time: Option<String>,
    pub gps_latitude: Option<f64>,
    pub gps_longitude: Option<f64>,
    pub gps_altitude: Option<f64>,
    pub color_space: Option<String>,
    pub software: Option<String>,
    pub artist: Option<String>,
    pub copyright: Option<String>,
    pub thumbnail_path: Option<String>,
    pub preview_path: Option<String>,
    pub is_offline: bool,
    pub duplicate_group_id: Option<Uuid>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, sqlx::Type)]
#[serde(rename_all = "lowercase")]
#[sqlx(type_name = "media_type", rename_all = "lowercase")]
pub enum MediaType {
    Image,
    Video,
    Audio,
    Unknown,
}

impl std::fmt::Display for MediaType {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            MediaType::Image => write!(f, "image"),
            MediaType::Video => write!(f, "video"),
            MediaType::Audio => write!(f, "audio"),
            MediaType::Unknown => write!(f, "unknown"),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct Drive {
    pub id: Uuid,
    pub name: String,
    pub mount_point: String,
    pub file_system: Option<String>,
    pub total_space: i64,
    pub free_space: i64,
    pub drive_type: DriveType,
    pub is_removable: bool,
    pub is_network: bool,
    pub serial_number: Option<String>,
    pub volume_label: Option<String>,
    pub last_seen: DateTime<Utc>,
    pub last_scanned: Option<DateTime<Utc>>,
    pub scan_status: ScanStatus,
    pub media_count: i64,
    pub video_count: i64,
    pub is_indexed: bool,
    pub excluded_paths: Vec<String>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, sqlx::Type)]
#[sqlx(type_name = "drive_type", rename_all = "lowercase")]
pub enum DriveType {
    Internal,
    External,
    Network,
    Removable,
    Unknown,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, sqlx::Type)]
#[sqlx(type_name = "scan_status", rename_all = "lowercase")]
pub enum ScanStatus {
    Idle,
    Scanning,
    Paused,
    Completed,
    Error,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct ScanPath {
    pub id: Uuid,
    pub drive_id: Uuid,
    pub path: String,
    pub is_recursive: bool,
    pub is_excluded: bool,
    pub last_scanned: Option<DateTime<Utc>>,
    pub file_count: i64,
    pub error_count: i64,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct Album {
    pub id: Uuid,
    pub name: String,
    pub description: Option<String>,
    pub cover_media_id: Option<Uuid>,
    pub album_type: AlbumType,
    pub smart_criteria: Option<String>,
    pub is_system: bool,
    pub sort_order: i32,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
    pub created_by: Option<String>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, sqlx::Type)]
#[serde(rename_all = "lowercase")]
#[sqlx(type_name = "album_type", rename_all = "lowercase")]
pub enum AlbumType {
    Manual,
    Smart,
    Person,
    Place,
    Event,
    Travel,
    Camera,
    Date,
    Favorite,
    Shared,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct AlbumMedia {
    pub id: Uuid,
    pub album_id: Uuid,
    pub media_id: Uuid,
    pub position: i32,
    pub added_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct Person {
    pub id: Uuid,
    pub name: String,
    pub display_name: Option<String>,
    pub alias: Option<String>,
    pub birth_date: Option<DateTime<Utc>>,
    pub profile_face_id: Option<Uuid>,
    pub face_count: i32,
    pub media_count: i32,
    pub is_favorite: bool,
    pub is_hidden: bool,
    pub group_id: Option<Uuid>,
    pub color: Option<String>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct Face {
    pub id: Uuid,
    pub person_id: Option<Uuid>,
    pub media_id: Uuid,
    pub embedding: Vec<f32>,
    pub bounding_box: BoundingBox,
    pub confidence: f32,
    pub quality_score: f32,
    pub landmarks: Option<Vec<FaceLandmark>>,
    pub pose: Option<FacePose>,
    pub age_estimate: Option<i32>,
    pub gender_estimate: Option<String>,
    pub emotion: Option<String>,
    pub is_verified: bool,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BoundingBox {
    pub x: f32,
    pub y: f32,
    pub width: f32,
    pub height: f32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FaceLandmark {
    pub x: f32,
    pub y: f32,
    pub landmark_type: LandmarkType,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum LandmarkType {
    LeftEye,
    RightEye,
    Nose,
    LeftMouth,
    RightMouth,
    LeftEar,
    RightEar,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FacePose {
    pub yaw: f32,
    pub pitch: f32,
    pub roll: f32,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct Category {
    pub id: Uuid,
    pub name: String,
    pub display_name: String,
    pub parent_id: Option<Uuid>,
    pub category_type: CategoryType,
    pub icon: Option<String>,
    pub color: Option<String>,
    pub is_system: bool,
    pub sort_order: i32,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, sqlx::Type)]
#[sqlx(type_name = "category_type", rename_all = "lowercase")]
pub enum CategoryType {
    People,
    Place,
    Subject,
    Event,
    Style,
    Technical,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct MediaCategory {
    pub id: Uuid,
    pub media_id: Uuid,
    pub category_id: Uuid,
    pub confidence: f32,
    pub source: CategorySource,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, sqlx::Type)]
#[sqlx(type_name = "category_source", rename_all = "lowercase")]
pub enum CategorySource {
    Ai,
    Manual,
    Metadata,
    Inferred,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct Tag {
    pub id: Uuid,
    pub name: String,
    pub color: Option<String>,
    pub usage_count: i32,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct MediaTag {
    pub id: Uuid,
    pub media_id: Uuid,
    pub tag_id: Uuid,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct DuplicateGroup {
    pub id: Uuid,
    pub group_type: DuplicateType,
    pub reference_media_id: Uuid,
    pub similarity_threshold: f32,
    pub created_at: DateTime<Utc>,
    pub resolved_at: Option<DateTime<Utc>>,
    pub resolution: Option<DuplicateResolution>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, sqlx::Type)]
#[serde(rename_all = "snake_case")]
#[sqlx(type_name = "duplicate_type", rename_all = "lowercase")]
pub enum DuplicateType {
    Exact,
    Visual,
    Similar,
    DifferentResolution,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, sqlx::Type)]
#[serde(rename_all = "snake_case")]
#[sqlx(type_name = "duplicate_resolution", rename_all = "lowercase")]
pub enum DuplicateResolution {
    KeepReference,
    KeepNewest,
    KeepOldest,
    KeepHighestQuality,
    KeepAll,
    Custom,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct DuplicateMember {
    pub id: Uuid,
    pub group_id: Uuid,
    pub media_id: Uuid,
    pub similarity_score: f32,
    pub difference_details: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct VideoProject {
    pub id: Uuid,
    pub name: String,
    pub description: Option<String>,
    pub aspect_ratio: AspectRatio,
    pub duration: Option<f64>,
    pub timeline_data: String,
    pub thumbnail_path: Option<String>,
    pub export_path: Option<String>,
    pub status: ProjectStatus,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, sqlx::Type)]
#[sqlx(type_name = "aspect_ratio", rename_all = "lowercase")]
pub enum AspectRatio {
    Ratio9x16,
    Ratio16x9,
    Ratio1x1,
    Ratio4x5,
    Ratio4x3,
    Custom,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, sqlx::Type)]
#[serde(rename_all = "lowercase")]
#[sqlx(type_name = "project_status", rename_all = "lowercase")]
pub enum ProjectStatus {
    Draft,
    Editing,
    Rendering,
    Completed,
    Failed,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct AppSettings {
    pub id: Uuid,
    pub key: String,
    pub value: String,
    pub category: String,
    pub description: Option<String>,
    pub is_system: bool,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct ScanHistory {
    pub id: Uuid,
    pub drive_id: Uuid,
    pub path_id: Option<Uuid>,
    pub started_at: DateTime<Utc>,
    pub completed_at: Option<DateTime<Utc>>,
    pub status: ScanStatus,
    pub files_found: i64,
    pub files_new: i64,
    pub files_updated: i64,
    pub files_deleted: i64,
    pub errors: i64,
    pub error_details: Option<String>,
    pub duration_ms: i64,
}

// Request/Response DTOs
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MediaItemResponse {
    pub id: Uuid,
    pub file_name: String,
    pub file_path: String,
    pub media_type: MediaType,
    pub width: Option<i32>,
    pub height: Option<i32>,
    pub duration: Option<f64>,
    pub taken_at: Option<DateTime<Utc>>,
    pub is_favorite: bool,
    pub is_hidden: bool,
    pub rating: i32,
    pub thumbnail_path: Option<String>,
    pub is_offline: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SearchFilters {
    pub query: Option<String>,
    pub media_types: Option<Vec<MediaType>>,
    pub date_from: Option<DateTime<Utc>>,
    pub date_to: Option<DateTime<Utc>>,
    pub people_ids: Option<Vec<Uuid>>,
    pub category_ids: Option<Vec<Uuid>>,
    pub tag_ids: Option<Vec<Uuid>>,
    pub album_ids: Option<Vec<Uuid>>,
    pub drive_ids: Option<Vec<Uuid>>,
    pub camera_makes: Option<Vec<String>>,
    pub camera_models: Option<Vec<String>>,
    pub min_rating: Option<i32>,
    pub max_rating: Option<i32>,
    pub is_favorite: Option<bool>,
    pub is_hidden: Option<bool>,
    pub is_offline: Option<bool>,
    pub has_gps: Option<bool>,
    pub min_width: Option<i32>,
    pub max_width: Option<i32>,
    pub min_height: Option<i32>,
    pub max_height: Option<i32>,
    pub sort_by: Option<SortBy>,
    pub sort_order: Option<SortOrder>,
    pub limit: Option<i32>,
    pub offset: Option<i32>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum SortBy {
    DateTaken,
    DateAdded,
    DateModified,
    FileName,
    FileSize,
    Rating,
    Random,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum SortOrder {
    Asc,
    Desc,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ScanProgress {
    pub scan_id: Uuid,
    pub drive_id: Uuid,
    pub path: String,
    pub files_processed: i64,
    pub files_total: i64,
    pub current_file: Option<String>,
    pub status: ScanStatus,
    pub errors: i64,
    pub started_at: DateTime<Utc>,
    pub estimated_remaining: Option<i64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LibraryStats {
    pub total_media: i64,
    pub total_images: i64,
    pub total_videos: i64,
    pub total_size: i64,
    pub total_people: i64,
    pub total_albums: i64,
    pub total_categories: i64,
    pub total_duplicates: i64,
    pub offline_media: i64,
    pub favorite_count: i64,
    pub hidden_count: i64,
    pub by_year: HashMap<i32, i64>,
    pub by_camera: HashMap<String, i64>,
    pub by_drive: HashMap<Uuid, DriveStats>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DriveStats {
    pub drive_id: Uuid,
    pub drive_name: String,
    pub media_count: i64,
    pub total_size: i64,
    pub free_space: i64,
    pub is_online: bool,
}
