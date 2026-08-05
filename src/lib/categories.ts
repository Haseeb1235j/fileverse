// FileVerse — category definitions

export interface CategoryDef {
  id: string
  name: string
  icon: string // lucide icon name
  description: string
}

export const CATEGORIES: CategoryDef[] = [
  { id: 'ebooks_pdfs', name: 'eBooks & PDFs', icon: 'FileText', description: 'Guides, ebooks, and PDF documents' },
  { id: 'design_assets', name: 'Design Assets', icon: 'Palette', description: 'UI kits, icons, illustrations, fonts' },
  { id: 'code_templates', name: 'Code Templates', icon: 'Code', description: 'Reusable code snippets and templates' },
  { id: 'saas_templates', name: 'SaaS Templates', icon: 'LayoutTemplate', description: 'SaaS starter kits and boilerplates' },
  { id: 'website_templates', name: 'Website Templates', icon: 'Globe', description: 'Web templates and themes' },
  { id: 'mobile_app_templates', name: 'Mobile App Templates', icon: 'Smartphone', description: 'iOS, Android, and cross-platform kits' },
  { id: 'games', name: 'Games', icon: 'Gamepad2', description: 'Indie games and game assets' },
  { id: 'audio_packs', name: 'Audio Packs', icon: 'Music', description: 'Music, SFX, and audio loops' },
  { id: 'video_assets', name: 'Video Assets', icon: 'Video', description: 'Motion graphics, LUTs, stock footage' },
  { id: 'business_documents', name: 'Business Documents', icon: 'Briefcase', description: 'Contracts, plans, and templates' },
  { id: 'resume_templates', name: 'Resume Templates', icon: 'FileUser', description: 'Resumes, CVs, and cover letters' },
  { id: 'study_notes', name: 'Study Notes', icon: 'GraduationCap', description: 'Notes, summaries, and study bundles' },
  { id: 'ai_prompts', name: 'AI Prompts', icon: 'Sparkles', description: 'Prompt packs for LLMs and AI tools' },
  { id: 'notion_templates', name: 'Notion Templates', icon: 'NotebookPen', description: 'Notion dashboards and templates' },
  { id: 'marketing_kits', name: 'Marketing Kits', icon: 'Megaphone', description: 'Launch kits, copy, and funnels' },
  { id: 'digital_art', name: 'Digital Art', icon: 'Brush', description: 'Wallpapers, prints, and digital art' },
  { id: 'courses_guides', name: 'Courses & Guides', icon: 'PlayCircle', description: 'Self-paced courses and tutorials' },
  { id: 'trading_tools', name: 'Trading Tools', icon: 'LineChart', description: 'Journals, indicators, and planners' },
  { id: 'other', name: 'Other', icon: 'Package', description: 'Everything else digital' },
]

export const CATEGORY_MAP = new Map(CATEGORIES.map((c) => [c.id, c]))

export function getCategoryName(id?: string): string {
  if (!id) return 'Other'
  return CATEGORY_MAP.get(id)?.name || id
}
