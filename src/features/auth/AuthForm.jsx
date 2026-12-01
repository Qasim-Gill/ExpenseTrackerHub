import { useState } from 'react'
import { getSupabase } from '../../lib/supabase.js'

export default function AuthForm() {
  const [signingUp, setSigningUp] = useState(false)
  const [pending, setPending] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  async function submit(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const credentials = { email: form.get('email').trim(), password: form.get('password') }
    const auth = getSupabase().auth

    setPending(true)
    setMessage('')
    setError('')
    try {
      const result = signingUp
        ? await auth.signUp(credentials)
        : await auth.signInWithPassword(credentials)
      if (result.error) throw result.error
      if (signingUp && !result.data.session) {
        setMessage('Check your email for a confirmation link.')
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setPending(false)
    }
  }

  return (
    <form onSubmit={submit}>
      <h2>{signingUp ? 'Create an account' : 'Sign in'}</h2>
      <label>
        Email
        <input name="email" type="email" autoComplete="email" required />
      </label>
      <label>
        Password
        <input
          name="password"
          type="password"
          autoComplete={signingUp ? 'new-password' : 'current-password'}
          required
        />
      </label>
      <button type="submit" disabled={pending}>
        {pending ? 'Working…' : signingUp ? 'Sign up' : 'Sign in'}
      </button>
      <button type="button" disabled={pending} onClick={() => {
        setSigningUp(!signingUp)
        setError('')
        setMessage('')
      }}>
        {signingUp ? 'Back to sign in' : 'Create an account'}
      </button>
      {message && <p role="status">{message}</p>}
      {error && <p role="alert">{error}</p>}
    </form>
  )
}
