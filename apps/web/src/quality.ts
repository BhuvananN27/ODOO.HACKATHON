import { create } from 'zustand'

export type QualityTier = 'cinematic' | 'high' | 'balanced' | 'lite'

export const QUALITY_TIERS: {
  id: QualityTier
  label: string
  dpr: [number, number]
  shadowSize: number
  shadowRadius: number
  composer: boolean
  bloom: boolean
  motes: boolean
  envSize: number
}[] = [
  { id: 'cinematic', label: 'Cinematic', dpr: [1, 2], shadowSize: 2048, shadowRadius: 3.0, composer: true, bloom: true, motes: true, envSize: 256 },
  { id: 'high', label: 'High', dpr: [1, 1.5], shadowSize: 2048, shadowRadius: 2.5, composer: true, bloom: true, motes: true, envSize: 256 },
  { id: 'balanced', label: 'Balanced', dpr: [1, 1.25], shadowSize: 1024, shadowRadius: 2.0, composer: false, bloom: false, motes: false, envSize: 128 },
  { id: 'lite', label: 'Lite', dpr: [1, 1], shadowSize: 1024, shadowRadius: 1.5, composer: false, bloom: false, motes: false, envSize: 128 },
]

function loadTier(): QualityTier {
  try {
    const saved = localStorage.getItem('firstgear.quality') as QualityTier | null
    if (saved && QUALITY_TIERS.some((t) => t.id === saved)) return saved
  } catch {
    // ignore storage errors
  }
  return 'high'
}

export const useQuality = create<{ tier: QualityTier; setTier: (tier: QualityTier) => void }>((set) => ({
  tier: loadTier(),
  setTier: (tier) => {
    try {
      localStorage.setItem('firstgear.quality', tier)
    } catch {
      // ignore storage errors
    }
    set({ tier })
  },
}))

export function getQualityConfig(tier: QualityTier) {
  return QUALITY_TIERS.find((t) => t.id === tier) || QUALITY_TIERS[1]
}
