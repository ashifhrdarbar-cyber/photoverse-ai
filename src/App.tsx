import { Routes, Route, Navigate } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClient } from '@/lib/queryClient'
import { Toaster } from '@/components/ui/Toaster'
import { ModalProvider } from '@/components/ui/Modal'
import { SidebarProvider } from '@/components/layout/SidebarProvider'
import { ViewerProvider } from '@/components/viewer/ViewerProvider'
import { MainLayout } from '@/components/layout/MainLayout'
import { Library } from '@/pages/Library'
import { Videos } from '@/pages/Videos'
import { Favorites } from '@/pages/Favorites'
import { People } from '@/pages/People'
import { Places } from '@/pages/Places'
import { Events } from '@/pages/Events'
import { Albums } from '@/pages/Albums'
import { Duplicates } from '@/pages/Duplicates'
import { OfflineMedia } from '@/pages/OfflineMedia'
import { CreativeStudio } from '@/pages/CreativeStudio'
import { VideoEditor } from '@/pages/VideoEditor'
import { Teleprompter } from '@/pages/Teleprompter'
import { Settings } from '@/pages/Settings'
import { useUIStore } from '@/stores/useUIStore'
import { useEffect } from 'react'

function AppRoutes() {
  const { theme } = useUIStore()

  useEffect(() => {
    const root = document.documentElement
    if (theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
      root.classList.add('dark')
    } else {
      root.classList.remove('dark')
    }
  }, [theme])

  return (
    <Routes>
      <Route path="/" element={<Navigate to="/library" replace />} />
      <Route element={<MainLayout />}>
        <Route path="/library" element={<Library />} />
        <Route path="/videos" element={<Videos />} />
        <Route path="/favorites" element={<Favorites />} />
        <Route path="/people" element={<People />} />
        <Route path="/places" element={<Places />} />
        <Route path="/events" element={<Events />} />
        <Route path="/albums" element={<Albums />} />
        <Route path="/duplicates" element={<Duplicates />} />
        <Route path="/offline" element={<OfflineMedia />} />
        <Route path="/creative-studio" element={<CreativeStudio />} />
        <Route path="/video-editor/:projectId?" element={<VideoEditor />} />
        <Route path="/teleprompter" element={<Teleprompter />} />
        <Route path="/settings" element={<Settings />} />
      </Route>
      <Route path="*" element={<Navigate to="/library" replace />} />
    </Routes>
  )
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <SidebarProvider>
        <ViewerProvider>
          <ModalProvider>
            <AppRoutes />
            <Toaster />
          </ModalProvider>
        </ViewerProvider>
      </SidebarProvider>
    </QueryClientProvider>
  )
}
