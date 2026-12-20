import { invoke } from '@tauri-apps/api/core'
export { invoke } from '@tauri-apps/api/core'
import { open, save, message as showDialogMessage, ask, confirm } from '@tauri-apps/plugin-dialog'
import { readDir, readTextFile, writeTextFile } from '@tauri-apps/plugin-fs'
import { openUrl } from '@tauri-apps/plugin-opener'
import { getCurrentWindow } from '@tauri-apps/api/window'
import { WebviewWindow } from '@tauri-apps/api/webviewWindow'
import { appDataDir, join } from '@tauri-apps/api/path'
import { listen } from '@tauri-apps/api/event'

export type MediaType = 'image' | 'video' | 'audio' | 'unknown'
export type AlbumType = 'manual' | 'smart' | 'person' | 'place' | 'event' | 'travel' | 'camera' | 'date' | 'favorite' | 'shared'
export type AspectRatio = 'Ratio9x16' | 'Ratio16x9' | 'Ratio1x1' | 'Ratio4x5' | 'Ratio4x3' | 'Custom'
export type ProjectStatus = 'draft' | 'editing' | 'rendering' | 'completed' | 'failed'
export type DuplicateType = 'exact' | 'visual' | 'similar' | 'different_resolution'
export type DuplicateResolution = 'keep_reference' | 'keep_newest' | 'keep_oldest' | 'keep_highest_quality' | 'keep_all' | 'custom'

// Type definitions matching Rust backend
export interface MediaItem {
  id: string
  file_name: string
  file_path: string
  mime_type?: string
  media_type: 'image' | 'video' | 'audio' | 'unknown'
  width?: number
  height?: number
  file_size?: number
  duration?: number
  taken_at?: string
  created_at?: string
  camera_make?: string | null
  camera_model?: string | null
  is_favorite: boolean
  is_hidden: boolean
  rating: number
  thumbnail_path?: string
  is_offline: boolean
}

export interface SearchFilters {
  query?: string
  media_types?: ('image' | 'video' | 'audio' | 'unknown')[]
  date_from?: string
  date_to?: string
  people_ids?: string[]
  category_ids?: string[]
  tag_ids?: string[]
  album_ids?: string[]
  drive_ids?: string[]
  camera_makes?: string[]
  camera_models?: string[]
  min_rating?: number
  max_rating?: number
  is_favorite?: boolean
  is_hidden?: boolean
  is_offline?: boolean
  has_gps?: boolean
  min_width?: number
  max_width?: number
  min_height?: number
  max_height?: number
  sort_by?: 'date_taken' | 'date_added' | 'date_modified' | 'file_name' | 'file_size' | 'rating' | 'random'
  sort_order?: 'asc' | 'desc'
  limit?: number
  offset?: number
}

export interface Album {
  id: string
  name: string
  description?: string
  cover_media_id?: string
  album_type: 'manual' | 'smart' | 'person' | 'place' | 'event' | 'travel' | 'camera' | 'date' | 'favorite' | 'shared'
  smart_criteria?: string
  is_system: boolean
  sort_order: number
  created_at: string
  updated_at: string
}

export interface Person {
  id: string
  name: string
  display_name?: string
  alias?: string
  birth_date?: string
  profile_face_id?: string
  face_count: number
  media_count: number
  is_favorite: boolean
  is_hidden: boolean
  group_id?: string
  color?: string
  created_at: string
  updated_at: string
}

export interface Face {
  id: string
  person_id?: string
  media_id: string
  embedding: number[]
  bounding_box: { x: number; y: number; width: number; height: number }
  confidence: number
  quality_score: number
  landmarks?: Array<{ x: number; y: number; landmark_type: string }>
  pose?: { yaw: number; pitch: number; roll: number }
  age_estimate?: number
  gender_estimate?: string
  emotion?: string
  is_verified: boolean
  created_at: string
}

export interface Drive {
  id: string
  name: string
  mount_point: string
  file_system?: string
  total_space: number
  free_space: number
  drive_type: 'internal' | 'external' | 'network' | 'removable' | 'unknown'
  is_removable: boolean
  is_network: boolean
  serial_number?: string
  volume_label?: string
  last_seen: string
  last_scanned?: string
  scan_status: 'idle' | 'scanning' | 'paused' | 'completed' | 'error'
  media_count: number
  video_count: number
  is_indexed: boolean
  excluded_paths: string[]
}

