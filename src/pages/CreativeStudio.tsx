import { Zap, Loader2, Plus, Video, Image, Layout, Music, Mic, Sparkles, ArrowRight, ChevronRight } from 'lucide-react'
import { useMediaStore } from '@/stores/useMediaStore'
import { useUIStore } from '@/stores/useUIStore'
import { cn } from '@/lib/utils'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'

const tools = [
  {
    id: 'create-video',
    title: 'Create Video',
    description: 'Combine photos and videos into a story',
    icon: Video,
    color: 'from-blue-500 to-blue-600',
    route: '/video-editor',
  },
  {
    id: 'slideshow',
    title: 'Slideshow',
    description: 'Create beautiful photo slideshows with music',
    icon: Image,
    color: 'from-purple-500 to-purple-600',
    route: '/creative-studio/slideshow',
  },
  {
    id: 'story-creator',
    title: 'Story Creator',
    description: 'AI-powered narrative from your photos',
    icon: Sparkles,
    color: 'from-pink-500 to-pink-600',
    route: '/creative-studio/story',
  },
  {
    id: 'carousel',
    title: 'Carousel Creator',
    description: 'Multi-image posts for social media',
    icon: Layout,
    color: 'from-orange-500 to-orange-600',
    route: '/creative-studio/carousel',
  },
  {
    id: 'teleprompter',
    title: 'Teleprompter',
    description: 'Record videos while reading your script',
    icon: Mic,
    color: 'from-green-500 to-green-600',
    route: '/teleprompter',
  },
  {
    id: 'add-music',
    title: 'Add Background Music',
    description: 'Add licensed music to your creations',
    icon: Music,
    color: 'from-indigo-500 to-indigo-600',
    route: '/creative-studio/music',
  },
]

const templates = [
  { id: 'reels', name: 'Instagram Reels', aspect: '9:16', icon: '📱' },
  { id: 'shorts', name: 'YouTube Shorts', aspect: '9:16', icon: '▶️' },
  { id: 'tiktok', name: 'TikTok', aspect: '9:16', icon: '🎵' },
  { id: 'stories', name: 'Instagram Stories', aspect: '9:16', icon: '📖' },
  { id: 'landscape', name: 'Landscape Video', aspect: '16:9', icon: '🖥️' },
  { id: 'square', name: 'Square Post', aspect: '1:1', icon: '◼️' },
]

export function CreativeStudio() {
  const { selectedIds } = useMediaStore()
  const { addToast } = useUIStore()
  const navigate = useNavigate()
  const [activeTab, setActiveTab] = useState<'tools' | 'templates' | 'projects'>('tools')

  const handleCreateVideo = () => {
    if (selectedIds.size === 0) {
      addToast('Select some photos or videos first', 'warning')
      return
    }
    navigate('/video-editor')
  }

  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center">
            <Zap className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-surface-900 dark:text-surface-100">Creative Studio</h1>
            <p className="text-sm text-surface-500">Turn your memories into amazing content</p>
          </div>
        </div>
        <button onClick={handleCreateVideo} disabled={selectedIds.size === 0} className="btn-primary">
          <Plus className="w-4 h-4" />
          <span>Create Video ({selectedIds.size})</span>
        </button>
      </div>

      <div className="flex-1 overflow-auto">
        <div className="flex gap-2 mb-6 border-b border-surface-200 dark:border-surface-800">
          {(['tools', 'templates', 'projects'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={cn(
                'px-4 py-2 text-sm font-medium border-b-2 transition-colors',
                activeTab === tab
                  ? 'border-primary-500 text-primary-600 dark:text-primary-400'
                  : 'border-transparent text-surface-500 hover:text-surface-700 dark:hover:text-surface-300'
              )}
            >
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </button>
          ))}
        </div>

        {activeTab === 'tools' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {tools.map((tool) => (
              <ToolCard key={tool.id} tool={tool} />
            ))}
          </div>
        )}

        {activeTab === 'templates' && (
          <div>
            <h2 className="text-lg font-semibold mb-4">Social Media Templates</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {templates.map((template) => (
                <TemplateCard key={template.id} template={template} />
              ))}
            </div>
          </div>
        )}

        {activeTab === 'projects' && (
          <div className="text-center py-12">
            <Layout className="w-16 h-16 text-surface-300 dark:text-surface-700 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-surface-900 dark:text-surface-100 mb-2">Your Projects</h3>
            <p className="text-surface-500 dark:text-surface-400 mb-6">Your video projects will appear here</p>
            <button className="btn-primary">
              <Plus className="w-4 h-4" />
              <span>New Project</span>
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

function ToolCard({ tool }: { tool: typeof tools[0] }) {
  const Icon = tool.icon
  return (
    <button className="card-hover group p-6 flex flex-col h-full" onClick={() => {}}>
      <div className={cn('w-12 h-12 rounded-xl flex items-center justify-center mb-4', `bg-gradient-to-br ${tool.color}`)}>
        <Icon className="w-6 h-6 text-white" />
      </div>
      <h3 className="font-semibold text-surface-900 dark:text-surface-100 mb-1">{tool.title}</h3>
      <p className="text-sm text-surface-500 dark:text-surface-400 flex-1">{tool.description}</p>
      <div className="mt-4 flex items-center justify-between pt-4 border-t border-surface-200 dark:border-surface-800">
        <span className="text-sm font-medium text-primary-600 dark:text-primary-400">Open Tool</span>
        <ArrowRight className="w-5 h-5 text-primary-500 group-hover:translate-x-1 transition-transform" />
      </div>
    </button>
  )
}

function TemplateCard({ template }: { template: typeof templates[0] }) {
  return (
    <button className="card-hover group aspect-video relative overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-br from-surface-800 to-surface-900" />
      <div className="relative z-10 p-4 h-full flex flex-col justify-between">
        <div>
          <span className="badge badge-primary">{template.aspect}</span>
        </div>
        <div>
          <span className="text-4xl">{template.icon}</span>
          <h3 className="font-semibold text-white mt-2">{template.name}</h3>
        </div>
        <div className="opacity-0 group-hover:opacity-100 transition-opacity">
          <span className="text-sm font-medium text-primary-400 flex items-center gap-1">
            Use Template <ChevronRight className="w-4 h-4" />
          </span>
        </div>
      </div>
    </button>
  )
}
