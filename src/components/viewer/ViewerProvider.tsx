import { createContext, useContext, ReactNode } from 'react'
import { useUIStore } from '@/stores/useUIStore'

interface ViewerContextType {
  isOpen: boolean
  mediaId: string | null
  index: number
  items: string[]
  open: (mediaId: string, items: string[], index: number) => void
  close: () => void
  setIndex: (index: number) => void
  navigate: (direction: 'next' | 'prev') => void
}

const ViewerContext = createContext<ViewerContextType | null>(null)

export function useViewer() {
  const context = useContext(ViewerContext)
  if (!context) {
    throw new Error('useViewer must be used within a ViewerProvider')
  }
  return context
}

interface ViewerProviderProps {
  children: ReactNode
}

export function ViewerProvider({ children }: ViewerProviderProps) {
  const { viewerOpen, viewerMediaId, viewerIndex, viewerItems, openViewer, closeViewer, setViewerIndex, navigateViewer } = useUIStore()

  return (
    <ViewerContext.Provider
      value={{
        isOpen: viewerOpen,
        mediaId: viewerMediaId,
        index: viewerIndex,
        items: viewerItems,
        open: openViewer,
        close: closeViewer,
        setIndex: setViewerIndex,
        navigate: navigateViewer,
      }}
    >
      {children}
    </ViewerContext.Provider>
  )
}