export interface ScanPath {
  id: string
  drive_id: string
  path: string
  is_recursive: boolean
  is_excluded: boolean
  last_scanned?: string
  file_count: number
  error_count: number
  created_at: string
}

export interface ScanProgress {
  scan_id: string
  drive_id: string
  path: string
  files_processed: number
  files_total: number
  current_file?: string
  status: 'idle' | 'scanning' | 'paused' | 'completed' | 'error'
  errors: number
  started_at: string
  estimated_remaining?: number
}

export interface LibraryStats {
  total_media: number
  total_images: number
  total_videos: number
  total_size: number
  total_people: number
  total_albums: number
  total_categories: number
  total_duplicates: number
  offline_media: number
  favorite_count: number
  hidden_count: number
  by_year: Record<string, number>
  by_camera: Record<string, number>
  by_drive: Record<string, DriveStats>
}

export interface DriveStats {
  drive_id: string
  drive_name: string
  media_count: number
  total_size: number
  free_space: number
  is_online: boolean
}

export interface VideoInfo {
  duration: number
  width: number
  height: number
  frame_rate: number
  codec: string
  bitrate: number
  format: string
}

export interface VideoProject {
  id: string
  name: string
  description?: string
  aspect_ratio: AspectRatio
  duration?: number
  timeline_data: string
  thumbnail_path?: string
  export_path?: string
  status: ProjectStatus
  created_at: string
  updated_at: string
}

export interface AppSettings {
  id: string
  key: string
  value: string
  category: string
  description?: string
  is_system: boolean
  updated_at: string
}

export interface Category {
  id: string
  name: string
  display_name: string
  parent_id?: string
  category_type: 'people' | 'place' | 'subject' | 'event' | 'style' | 'technical'
  icon?: string
  color?: string
  is_system: boolean
  sort_order: number
  created_at: string
}

export interface Tag {
  id: string
  name: string
  color?: string
  usage_count: number
  created_at: string
}

export interface DuplicateGroup {
  id: string
  group_type: DuplicateType
  reference_media_id: string
  similarity_threshold: number
  created_at: string
  resolved_at?: string
  resolution?: DuplicateResolution
}

export interface DuplicateMember {
  id: string
  group_id: string
  media_id: string
  similarity_score: number
  difference_details?: string
}

// Media API
export async function getMediaItems(filters?: SearchFilters, limit?: number, offset?: number): Promise<MediaItem[]> {
  return invoke('get_media_items', { filters, limit, offset })
}

export async function getMediaItem(id: string): Promise<MediaItem | null> {
  return invoke('get_media_item', { id })
}

export async function searchMedia(query: string, limit?: number): Promise<MediaItem[]> {
  return invoke('search_media', { query, limit })
}

export async function getMediaCount(filters?: SearchFilters): Promise<number> {
  return invoke('get_media_count', { filters })
}

// Scanner API
export async function startScan(driveId?: string, pathId?: string): Promise<void> {
  return invoke('start_scan', { drive_id: driveId, path_id: pathId })
}

export async function stopScan(): Promise<void> {
  return invoke('stop_scan')
}

export async function getScanStatus(): Promise<ScanProgress> {
  return invoke('get_scan_status')
}

export async function addScanPath(driveId: string, path: string, isRecursive: boolean): Promise<ScanPath> {
  return invoke('add_scan_path', { drive_id: driveId, path, is_recursive: isRecursive })
}

export async function removeScanPath(pathId: string): Promise<void> {
  return invoke('remove_scan_path', { path_id: pathId })
}

export async function getScanPaths(driveId?: string): Promise<ScanPath[]> {
  return invoke('get_scan_paths', { drive_id: driveId })
}

// Metadata API
export async function extractMetadata(filePath: string): Promise<MediaItem> {
  return invoke('extract_metadata', { file_path: filePath })
}

export async function refreshMetadata(mediaId: string): Promise<MediaItem> {
  return invoke('refresh_metadata', { media_id: mediaId })
}

// Album API
export async function createAlbum(
  name: string,
  description?: string,
  albumType?: Album['album_type'],
  smartCriteria?: string
): Promise<Album> {
  return invoke('create_album', { name, description, album_type: albumType, smart_criteria: smartCriteria })
}

