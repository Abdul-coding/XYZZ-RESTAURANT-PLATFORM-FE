import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

export type ChartPoint = { label: string; value: number | null }

const axis = { tickLine: false, axisLine: false, fontSize: 11, stroke: 'var(--color-muted-foreground)' } as const
const tooltipStyle = { background: 'var(--color-popover)', border: '1px solid var(--color-border)', borderRadius: 8, fontSize: 12 }

function compact(value: number) {
  return Math.abs(value) >= 1000 ? `${Math.round(value / 100) / 10}k` : String(value)
}

/** Bar or line trend over report periods. Loaded lazily so recharts stays out of the page bundle. */
export default function ReportChart({
  data,
  kind = 'bar',
  name,
  format,
  domain,
}: {
  data: ChartPoint[]
  kind?: 'bar' | 'line'
  name: string
  format: (value: number) => string
  domain?: [number, number]
}) {
  const common = (
    <>
      <CartesianGrid vertical={false} stroke="var(--color-border)" />
      <XAxis dataKey="label" {...axis} minTickGap={12} />
      <YAxis {...axis} width={40} tickFormatter={compact} domain={domain} allowDecimals={kind === 'line'} />
      <Tooltip
        cursor={{ fill: 'var(--color-muted)' }}
        contentStyle={tooltipStyle}
        formatter={(value) => [value === null || value === undefined ? '—' : format(Number(value)), name]}
      />
    </>
  )
  return (
    <ResponsiveContainer width="100%" height={220}>
      {kind === 'line' ? (
        <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -8 }}>
          {common}
          <Line dataKey="value" stroke="var(--color-info)" strokeWidth={2} dot={{ r: 2.5 }} connectNulls type="monotone" />
        </LineChart>
      ) : (
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -8 }}>
          {common}
          <Bar dataKey="value" fill="var(--color-info)" radius={[3, 3, 0, 0]} maxBarSize={28} />
        </BarChart>
      )}
    </ResponsiveContainer>
  )
}
