import { createContext, useContext, useState, ReactNode } from 'react'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useUIStore } from '@/stores/useUIStore'
import { useEffect } from 'react'

interface ModalContextType {
  modals: Record<string, { open: boolean; data?: unknown }>
  openModal: (id: string, data?: unknown) => void
  closeModal: (id: string) => void
}

const ModalContext = createContext<ModalContextType | null>(null)

export function useModal() {
  const context = useContext(ModalContext)
  if (!context) {
    throw new Error('useModal must be used within a ModalProvider')
  }
  return context
}

interface ModalProviderProps {
  children: ReactNode
}

export function ModalProvider({ children }: ModalProviderProps) {
  const { modals, openModal, closeModal, closeAllModals } = useUIStore()

  const openModals = Object.entries(modals).filter(([, v]) => v.open)

  return (
    <ModalContext.Provider value={{ modals, openModal, closeModal }}>
      {children}
      {openModals.map(([id, { data }]) => (
        <Modal key={id} id={id} data={data} onClose={() => closeModal(id)} />
      ))}
    </ModalContext.Provider>
  )
}

interface ModalProps {
  id: string
  data?: unknown
  onClose: () => void
}

function Modal({ id, data, onClose }: ModalProps) {
  const [isOpen, setIsOpen] = useState(true)

  useEffect(() => {
    setIsOpen(true)
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handleKeyDown)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = ''
    }
  }, [onClose])

  if (!isOpen) return null

  return (
    <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby={`${id}-title`}>
      <div className="modal-content animate-scale-in" onClick={(e) => e.stopPropagation()}>
        {/* Modal content would be rendered here based on id */}
        <div className="modal-header">
          <h2 id={`${id}-title`} className="text-lg font-semibold">{id}</h2>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-surface-100 dark:hover:bg-surface-800 transition-colors" aria-label="Close">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="modal-body">
          <p className="text-surface-600 dark:text-surface-400">Modal content for: {id}</p>
          <pre className="mt-4 p-4 bg-surface-100 dark:bg-surface-800 rounded text-xs overflow-auto">{JSON.stringify(data, null, 2)}</pre>
        </div>
      </div>
    </div>
  )
}
