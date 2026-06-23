import type { User } from '@backsite/shared'
import { useQuery } from '@tanstack/react-query'
import { Navigate } from '@tanstack/react-router'
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  useReactTable,
} from '@tanstack/react-table'
import { client } from '../api/client'
import { useSession } from '../lib/auth-client'

const columnHelper = createColumnHelper<User>()

const columns = [
  columnHelper.accessor('id', { header: 'ID' }),
  columnHelper.accessor('name', { header: 'Name' }),
  columnHelper.accessor('email', { header: 'Email' }),
  columnHelper.accessor('role', {
    header: 'Role',
    cell: (info) => <span className="badge">{info.getValue()}</span>,
  }),
]

async function fetchUsers(): Promise<User[]> {
  const res = await client.users.$get()
  if (!res.ok) {
    // Narrowed by Hono RPC: non-2xx (e.g. 401 Unauthorized) lands here.
    throw new Error(`Failed to load users (${res.status})`)
  }
  // Fully typed by Hono RPC — `res.json()` is inferred as `User[]`.
  return res.json()
}

function UsersTable() {
  const { data, isPending, isError, error } = useQuery({
    queryKey: ['users'],
    queryFn: fetchUsers,
  })

  const table = useReactTable({
    data: data ?? [],
    columns,
    getCoreRowModel: getCoreRowModel(),
  })

  if (isPending) {
    return <p>Loading users…</p>
  }

  if (isError) {
    return <p style={{ color: '#b91c1c' }}>Error: {error.message}</p>
  }

  return (
    <table>
      <thead>
        {table.getHeaderGroups().map((headerGroup) => (
          <tr key={headerGroup.id}>
            {headerGroup.headers.map((header) => (
              <th key={header.id}>
                {header.isPlaceholder
                  ? null
                  : flexRender(header.column.columnDef.header, header.getContext())}
              </th>
            ))}
          </tr>
        ))}
      </thead>
      <tbody>
        {table.getRowModel().rows.map((row) => (
          <tr key={row.id}>
            {row.getVisibleCells().map((cell) => (
              <td key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export function UsersPage() {
  const { data: session, isPending } = useSession()

  if (isPending) {
    return <p>Checking session…</p>
  }

  // Route guard: bounce to /login when there is no active session.
  if (!session) {
    return <Navigate to="/login" />
  }

  return (
    <main>
      <h1>Users</h1>
      <UsersTable />
    </main>
  )
}
