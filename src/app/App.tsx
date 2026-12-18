import { Outlet } from 'react-router-dom'

// Customer-facing shell: same design tokens as the admin dashboard, laid out for phones.
export function App() {
  return (
    <div className="min-h-dvh bg-background text-foreground">
      <Outlet />
    </div>
  )
}
