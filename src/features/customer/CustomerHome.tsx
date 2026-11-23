import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { messageOf, Notice } from '../../components/Notice'
import { getBranch, getHealth, listBranches } from '../../api/restaurant'
import type { Branch, Health } from '../../api/types'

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
    <>
      <h1>Scan the QR on your table</h1>
      <p>Ordering starts at <code>/t/&#123;qrToken&#125;</code>. Staff can open that link from the floor screen.</p>
      <Notice error={error} status={health ? `API ${health.status} · ${health.service}` : undefined} />
      <ul className="plain">
        {branches.map((branch) => (
          <li key={branch.id}>
            <button type="button" className="secondary" onClick={() => void choose(branch)}>
              {branch.name}
            </button>
            <span>{branch.address}</span>
          </li>
        ))}
      </ul>
      {selected && (
        <section className="card">
          <h2>{selected.name}</h2>
          <p>{selected.code}{selected.address ? ` · ${selected.address}` : ''}</p>
        </section>
      )}
      <p><Link to="/login">Staff sign in</Link></p>
    </>
  )
}
