import { useEffect, useState } from 'react'
import { DayPicker, type DateRange } from 'react-day-picker'
import { format, isSameDay } from 'date-fns'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/menu'
import { cn } from '@/lib/utils'
import 'react-day-picker/style.css'

function startOfDay(date: Date) {
  const next = new Date(date)
  next.setHours(0, 0, 0, 0)
  return next
}

function parseDay(value: string | null) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  return Number.isNaN(date.getTime()) ? undefined : startOfDay(date)
}

export function toDayKey(date: Date) {
  return format(date, 'yyyy-MM-dd')
}

export function formatDayRangeLabel(fromKey: string, toKey: string) {
  const from = parseDay(fromKey)
  const to = parseDay(toKey)
  if (!from || !to) return 'Custom'
  if (fromKey === toKey) return format(from, 'd MMM yyyy')
  if (from.getFullYear() === to.getFullYear()) {
    if (from.getMonth() === to.getMonth()) return `${format(from, 'd')}–${format(to, 'd MMM yyyy')}`
    return `${format(from, 'd MMM')} – ${format(to, 'd MMM yyyy')}`
  }
  return `${format(from, 'd MMM yyyy')} – ${format(to, 'd MMM yyyy')}`
}

export function normalizeRange(range: DateRange | undefined, today = startOfDay(new Date())) {
  if (!range?.from || !range.to) return undefined
  let from = startOfDay(range.from)
  let to = startOfDay(range.to)
  if (from > to) [from, to] = [to, from]
  if (from > today) from = today
  if (to > today) to = today
  return { from, to }
}

function formatField(date: Date | undefined) {
  return date ? format(date, 'MMM d, yyyy') : 'Select date'
}

type Picking = 'from' | 'to'

type DateRangeCalendarProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  fromKey?: string
  toKey?: string
  onApply: (fromKey: string, toKey: string) => void
  trigger: React.ReactNode
  align?: 'start' | 'center' | 'end'
}

