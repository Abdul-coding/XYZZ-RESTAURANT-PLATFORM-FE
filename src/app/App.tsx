import { Link, Outlet } from 'react-router-dom'

export function App() {
  return (
    <div className="legacy">
      <main>
        <p>XYZZ</p>
        <nav>
          <Link to="/">Customer</Link>
          <Link to="/login">Staff</Link>
        </nav>
        <Outlet />
      </main>
    </div>
  )
}
