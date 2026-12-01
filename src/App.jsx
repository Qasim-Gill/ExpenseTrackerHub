import { useState } from 'react'
import AuthForm from './features/auth/AuthForm.jsx'
import { useSession } from './features/auth/useSession.js'
import { supabase } from './lib/supabase.js'

function Account() {
  const session = useSession()
  const [error, setError] = useState('')

  if (session === undefined) return <p role="status">Loading session…</p>
  if (!session) return <AuthForm />

  async function signOut() {
    setError('')
    const { error } = await supabase.auth.signOut({ scope: 'local' })
    if (error) setError(error.message)
  }

  return (
    <section>
      <p>Signed in as {session.user.email}</p>
      <button onClick={signOut}>Sign out</button>
      {error && <p role="alert">{error}</p>}
    </section>
  )
}

export default function App() {
  return (
    <main>
      <h1>expenseHub</h1>
      {supabase ? <Account /> : (
        <p>Copy <code>.env.example</code> to <code>.env.local</code> and add your Supabase project URL and publishable key to get started.</p>
      )}
    </main>
  )
}
