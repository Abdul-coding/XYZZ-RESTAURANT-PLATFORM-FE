import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatMoney } from '@/api/money'

export type HourPoint = { hour: number; current: number; previous: number }

function hourLabel(hour: number) {
  const suffix = hour < 12 ? 'a' : 'p'
  const h = hour % 12 === 0 ? 12 : hour % 12
  return `${h}${suffix}`
}

export default function RevenueByHourChart({ data }: { data: HourPoint[] }) {
  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -8 }}>
        <CartesianGrid vertical={false} stroke="var(--color-border)" />
        <XAxis
          dataKey="hour"
          tickFormatter={hourLabel}
          tickLine={false}
          axisLine={false}
          fontSize={11}
          stroke="var(--color-muted-foreground)"
          interval={1}
        />
        <YAxis
          tickFormatter={(value) => (value >= 1000 ? `${Math.round(value / 100) / 10}k` : String(value))}
          tickLine={false}
          axisLine={false}
          fontSize={11}
          stroke="var(--color-muted-foreground)"
          width={40}
        />
        <Tooltip
          cursor={{ fill: 'var(--color-muted)' }}
          contentStyle={{ background: 'var(--color-popover)', border: '1px solid var(--color-border)', borderRadius: 8, fontSize: 12 }}
          labelFormatter={(hour) => `${hourLabel(Number(hour))} – ${hourLabel((Number(hour) + 1) % 24)}`}
          formatter={(value, name) => [formatMoney(Number(value ?? 0)), name === 'previous' ? 'Last week' : 'This period']}
        />
        <Legend
          verticalAlign="top"
          align="right"
          iconType="circle"
          iconSize={8}
          formatter={(value) => (value === 'previous' ? 'Last week' : 'This period')}
          wrapperStyle={{ fontSize: 12, color: 'var(--color-muted-foreground)' }}
        />
        <Bar dataKey="previous" fill="var(--color-muted-foreground)" fillOpacity={0.28} radius={[3, 3, 0, 0]} maxBarSize={14} />
        <Bar dataKey="current" fill="var(--color-info)" radius={[3, 3, 0, 0]} maxBarSize={14} />
      </BarChart>
    </ResponsiveContainer>
  )
}
