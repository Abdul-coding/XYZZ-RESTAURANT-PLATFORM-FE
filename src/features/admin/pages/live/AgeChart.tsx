import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

export type AgeBucket = { label: string; count: number; tone: 'normal' | 'warning' | 'critical' }

const fill = { normal: 'var(--color-info)', warning: 'var(--color-warning)', critical: 'var(--color-danger)' }

export default function AgeChart({ data }: { data: AgeBucket[] }) {
  return (
    <ResponsiveContainer width="100%" height={180}>
      <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
        <CartesianGrid vertical={false} stroke="var(--color-border)" />
        <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={12} stroke="var(--color-muted-foreground)" />
        <YAxis allowDecimals={false} tickLine={false} axisLine={false} fontSize={12} stroke="var(--color-muted-foreground)" />
        <Tooltip
          cursor={{ fill: 'var(--color-muted)' }}
          contentStyle={{ background: 'var(--color-popover)', border: '1px solid var(--color-border)', borderRadius: 8, fontSize: 12 }}
          formatter={(value) => [value, 'Tickets']}
        />
        <Bar dataKey="count" radius={[4, 4, 0, 0]}>
          {data.map((bucket) => <Cell key={bucket.label} fill={fill[bucket.tone]} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}
