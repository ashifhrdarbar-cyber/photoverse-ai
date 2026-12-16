import { NavLink, useLocation } from 'react-router-dom'
import { Image, Video, Heart, Users, MapPin, Calendar, FolderKanban, Copy, HardDrive, Zap, Settings, ChevronRight, Search, Filter, Plus, MoreHorizontal, Layout, Grid, List, Sun, Moon, Monitor } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useUIStore } from '@/stores/useUIStore'

interface SidebarProps {
  isOpen: boolean
  activeSection: string
  onSectionChange: (section: string) => void
}

const sections = [
  { id: 'library', label: 'All Photos', icon: Image, href: '/library' },
  { id: 'videos', label: 'Videos', icon: Video, href: '/videos' },
  { id: 'favorites', label: 'Favorites', icon: Heart, href: '/favorites' },
  { id: 'people', label: 'People', icon: Users, href: '/people' },
  { id: 'places', label: 'Places', icon: MapPin, href: '/places' },
  { id: 'events', label: 'Events', icon: Calendar, href: '/events' },
]

const smartSections = [
  { id: 'albums', label: 'Albums', icon: FolderKanban, href: '/albums' },
  { id: 'duplicates', label: 'Duplicates', icon: Copy, href: '/duplicates' },
  { id: 'offline', label: 'Offline Media', icon: HardDrive, href: '/offline' },
]

const creativeSections = [
  { id: 'creative-studio', label: 'Creative Studio', icon: Zap, href: '/creative-studio' },
]

const settingsSections = [
  { id: 'settings', label: 'Settings', icon: Settings, href: '/settings' },
]

export function Sidebar({ isOpen, activeSection, onSectionChange }: SidebarProps) {
  const location = useLocation()
  const { theme, setTheme } = useUIStore()

  const isActive = (href: string) => location.pathname === href

  const renderSection = (section: typeof sections[0], showLabel: boolean) => (
    <NavLink
      key={section.id}
      to={section.href}
      onClick={() => onSectionChange(section.id)}
      className={({ isActive }) => cn(
        'sidebar-item',
        isActive && 'sidebar-item-active'
      )}
      title={section.label}
    >
      <section.icon className="w-5 h-5 flex-shrink-0" aria-hidden="true" />
      {showLabel && <span className="truncate">{section.label}</span>}
    </NavLink>
  )

  return (
    <div className="flex flex-col h-full">
      {/* Logo */}
      <div className="flex items-center justify-between h-16 px-3 border-b border-surface-200 dark:border-surface-800">
        <NavLink to="/library" className="flex items-center gap-2" onClick={() => onSectionChange('library')}>
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary-500 to-primary-700 flex items-center justify-center">
            <Image className="w-5 h-5 text-white" aria-hidden="true" />
          </div>
          {isOpen && (
            <span className="font-bold text-lg text-surface-900 dark:text-surface-100">PhotoVerse AI</span>
          )}
        </NavLink>
        {isOpen && (
          <button
            className="p-1 rounded-lg hover:bg-surface-100 dark:hover:bg-surface-800 transition-colors"
            aria-label="Collapse sidebar"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Search */}
      {isOpen && (
        <div className="p-3 border-b border-surface-200 dark:border-surface-800">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-surface-400" aria-hidden="true" />
            <input
              type="search"
              placeholder="Search photos, videos..."
              className="input pl-10"
              aria-label="Search"
            />
          </div>
        </div>
      )}

      {/* Navigation Sections */}
      <nav className="flex-1 overflow-y-auto p-3 space-y-4" aria-label="Main navigation">
        {/* Library */}
        <div>
          {isOpen && (
            <h3 className="px-2 text-xs font-semibold text-surface-500 dark:text-surface-400 uppercase tracking-wider mb-2">
              LIBRARY
            </h3>
          )}
          {sections.map((section) => renderSection(section, isOpen))}
        </div>

        {/* Smart Organization */}
        <div>
          {isOpen && (
            <h3 className="px-2 text-xs font-semibold text-surface-500 dark:text-surface-400 uppercase tracking-wider mb-2">
              SMART ORGANIZATION
            </h3>
          )}
          {smartSections.map((section) => renderSection(section, isOpen))}
        </div>

        {/* Creative Studio */}
        <div>
          {isOpen && (
            <h3 className="px-2 text-xs font-semibold text-surface-500 dark:text-surface-400 uppercase tracking-wider mb-2">
              CREATIVE STUDIO
            </h3>
          )}
          {creativeSections.map((section) => renderSection(section, isOpen))}
        </div>

        {/* Settings */}
        <div>
          {isOpen && (
            <h3 className="px-2 text-xs font-semibold text-surface-500 dark:text-surface-400 uppercase tracking-wider mb-2">
              SETTINGS
            </h3>
          )}
          {settingsSections.map((section) => renderSection(section, isOpen))}
        </div>
      </nav>

      {/* Bottom: Theme toggle and user */}
      <div className="p-3 border-t border-surface-200 dark:border-surface-800">
        {isOpen && (
          <div className="flex items-center justify-between">
            <button
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              className="p-2 rounded-lg hover:bg-surface-100 dark:hover:bg-surface-800 transition-colors"
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
            >
              {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </button>
            <button className="p-2 rounded-lg hover:bg-surface-100 dark:hover:bg-surface-800 transition-colors" aria-label="More options">
              <MoreHorizontal className="w-5 h-5" />
            </button>
          </div>
        )}
        {!isOpen && (
          <div className="flex justify-center">
            <button
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              className="p-2 rounded-lg hover:bg-surface-100 dark:hover:bg-surface-800 transition-colors"
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
