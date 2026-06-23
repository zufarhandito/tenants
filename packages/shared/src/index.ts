/**
 * Shared domain model used by both the backend (`@backsite/backend`) and the
 * frontend (`@backsite/frontend`). This is the single source of truth for the
 * `User` shape.
 */
export type UserRole = 'admin' | 'member'

export interface User {
  id: number
  name: string
  email: string
  role: UserRole
}

/** Runtime helper shared across apps — demonstrates value (not just type) reuse. */
export function formatUserLabel(user: User): string {
  return `${user.name} <${user.email}>`
}