export function DateRangeCalendar({
  open,
  onOpenChange,
  fromKey,
  toKey,
  onApply,
  trigger,
  align = 'start',
}: DateRangeCalendarProps) {
  const today = startOfDay(new Date())
  const [draft, setDraft] = useState<DateRange | undefined>(() => {
    const from = parseDay(fromKey ?? null)
    const to = parseDay(toKey ?? null)
    return from ? { from, to: to ?? from } : undefined
  })
  const [month, setMonth] = useState<Date>(() => parseDay(fromKey ?? null) ?? today)
  const [picking, setPicking] = useState<Picking>('from')

  useEffect(() => {
    if (!open) return
    const from = parseDay(fromKey ?? null)
    const to = parseDay(toKey ?? null)
    setDraft(from ? { from, to: to ?? from } : undefined)
    setMonth(from ?? startOfDay(new Date()))
    setPicking(from && to ? 'from' : from ? 'to' : 'from')
  }, [open, fromKey, toKey])

  const normalized = normalizeRange(draft, today)
  const startMonth = new Date(today.getFullYear() - 15, 0, 1)
  const endMonth = new Date(today.getFullYear(), today.getMonth(), 1)

  function selectDay(day: Date | undefined) {
    if (!day) return
    const next = startOfDay(day)
    if (picking === 'from' || !draft?.from) {
      setDraft({ from: next, to: undefined })
      setPicking('to')
      setMonth(next)
      return
    }
    const from = startOfDay(draft.from)
    if (next < from) {
      setDraft({ from: next, to: from })
    } else {
      setDraft({ from, to: next })
    }
    setPicking('from')
  }

  function onSelect(range: DateRange | undefined, triggerDate?: Date) {
    // Prefer the clicked day so From/To stepping stays predictable with month/year jumps.
    if (triggerDate) {
      selectDay(triggerDate)
      return
    }
    setDraft(range)
  }

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent align={align} className="w-auto p-3" sideOffset={8}>
        <div className="mb-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              setPicking('from')
              if (draft?.from) setMonth(draft.from)
            }}
            className={cn(
              'rounded-md border bg-card px-3 py-2 text-left transition-colors',
              picking === 'from' ? 'border-primary ring-2 ring-primary/20' : 'border-border',
            )}
          >
            <div className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Start date</div>
            <div className={cn('mt-0.5 text-sm font-semibold', draft?.from ? 'text-foreground' : 'text-muted-foreground')}>
              {formatField(draft?.from)}
            </div>
          </button>
          <button
            type="button"
            onClick={() => {
              setPicking('to')
              if (draft?.to) setMonth(draft.to)
              else if (draft?.from) setMonth(draft.from)
            }}
            className={cn(
              'rounded-md border bg-card px-3 py-2 text-left transition-colors',
              picking === 'to' ? 'border-primary ring-2 ring-primary/20' : 'border-border',
            )}
          >
            <div className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">End date</div>
            <div className={cn('mt-0.5 text-sm font-semibold', draft?.to ? 'text-foreground' : 'text-muted-foreground')}>
              {formatField(draft?.to)}
            </div>
          </button>
        </div>

        <DayPicker
          mode="range"
          required={false}
          selected={draft}
          onSelect={onSelect}
          month={month}
          onMonthChange={setMonth}
          disabled={{ after: today }}
          numberOfMonths={1}
          captionLayout="dropdown"
          navLayout="around"
          startMonth={startMonth}
          endMonth={endMonth}
          reverseYears
          modifiers={{
            range_start: draft?.from ? [draft.from] : [],
            range_end: draft?.to ? [draft.to] : [],
            range_middle: draft?.from && draft.to
              ? (day) => {
                  const from = startOfDay(draft.from!)
                  const to = startOfDay(draft.to!)
                  const start = from <= to ? from : to
                  const end = from <= to ? to : from
                  return day > start && day < end
                }
              : [],
          }}
          className={cn(
            'rdp-root xy-date-range',
            '[--rdp-accent-color:var(--primary)]',
            '[--rdp-accent-background-color:var(--primary-subtle)]',
            '[--rdp-range_start-date-background-color:var(--primary)]',
            '[--rdp-range_end-date-background-color:var(--primary)]',
            '[--rdp-range_middle-background-color:var(--primary-subtle)]',
            '[--rdp-selected-border:2px solid transparent]',
            '[&_.rdp-dropdowns]:gap-2 [&_.rdp-dropdown]:max-h-48 [&_.rdp-years_dropdown]:min-w-20 [&_.rdp-months_dropdown]:min-w-24',
            // Solid pill for selected start/end (and single-day start before end is chosen).
            '[&_.rdp-selected_.rdp-day_button]:bg-primary [&_.rdp-selected_.rdp-day_button]:text-primary-foreground [&_.rdp-selected_.rdp-day_button]:font-semibold',
            '[&_.rdp-range_start_.rdp-day_button]:bg-primary [&_.rdp-range_start_.rdp-day_button]:text-primary-foreground',
            '[&_.rdp-range_end_.rdp-day_button]:bg-primary [&_.rdp-range_end_.rdp-day_button]:text-primary-foreground',
            '[&_.rdp-range_middle]:rounded-none [&_.rdp-range_middle_.rdp-day_button]:bg-transparent [&_.rdp-range_middle_.rdp-day_button]:text-foreground [&_.rdp-range_middle_.rdp-day_button]:font-medium',
          )}
        />

        <div className="mt-3 flex items-center justify-between gap-2 border-t pt-3">
          <p className="max-w-52 text-xs text-muted-foreground">
            {normalized
              ? isSameDay(normalized.from, normalized.to)
                ? `One day: ${formatField(normalized.from)}`
                : `${formatField(normalized.from)} → ${formatField(normalized.to)}`
              : draft?.from
                ? 'End date still needed'
                : 'No dates selected yet'}
          </p>
          <div className="flex gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={!normalized}
              onClick={() => {
                if (!normalized) return
                onApply(toDayKey(normalized.from), toDayKey(normalized.to))
                onOpenChange(false)
              }}
            >
              Apply
            </Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  )
}
