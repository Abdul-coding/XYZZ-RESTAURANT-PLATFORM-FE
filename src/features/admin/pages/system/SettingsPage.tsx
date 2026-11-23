import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/controls'
import { AGE_CRITICAL_MINUTES, AGE_WARNING_MINUTES, CopyButton, KeyValueList, Mono } from '@/components/domain/bits'
import { PageHeader } from '@/components/domain/PageHeader'
import { apiUrl } from '@/api/client'
import { useBranchScope } from '@/lib/branch'
import { useHealth, useTables } from '../../queries'

function customerBase(qrUrl: string | undefined) {
  if (!qrUrl) return undefined
  try {
    return new URL(qrUrl).origin
  } catch {
    return undefined
  }
}

export function SettingsPage() {
  const { branchId, branches } = useBranchScope()
  const tables = useTables(branchId ?? branches[0]?.id ?? null)
  const health = useHealth()
  const base = customerBase(tables.data?.find((table) => table.qrUrl)?.qrUrl)

  const sections = [
    {
      title: 'General',
      description: 'Platform identity and defaults.',
      items: [
        { label: 'Platform name', value: 'XYZZ Smart Restaurant' },
        { label: 'Currency', value: 'INR (₹)' },
        { label: 'Time zone', value: Intl.DateTimeFormat().resolvedOptions().timeZone },
      ],
    },
    {
      title: 'Customer app',
      description: 'Where table QR codes send customers. Mirrors CUSTOMER_APP_URL on the API.',
      items: [
        {
          label: 'Customer app URL',
          value: tables.isLoading ? <Skeleton className="h-5 w-48" /> : base ? <span className="flex items-center gap-1"><Mono>{base}</Mono><CopyButton value={base} label="Copy URL" /></span> : <span className="text-muted-foreground">Create a table to detect it</span>,
        },
        { label: 'API base URL', value: <Mono>{apiUrl('')}</Mono> },
        { label: 'API status', value: health.isSuccess ? <Badge tone="success" dot>Healthy</Badge> : health.isError ? <Badge tone="danger" dot>Unreachable</Badge> : <Skeleton className="h-5 w-20" /> },
      ],
    },
    {
      title: 'Operations thresholds',
      description: 'When live orders turn amber and red.',
      items: [
        { label: 'Order delay warning', value: `${AGE_WARNING_MINUTES} minutes` },
        { label: 'Order delay critical', value: `${AGE_CRITICAL_MINUTES} minutes` },
        { label: 'Pending bill alert', value: '10 minutes' },
      ],
    },
    {
      title: 'Refund policy',
      description: 'Display only until the API makes these configurable.',
      items: [
        { label: 'Default refund', value: '70%' },
        { label: 'Maximum refund', value: '100%' },
      ],
    },
    {
      title: 'Security',
      description: 'Session handling for staff.',
      items: [
        { label: 'Access token lifetime', value: '15 minutes' },
        { label: 'Token storage', value: 'Session storage (this tab only)' },
      ],
    },
  ]

  return (
    <>
      <PageHeader
        title="Settings"
        crumbs={[{ label: 'System' }, { label: 'Settings' }]}
        description="Platform configuration. Values are read-only until GET/PATCH /admin/settings exists."
      />
      <div className="grid max-w-4xl gap-4">
        {sections.map((section) => (
          <Card key={section.title}>
            <CardHeader>
              <CardTitle>{section.title}</CardTitle>
              <CardDescription>{section.description}</CardDescription>
            </CardHeader>
            <CardContent><KeyValueList items={section.items} /></CardContent>
          </Card>
        ))}
      </div>
    </>
  )
}
