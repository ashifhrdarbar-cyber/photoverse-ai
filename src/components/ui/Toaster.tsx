import { useUIStore } from '@/stores/useUIStore'
import { X, CheckCircle, AlertCircle, AlertTriangle, Info } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useEffect } from 'react'

export function Toaster() {
  const { toasts, removeToast } = useUIStore()

  useEffect(() => {
    const timers = toasts
      .filter((t) => t.duration && t.duration > 0)
      .map((t) => setTimeout(() => removeToast(t.id), t.duration))

    return () => timers.forEach(clearTimeout)
  }, [toasts, removeToast])

  if (toasts.length === 0) return null

  const icons = {
    success: CheckCircle,
    error: AlertCircle,
    warning: AlertTriangle,
    info: Info,
  }

  const colors = {
    success: 'bg-green-500',
    error: 'bg-red-500',
    warning: 'bg-yellow-500',
    info: 'bg-blue-500',
  }

  return (
    <div className='fixed bottom-4 right-4 z-[100] flex flex-col gap-2 pointer-events-none'>
      {toasts.map((toast) => {
        const Icon = icons[toast.type]
        return (
          <div
            key={toast.id}
            className={cn(
              'pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-lg shadow-lg min-w-[280px] max-w-md animate-slide-in',
              'text-white',
              colors[toast.type]
            )}
          >
            <Icon className='w-5 h-5 flex-shrink-0' />
            <p className='text-sm font-medium flex-1'>{toast.message}</p>
            <button
              onClick={() => removeToast(toast.id)}
              className='text-white/80 hover:text-white transition-colors p-1'
              aria-label='Dismiss'
            >
              <X className='w-4 h-4' />
            </button>
          </div>
        )
      })}
    </div>
  )
}
