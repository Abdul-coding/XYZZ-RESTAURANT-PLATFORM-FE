import { ArrowRight, LayoutGrid, Pencil, Tags, UtensilsCrossed } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton, Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/controls'
import { Tip } from '@/components/ui/menu'
import { KeyValueList, Mono } from '@/components/domain/bits'
import { KpiCard } from '@/components/domain/KpiCard'
import { PageHeader } from '@/components/domain/PageHeader'
import { ErrorState, PendingEndpoint } from '@/components/domain/States'
import { StatusBadge } from '@/components/domain/StatusBadge'
import { formatDateTime } from '@/lib/format'
import { useBranch, useMenu, useTables } from '../../queries'

export function BranchDetailPage() {
  const { branchId = '' } = useParams()
  const branch = useBranch(branchId)
  const tables = useTables(branchId)
  const menu = useMenu(branchId)
  const itemCount = (menu.data ?? []).reduce((sum, category) => sum + category.items.length, 0)
  const scopedTo = (path: string) => `${path}?branch=${branchId}`

  if (branch.isError) return <ErrorState error={branch.error} onRetry={() => void branch.refetch()} />

  return (
    <>
      <PageHeader
        title={branch.data?.name ?? 'Branch'}
        crumbs={[{ label: 'Restaurant setup' }, { label: 'Branches', to: '/setup/branches' }, { label: branch.data?.code ?? '…' }]}
        meta={branch.data && <Badge tone={branch.data.isActive ? 'success' : 'neutral'} dot>{branch.data.isActive ? 'Active' : 'Inactive'}</Badge>}
        actions={<Tip content="Waiting on PATCH /admin/branches/:id"><span><Button variant="secondary" disabled><Pencil /> Edit</Button></span></Tip>}
      />

      <Tabs defaultValue="overview">
        <TabsList className="mb-6">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="tables">Tables</TabsTrigger>
          <TabsTrigger value="staff">Staff</TabsTrigger>
          <TabsTrigger value="menu">Menu summary</TabsTrigger>
          <TabsTrigger value="settings">Settings</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="grid gap-6">
          <section className="grid gap-4 sm:grid-cols-3">
            <KpiCard label="Tables" icon={LayoutGrid} loading={tables.isLoading} value={tables.data?.length ?? 0} to={scopedTo('/setup/tables')} />
            <KpiCard label="Categories" icon={Tags} loading={menu.isLoading} value={menu.data?.length ?? 0} to={scopedTo('/menu/categories')} />
            <KpiCard label="Menu items" icon={UtensilsCrossed} loading={menu.isLoading} value={itemCount} to={scopedTo('/menu/items')} />
          </section>
          <Card>
            <CardHeader><CardTitle>Details</CardTitle></CardHeader>
            <CardContent>
              {branch.isLoading ? <Skeleton className="h-24" /> : branch.data && (
                <KeyValueList items={[
                  { label: 'Code', value: <Mono>{branch.data.code}</Mono> },
                  { label: 'Name', value: branch.data.name },
                  { label: 'Address', value: branch.data.address ?? '—' },
                  { label: 'Created', value: formatDateTime(branch.data.createdAt) },
                  { label: 'Branch ID', value: <Mono>{branch.data.id}</Mono> },
                ]} />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="tables">
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle>Tables</CardTitle>
              <Button asChild variant="ghost" size="sm"><Link to={scopedTo('/setup/tables')}>Manage tables <ArrowRight /></Link></Button>
            </CardHeader>
            <CardContent>
              {tables.isLoading ? <Skeleton className="h-24" /> : (
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-6 lg:grid-cols-10">
                  {[...(tables.data ?? [])].sort((a, b) => a.tableNumber - b.tableNumber).map((table) => (
                    <div key={table.id} className="grid gap-1 rounded-md border p-2 text-center">
                      <span className="text-lg font-semibold">{table.tableNumber}</span>
                      <StatusBadge kind="table" value={table.status} className="justify-center" />
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="staff">
          <PendingEndpoint routes={[{ method: 'GET', path: '/admin/users?branchId' }]} columns={['Name', 'Email', 'Role', 'Status', 'Last login']} />
        </TabsContent>

        <TabsContent value="menu">
          <Card>
            <CardHeader><CardTitle>Menu summary</CardTitle></CardHeader>
            <CardContent>
              {menu.isLoading ? <Skeleton className="h-24" /> : (
                <ul className="divide-y">
                  {(menu.data ?? []).map((category) => (
                    <li key={category.id} className="flex items-center justify-between py-2 text-sm">
                      <span className="font-medium">{category.name}</span>
                      <span className="tabular text-muted-foreground">{category.items.length} items</span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="settings">
          <PendingEndpoint routes={[{ method: 'PATCH', path: '/admin/branches/:id' }]} description="Editing the branch name, address, map pin, and active state needs this endpoint." />
        </TabsContent>
      </Tabs>
    </>
  )
}
