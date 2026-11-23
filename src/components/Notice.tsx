export function messageOf(error: unknown) {
  return error instanceof Error ? error.message : 'Something went wrong'
}

export function Notice({ error, status }: { error?: string; status?: string }) {
  if (!error && !status) return null
  return <p className={error ? 'error' : 'ok'}>{error || status}</p>
}
