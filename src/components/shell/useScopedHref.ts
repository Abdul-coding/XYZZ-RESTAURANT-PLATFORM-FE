import { useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'

/** Carries the selected `?branch` across in-app links. */
export function useScopedHref() {
  const [params] = useSearchParams()
  const branch = params.get('branch')
  return useCallback(
    (to: string) => {
      if (!branch || to.includes('branch=')) return to
      return `${to}${to.includes('?') ? '&' : '?'}branch=${encodeURIComponent(branch)}`
    },
    [branch],
  )
}
