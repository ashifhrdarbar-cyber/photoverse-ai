import { createContext, useContext, ReactNode } from 'react'
import { useUIStore } from '@/stores/useUIStore'

interface SidebarContextType {
  isOpen: boolean
  width: number
  activeSection: string
  toggle: () => void
  setOpen: (open: boolean) => void
  setWidth: (width: number) => void
  setActiveSection: (section: string) => void
}

const SidebarContext = createContext<SidebarContextType | null>(null)

export function useSidebar() {
  const context = useContext(SidebarContext)
  if (!context) {
    throw new Error('useSidebar must be used within a SidebarProvider')
  }
  return context
}

interface SidebarProviderProps {
  children: ReactNode
}

export function SidebarProvider({ children }: SidebarProviderProps) {
  const { sidebarOpen, sidebarWidth, activeSidebarSection, toggleSidebar, setSidebarOpen, setSidebarWidth, setActiveSidebarSection } = useUIStore()

  return (
    <SidebarContext.Provider
      value={{
        isOpen: sidebarOpen,
        width: sidebarWidth,
        activeSection: activeSidebarSection,
        toggle: toggleSidebar,
        setOpen: setSidebarOpen,
        setWidth: setSidebarWidth,
        setActiveSection: setActiveSidebarSection,
      }}
    >
      {children}
    </SidebarContext.Provider>
  )
}
