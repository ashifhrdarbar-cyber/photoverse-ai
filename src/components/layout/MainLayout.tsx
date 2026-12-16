import { Outlet, NavLink, useLocation } from 'react-router-dom'
import { useSidebar } from './SidebarProvider'
import { useMediaStore } from '@/stores/useMediaStore'
import { useUIStore } from '@/stores/useUIStore'
import { Search, Menu, ChevronLeft, ChevronRight, Grid, List, Layout, Sun, Moon, Monitor, Command, Filter, Plus, Square, Image, Video, Heart, Users, MapPin, Calendar, FolderKanban, Copy, HardDrive, Zap, Settings, MoreHorizontal, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useState, useEffect, useRef } from 'react'
import { Sidebar } from './Sidebar'
import { Header } from './Header'
import { MediaGrid } from '@/components/media/MediaGrid'
import { Viewer } from '@/components/viewer/Viewer'

export function MainLayout() {
  const { isOpen, width, activeSection, toggle, setActiveSection } = useSidebar()
  const location = useLocation()
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false)

  useEffect(() => {
    const path = location.pathname.replace('/', '')
    if (path) setActiveSection(path)
  }, [location.pathname, setActiveSection])

  return (
    <div className="flex h-screen w-full bg-surface-50 dark:bg-surface-950 overflow-hidden">
      {/* Mobile sidebar overlay */}
      {isMobileSidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setIsMobileSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          'fixed lg:relative z-50 flex flex-col transition-all duration-300 ease-in-out bg-white dark:bg-surface-900 border-r border-surface-200 dark:border-surface-800',
          isOpen ? 'w-[280px]' : 'w-[72px]',
          !isOpen && 'lg:w-[72px]',
          isMobileSidebarOpen && 'lg:w-[280px]'
        )}
        style={{ width: isOpen ? width : 72 }}
        aria-label="Main navigation"
      >
        <Sidebar isOpen={isOpen} activeSection={activeSection} onSectionChange={setActiveSection} />
      </aside>

      {/* Main content */}
      <div className={cn('flex-1 flex flex-col overflow-hidden transition-all duration-300', isOpen ? 'lg:ml-[280px]' : 'lg:ml-[72px]')}>
        <Header onMenuClick={() => setIsMobileSidebarOpen(true)} />

        <main className="flex-1 overflow-auto p-4 lg:p-6" role="main">
          <Outlet />
        </main>
      </div>

      {/* Global Viewer */}
      <Viewer />
    </div>
  )
}
