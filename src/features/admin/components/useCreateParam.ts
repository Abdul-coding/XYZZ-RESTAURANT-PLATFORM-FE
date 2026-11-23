import { useSearchParams } from 'react-router-dom'

/** Open state for a create sheet, kept in `?create=1` so command-palette links can open it. */
export function useCreateParam() {
  const [params, setParams] = useSearchParams()
  const open = params.get('create') === '1'
  const setOpen = (next: boolean) =>
    setParams((current) => {
      const updated = new URLSearchParams(current)
      if (next) updated.set('create', '1')
      else updated.delete('create')
      return updated
    }, { replace: true })
  return [open, setOpen] as const
}