export async function getAlbums(albumType?: Album['album_type']): Promise<Album[]> {
  return invoke('get_albums', { album_type: albumType })
}

export async function getAlbum(id: string): Promise<Album | null> {
  return invoke('get_album', { id })
}

export async function updateAlbum(
  id: string,
  updates: Partial<Pick<Album, 'name' | 'description' | 'cover_media_id' | 'sort_order'>>
): Promise<Album> {
  return invoke('update_album', { id, ...updates })
}

export async function deleteAlbum(id: string): Promise<void> {
  return invoke('delete_album', { id })
}

export async function addToAlbum(albumId: string, mediaId: string): Promise<void> {
  return invoke('add_to_album', { album_id: albumId, media_id: mediaId })
}

export async function removeFromAlbum(albumId: string, mediaId: string): Promise<void> {
  return invoke('remove_from_album', { album_id: albumId, media_id: mediaId })
}

// Favorites API
export async function toggleFavorite(mediaId: string): Promise<MediaItem> {
  return invoke('toggle_favorite', { media_id: mediaId })
}

export async function getFavorites(limit?: number, offset?: number): Promise<MediaItem[]> {
  return invoke('get_favorites', { limit, offset })
}

// People/Face API
export async function getPeople(): Promise<Person[]> {
  return invoke('get_people')
}

export async function getPerson(id: string): Promise<Person | null> {
  return invoke('get_person', { id })
}

export async function updatePerson(
  id: string,
  updates: Partial<Pick<Person, 'name' | 'display_name' | 'alias' | 'is_favorite' | 'is_hidden'>>
): Promise<Person> {
  return invoke('update_person', { id, ...updates })
}

export async function mergePeople(sourceId: string, targetId: string): Promise<void> {
  return invoke('merge_people', { source_id: sourceId, target_id: targetId })
}

export async function splitPerson(personId: string, faceIds: string[], newName: string): Promise<Person> {
  return invoke('split_person', { person_id: personId, face_ids: faceIds, new_name: newName })
}

export async function getFacesForMedia(mediaId: string): Promise<Face[]> {
  return invoke('get_faces_for_media', { media_id: mediaId })
}

// Search API
export async function searchByText(query: string, limit?: number): Promise<MediaItem[]> {
  return invoke('search_by_text', { query, limit })
}

export async function searchByFilters(filters: SearchFilters, limit?: number, offset?: number): Promise<MediaItem[]> {
  return invoke('search_by_filters', { filters, limit, offset })
}

export async function getSearchSuggestions(query: string): Promise<string[]> {
  return invoke('get_search_suggestions', { query })
}

// Duplicate API
export async function findDuplicates(
  duplicateType: DuplicateGroup['group_type'],
  threshold?: number
): Promise<DuplicateGroup[]> {
  return invoke('find_duplicates', { duplicate_type: duplicateType, threshold })
}

export async function getDuplicateGroups(): Promise<DuplicateGroup[]> {
  return invoke('get_duplicate_groups')
}

export async function getDuplicateMembers(groupId: string): Promise<DuplicateMember[]> {
  return invoke('get_duplicate_members', { group_id: groupId })
}

export async function markDuplicateResolution(
  groupId: string,
  resolution: DuplicateGroup['resolution'],
  keepMediaIds: string[]
): Promise<void> {
  return invoke('mark_duplicate_resolution', { group_id: groupId, resolution, keep_media_ids: keepMediaIds })
}

// Settings API
export async function getSettings(): Promise<AppSettings[]> {
  return invoke('get_settings')
}

export async function updateSettings(settings: Array<[string, string]>): Promise<void> {
  return invoke('update_settings', { settings })
}

// Drive API
export async function getDrives(): Promise<Drive[]> {
  return invoke('get_drives')
}

export async function getDriveInfo(id: string): Promise<Drive | null> {
  return invoke('get_drive_info', { id })
}

// Thumbnail API
export async function getThumbnail(mediaId: string, size?: number): Promise<string> {
  return invoke('get_thumbnail', { media_id: mediaId, size })
}

// Video API
export async function getVideoInfo(mediaId: string): Promise<VideoInfo> {
  return invoke('get_video_info', { media_id: mediaId })
}

