import { QrCode } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { messageOf, Notice } from '../../components/Notice'
import { getBranch, getHealth, listBranches } from '../../api/restaurant'
import type { Branch, Health } from '../../api/types'
import { cn } from '@/lib/utils'

export function CustomerHome() {
  const [health, setHealth] = useState<Health | null>(null)
  const [branches, setBranches] = useState<Branch[]>([])
  const [selected, setSelected] = useState<Branch | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    void Promise.all([getHealth(), listBranches()])
      .then(([healthStatus, branchList]) => {
        setHealth(healthStatus)
        setBranches(branchList)
      })
      .catch((caught: unknown) => setError(messageOf(caught)))
  }, [])

  async function choose(branch: Branch) {
    setError('')
    try {
      setSelected(await getBranch(branch.id))
    } catch (caught) {
      setError(messageOf(caught))
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-6 px-5 py-10">
      <div className="space-y-4 text-center">
        <span className="mx-auto grid size-16 place-items-center rounded-2xl bg-primary-subtle text-primary">
          <QrCode className="size-8" aria-hidden />
        </span>
        <h1 className="text-2xl font-bold tracking-tight">Scan the QR on your table</h1>
        <p className="text-sm text-muted-foreground">Point your phone camera at the code on your table to see the menu and order.</p>
      </div>
      <Notice error={error} status={health ? `API ${health.status} · ${health.service}` : undefined} />
      {branches.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-[13px] font-semibold text-muted-foreground">Our restaurants</h2>
          {branches.map((branch) => (
            <button
              key={branch.id}
              type="button"
              onClick={() => void choose(branch)}
              className={cn('flex w-full flex-col rounded-xl border bg-card px-4 py-3 text-left hover:bg-muted', selected?.id === branch.id && 'border-primary')}
            >
              <span className="font-medium">{branch.name}</span>
              {branch.address && <span className="text-sm text-muted-foreground">{branch.address}</span>}
            </button>
          ))}
        </section>
      )}
      <p className="mt-auto text-center text-sm"><Link to="/login" className="text-primary hover:underline">Staff sign in</Link></p>
    </main>
  )
}
