import { differenceInMinutes, format, formatDistanceToNowStrict } from 'date-fns'

export function formatDateTime(value: string | Date | null | undefined) {
  if (!value) return '—'
  return format(new Date(value), "d MMM yyyy, h:mm aaa")
}

export function formatTime(value: string | Date | null | undefined) {
  if (!value) return '—'
  return format(new Date(value), 'h:mm aaa')
}

export function formatRelative(value: string | Date | null | undefined) {
  if (!value) return '—'
  return `${formatDistanceToNowStrict(new Date(value))} ago`
}

export function minutesSince(value: string | Date, now = new Date()) {
  return differenceInMinutes(now, new Date(value))
}

/** Seconds as "45s", "12m 5s", or "1h 20m". Null shows a dash. */
export function formatSeconds(value: number | null | undefined) {
  if (value === null || value === undefined) return '—'
  if (value < 60) return `${Math.round(value)}s`
  const minutes = Math.floor(value / 60)
  if (minutes < 60) {
    const rest = Math.round(value % 60)
    return rest ? `${minutes}m ${rest}s` : `${minutes}m`
  }
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`
}

export function formatDuration(minutes: number) {
  if (minutes < 60) return `${minutes}m`
  const hours = Math.floor(minutes / 60)
  return `${hours}h ${minutes % 60}m`
}
