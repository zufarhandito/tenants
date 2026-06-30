import {
  createRootRoute,
  createRoute,
  createRouter,
  Link,
  Outlet,
  useNavigate,
} from '@tanstack/react-router'
import { TanStackRouterDevtools } from '@tanstack/react-router-devtools'
import { authClient, useSession } from './lib/auth-client'
import { CashierPage } from './routes/cashier'
import { HomePage } from './routes/home'
import { LoginPage } from './routes/login'

function AuthNav() {
  const { data: session, isPending } = useSession()
  const navigate = useNavigate()

  if (isPending) {
    return <span className="nav-status">…</span>
  }

  if (!session) {
    return (
      <Link to="/login" activeProps={{ className: 'active' }}>
        Login
      </Link>
    )
  }

  return (
    <span className="nav-status">
      {session.user.email}
      <button
        type="button"
        className="link"
        onClick={async () => {
          await authClient.signOut()
          navigate({ to: '/login' })
        }}
      >
        Logout
      </button>
    </span>
  )
}

const rootRoute = createRootRoute({
  component: () => (
    <>
      <nav>
        <Link to="/" activeProps={{ className: 'active' }} activeOptions={{ exact: true }}>
          Home
        </Link>
        <Link to="/cashier" activeProps={{ className: 'active' }}>
          Cashier
        </Link>
        <span className="nav-spacer" />
        <AuthNav />
      </nav>
      <Outlet />
      <TanStackRouterDevtools />
    </>
  ),
})

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  component: HomePage,
})

const cashierRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/cashier',
  component: CashierPage,
})

const loginRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/login',
  component: LoginPage,
})

const routeTree = rootRoute.addChildren([indexRoute, cashierRoute, loginRoute])

export const router = createRouter({ routeTree })

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}
