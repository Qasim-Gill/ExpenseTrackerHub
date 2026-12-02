import { useEffect, useState } from 'react'
import AuthForm from './features/auth/AuthForm.jsx'
import { useSession } from './features/auth/useSession.js'
import CategoriesPage from './features/categories/CategoriesPage.jsx'
import DashboardPage from './features/dashboard/DashboardPage.jsx'
import ExpensesPage from './features/expenses/ExpensesPage.jsx'
import { useReceiptCleanup } from './features/receipts/useReceiptCleanup.js'
import ReportsPage from './features/reports/ReportsPage.jsx'
import { supabase } from './lib/supabase.js'

function AuthLayout({ children }) {
  return (
    <main className="auth-shell">
      <h1>expenseHub</h1>
      {children}
    </main>
  )
}

function Account() {
  const session = useSession()

  if (session === undefined) return <AuthLayout><p role="status">Loading session…</p></AuthLayout>
  if (!session) return <AuthLayout><AuthForm /></AuthLayout>
  return <Workspace key={session.user.id} userId={session.user.id} email={session.user.email} />
}

function Workspace({ userId, email }) {
  const receiptCleanup = useReceiptCleanup(userId)
  const [error, setError] = useState('')
  const [signingOut, setSigningOut] = useState(false)
  const [hash, setHash] = useState(() => window.location.hash)
  const showDashboard = hash === '#dashboard'
  const showCategories = hash === '#categories'
  const showReports = hash === '#reports'
  const showExpenses = !showDashboard && !showCategories && !showReports

  useEffect(() => {
    const onHashChange = () => setHash(window.location.hash)
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  async function signOut() {
    setError('')
    setSigningOut(true)
    try {
      const { error } = await supabase.auth.signOut({ scope: 'local' })
      if (error) throw error
    } catch (error) {
      setError(error.message)
    } finally {
      setSigningOut(false)
    }
  }

  return (
    <div className="workspace">
      <header className="workspace-header">
        <strong className="brand">expenseHub</strong>
        <nav aria-label="Workspace">
          <a href="#dashboard" aria-current={showDashboard ? 'page' : undefined}>Dashboard</a>
          <a href="#expenses" aria-current={showExpenses ? 'page' : undefined}>Expenses</a>
          <a href="#categories" aria-current={showCategories ? 'page' : undefined}>Categories</a>
          <a href="#reports" aria-current={showReports ? 'page' : undefined}>Reports</a>
        </nav>
        <div className="account-actions">
          <span>{email}</span>
          <button onClick={signOut} disabled={signingOut}>{signingOut ? 'Signing out…' : 'Sign out'}</button>
        </div>
      </header>
      {error && <p className="notice error" role="alert">{error}</p>}
      <main>
        {showDashboard && <DashboardPage />}
        {showCategories && <CategoriesPage />}
        {showReports && <ReportsPage />}
        {showExpenses && <ExpensesPage receiptCleanup={receiptCleanup} />}
      </main>
    </div>
  )
}

export default function App() {
  if (supabase) return <Account />
  return (
    <AuthLayout>
      <p>Copy <code>.env.example</code> to <code>.env.local</code> and add your Supabase project URL and publishable key to get started.</p>
    </AuthLayout>
  )
}
