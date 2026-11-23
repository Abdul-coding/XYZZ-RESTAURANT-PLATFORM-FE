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

export function formatDuration(minutes: number) {
  if (minutes < 60) return `${minutes}m`
  const hours = Math.floor(minutes / 60)
  return `${hours}h ${minutes % 60}m`
}
