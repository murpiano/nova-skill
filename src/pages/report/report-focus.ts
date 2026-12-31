import { createContext, useContext } from 'react'

export type ActiveSection = { id: string; pinned: boolean } | null

export type FocusState = {
  active: ActiveSection
  expanded: boolean
  controlsVisible: boolean
  setControlsVisible: (visible: boolean) => void
  conceal: () => void
  heroRevealed: boolean
  setHeroRevealed: (revealed: boolean) => void
  toggleExpanded: () => void
  preview: (id: string) => void
  leave: (id: string, preserveKeyboardFocus: boolean) => void
  pin: (id: string) => void
  close: (id: string) => void
}

export const FocusContext = createContext<FocusState | null>(null)

export function useReportFocus() {
  const focus = useContext(FocusContext)
  if (!focus) throw new Error('Report sections require FocusReport')
  return focus
}
