import { Outlet } from 'react-router-dom'

// Customer-facing shell. The `legacy` styles are scoped to this class, so keep it on the root.
export function App() {
  return (
    <div className="legacy">
      <main>
        <Outlet />
      </main>
    </div>
  )
}
