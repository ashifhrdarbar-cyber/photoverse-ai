import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i]
}

export function formatDuration(seconds: number): string {
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const secs = Math.floor(seconds % 60)

  if (hours > 0) {
    return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
  }
  return `${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
}

export function formatDate(date: Date | string): string {
  const d = new Date(date)
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

export function formatDateTime(date: Date | string): string {
  const d = new Date(date)
  return d.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function formatRelativeTime(date: Date | string): string {
  const d = new Date(date)
  const now = new Date()
  const diffMs = now.getTime() - d.getTime()
  const diffSecs = Math.floor(diffMs / 1000)
  const diffMins = Math.floor(diffSecs / 60)
  const diffHours = Math.floor(diffMins / 60)
  const diffDays = Math.floor(diffHours / 24)
  const diffWeeks = Math.floor(diffDays / 7)
  const diffMonths = Math.floor(diffDays / 30)
  const diffYears = Math.floor(diffDays / 365)

  if (diffSecs < 60) return 'just now'
  if (diffMins < 60) return `${diffMins}m ago`
  if (diffHours < 24) return `${diffHours}h ago`
  if (diffDays < 7) return `${diffDays}d ago`
  if (diffWeeks < 4) return `${diffWeeks}w ago`
  if (diffMonths < 12) return `${diffMonths}mo ago`
  return `${diffYears}y ago`
}

export function getFileExtension(filename: string): string {
  return filename.slice(((filename.lastIndexOf('.') - 1) >>> 0) + 2).toLowerCase()
}

export function isImageFile(filename: string): boolean {
  const ext = getFileExtension(filename)
  return [
    'jpg', 'jpeg', 'png', 'heic', 'heif', 'tiff', 'tif',
    'webp', 'bmp', 'gif', 'avif', 'jxl', 'raw', 'cr2',
    'cr3', 'nef', 'nrw', 'arw', 'rw2', 'orf', 'raf',
    'dng', 'pef', 'srw', 'x3f', '3fr', 'fff', 'dcr',
    'kdc', 'mdc', 'mef', 'mos', 'mrw', 'rwl', 'rwz',
    'sr2', 'bay', 'cap', 'cxi', 'drf', 'eip', 'erf',
    'gpr', 'iiq', 'k25'
  ].includes(ext)
}

export function isVideoFile(filename: string): boolean {
  const ext = getFileExtension(filename)
  return [
    'mp4', 'mov', 'avi', 'mkv', 'm4v', 'webm', 'flv',
    'wmv', 'mts', 'm2ts', 'ts', 'vob', 'ogv', '3gp',
    '3g2', 'mxf', 'r3d', 'braw', 'cine', 'rm', 'rmvb',
    'divx', 'asf', 'amv', 'mjpeg', 'f4v', 'f4p', 'f4a',
    'f4b', 'mod', 'tod', 'dv', 'dvr-ms', 'wtv'
  ].includes(ext)
}

export function isRawFile(filename: string): boolean {
  const ext = getFileExtension(filename)
  return [
    'raw', 'cr2', 'cr3', 'nef', 'nrw', 'arw', 'rw2',
    'orf', 'raf', 'dng', 'pef', 'srw', 'x3f', '3fr',
    'fff', 'dcr', 'kdc', 'mdc', 'mef', 'mos', 'mrw',
    'rwl', 'rwz', 'sr2', 'bay', 'cap', 'cxi', 'drf',
    'eip', 'erf', 'gpr', 'iiq', 'k25'
  ].includes(ext)
}

export function getMediaType(filename: string): 'image' | 'video' | 'unknown' {
  if (isImageFile(filename)) return 'image'
  if (isVideoFile(filename)) return 'video'
  return 'unknown'
}

export function generateId(): string {
  return crypto.randomUUID()
}

export function debounce<T extends (...args: unknown[]) => unknown>(
  fn: T,
  delay: number
): (...args: Parameters<T>) => void {
  let timeoutId: ReturnType<typeof setTimeout>
  return (...args: Parameters<T>) => {
    clearTimeout(timeoutId)
    timeoutId = setTimeout(() => fn(...args), delay)
  }
}

export function throttle<T extends (...args: unknown[]) => unknown>(
  fn: T,
  limit: number
): (...args: Parameters<T>) => void {
  let inThrottle = false
  return (...args: Parameters<T>) => {
    if (!inThrottle) {
      fn(...args)
      inThrottle = true
      setTimeout(() => (inThrottle = false), limit)
    }
  }
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max)
}

export function lerp(start: number, end: number, factor: number): number {
  return start + (end - start) * factor
}

export function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}

export function parseJsonSafe<T>(json: string, fallback: T): T {
  try {
    return JSON.parse(json)
  } catch {
    return fallback
  }
}

export function groupBy<T>(array: T[], key: keyof T | ((item: T) => string)): Record<string, T[]> {
  return array.reduce((groups, item) => {
    const groupKey = typeof key === 'function' ? key(item) : String(item[key])
    if (!groups[groupKey]) {
      groups[groupKey] = []
    }
    groups[groupKey].push(item)
    return groups
  }, {} as Record<string, T[]>)
}

export function sortBy<T>(array: T[], key: keyof T | ((item: T) => unknown), order: 'asc' | 'desc' = 'asc'): T[] {
  return [...array].sort((a, b) => {
    const aVal = typeof key === 'function' ? key(a) : a[key]
    const bVal = typeof key === 'function' ? key(b) : b[key]
    const comparison = typeof aVal === 'number' && typeof bVal === 'number'
      ? aVal - bVal
      : String(aVal ?? '').localeCompare(String(bVal ?? ''), undefined, { numeric: true })
    return order === 'asc' ? comparison : -comparison
  })
}

export function uniqueBy<T>(array: T[], key: keyof T | ((item: T) => unknown)): T[] {
  const seen = new Set()
  return array.filter(item => {
    const val = typeof key === 'function' ? key(item) : item[key]
    const keyStr = String(val)
    if (seen.has(keyStr)) return false
    seen.add(keyStr)
    return true
  })
}
