import { useNavigate } from '@tanstack/react-router'
import { type FormEvent, useState } from 'react'
import { authClient } from '../lib/auth-client'

type Mode = 'signin' | 'signup'

const FRONTEND_ORIGIN = window.location.origin

export function LoginPage() {
  const navigate = useNavigate()
  const [mode, setMode] = useState<Mode>('signin')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setPending(true)

    const result =
      mode === 'signup'
        ? await authClient.signUp.email({ name, email, password })
        : await authClient.signIn.email({ email, password })

    setPending(false)

    if (result.error) {
      setError(result.error.message ?? 'Authentication failed')
      return
    }
    navigate({ to: '/cashier' })
  }

  async function onGoogle() {
    setError(null)
    await authClient.signIn.social({
      provider: 'google',
      callbackURL: `${FRONTEND_ORIGIN}/cashier`,
    })
  }

  return (
    <main className="auth-card">
      <h1>{mode === 'signup' ? 'Create account' : 'Cashier sign in'}</h1>

      <form onSubmit={onSubmit} className="auth-form">
        {mode === 'signup' && (
          <label>
            Name
            <input value={name} onChange={(e) => setName(e.target.value)} required />
          </label>
        )}
        <label>
          Email
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="email"
          />
        </label>
        <label>
          Password
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={8}
            autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
          />
        </label>

        {error && <p className="auth-error">{error}</p>}

        <button type="submit" disabled={pending} className="btn-primary">
          {pending ? 'Please wait…' : mode === 'signup' ? 'Sign up' : 'Sign in'}
        </button>
      </form>

      <div className="auth-divider">or</div>

      <button type="button" onClick={onGoogle} className="btn-google">
        Continue with Google
      </button>

      <p className="auth-switch">
        {mode === 'signin' ? "Don't have an account? " : 'Already have an account? '}
        <button
          type="button"
          className="link"
          onClick={() => {
            setError(null)
            setMode(mode === 'signin' ? 'signup' : 'signin')
          }}
        >
          {mode === 'signin' ? 'Sign up' : 'Sign in'}
        </button>
      </p>
    </main>
  )
}