export async function generateVideoThumbnail(mediaId: string, timestamp?: number): Promise<string> {
  return invoke('generate_video_thumbnail', { media_id: mediaId, timestamp })
}

// Creative Studio API
export async function createVideoProject(
  name: string,
  aspectRatio: VideoProject['aspect_ratio']
): Promise<VideoProject> {
  return invoke('create_video_project', { name, aspect_ratio: aspectRatio })
}

export async function getVideoProjects(): Promise<VideoProject[]> {
  return invoke('get_video_projects')
}

export async function exportVideo(projectId: string, outputPath: string, quality: string): Promise<string> {
  return invoke('export_video', { project_id: projectId, output_path: outputPath, quality })
}

// Stats API
export async function getLibraryStats(): Promise<LibraryStats> {
  return invoke('get_library_stats')
}

// Import/Export API
export async function exportCatalog(path: string): Promise<void> {
  return invoke('export_catalog', { path })
}

export async function importCatalog(path: string): Promise<void> {
  return invoke('import_catalog', { path })
}

// Window API
export async function openCreativeStudio(): Promise<void> {
  return invoke('open_creative_studio')
}

export async function openVideoEditor(projectId?: string): Promise<void> {
  return invoke('open_video_editor', { project_id: projectId })
}

export async function openTeleprompter(): Promise<void> {
  return invoke('open_teleprompter')
}

export async function minimizeToTray(): Promise<void> {
  return invoke('minimize_to_tray')
}

export async function showWindow(): Promise<void> {
  return invoke('show_window')
}

// Dialog helpers
export async function selectFolder(title: string): Promise<string | null> {
  return open({ directory: true, title })
}

export async function selectFile(title: string, filters?: Array<{ name: string; extensions: string[] }>): Promise<string | null> {
  return open({ title, filters })
}

export async function selectMultipleFiles(title: string, filters?: Array<{ name: string; extensions: string[] }>): Promise<string[]> {
  return open({ title, multiple: true, filters }) as Promise<string[]>
}

export async function saveFile(title: string, defaultPath?: string, filters?: Array<{ name: string; extensions: string[] }>): Promise<string | null> {
  return save({ title, defaultPath, filters })
}

export async function showMessage(title: string, message: string, kind?: 'info' | 'warning' | 'error'): Promise<void> {
  await showDialogMessage(message, { title, kind })
}

export async function askQuestion(title: string, message: string): Promise<boolean> {
  return ask(message, { title })
}

export async function confirmAction(title: string, message: string): Promise<boolean> {
  return confirm(message, { title })
}

// Event listeners
export async function onScanProgress(callback: (progress: ScanProgress) => void): Promise<() => void> {
  const unlisten = await listen('scan-progress', (event) => {
    callback(event.payload as ScanProgress)
  })
  return unlisten
}

export async function onScanCompleted(callback: () => void): Promise<() => void> {
  const unlisten = await listen('scan-completed', () => {
    callback()
  })
  return unlisten
}

export async function onScanError(callback: (error: string) => void): Promise<() => void> {
  const unlisten = await listen('scan-error', (event) => {
    callback(event.payload as string)
  })
  return unlisten
}

// File system helpers
export async function readDirectory(path: string): Promise<Array<{ name: string; isDirectory: boolean }>> {
  return readDir(path)
}

export async function readFileText(path: string): Promise<string> {
  return readTextFile(path)
}

export async function writeFileText(path: string, contents: string): Promise<void> {
  return writeTextFile(path, contents)
}

export async function openExternalUrl(url: string): Promise<void> {
  return openUrl(url)
}

export async function getAppDataDir(): Promise<string> {
  return appDataDir()
}

export async function joinPaths(...paths: string[]): Promise<string> {
  return join(...paths)
}

// Window helpers
export async function getCurrentWindowInstance() {
  return getCurrentWindow()
}

export async function createWindow(
  label: string,
  url: string,
  options?: {
    title?: string
    width?: number
    height?: number
    minWidth?: number
    minHeight?: number
  }
): Promise<WebviewWindow> {
  return new WebviewWindow(label, {
    url,
    title: options?.title || 'PhotoVerse AI',
    width: options?.width || 800,
    height: options?.height || 600,
    minWidth: options?.minWidth,
    minHeight: options?.minHeight,
    center: true,
    resizable: true,
  })
}
