import { Link } from '@tanstack/react-router'

export function HomePage() {
  return (
    <main>
      <h1 className='text-red-500'>backsite POS</h1>
      <p>Cashier app — part of the same Bun workspace as the admin (frontend-backsite).</p>
      <p>
        Open the <Link to="/cashier">Cashier</Link> screen to ring up a sale. It shares the backend,
        the Better Auth session, and the <code>@backsite/shared</code> domain types with the admin
        app.
      </p>
    </main>
  )
}
