import { useCallback, useState } from 'react'
import { useCrudPage } from '../useCrudPage.js'
import { fetchDashboard } from './api.js'

const pkr = new Intl.NumberFormat('en-PK', {
  style: 'currency',
  currency: 'PKR',
  currencyDisplay: 'code',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})
const numbers = new Intl.NumberFormat('en-PK')

function currentMonth() {
  const today = new Date()
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`
}

function MonthSummary({ summary }) {
  const metrics = [
    ['Total spending', pkr.format(summary.total_expenses)],
    ['Transactions', numbers.format(summary.transaction_count)],
    ['Largest expense', pkr.format(summary.largest_expense)],
  ]

  return (
    <dl className="dashboard-metrics">
      {metrics.map(([label, value]) => (
        <div className="panel dashboard-metric" key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  )
}

function CategoryBreakdown({ summary }) {
  return (
    <section className="panel" aria-labelledby="category-breakdown-heading">
      <h2 id="category-breakdown-heading">Spending by category</h2>
      {summary.category_breakdown.length === 0 ? <p>No category spending this month.</p> : (
        <ul className="dashboard-breakdown">
          {summary.category_breakdown.map(({ category, total }) => (
            <li key={category}>
              <div className="dashboard-bar-label">
                <span>{category}</span>
                <strong>{pkr.format(total)}</strong>
              </div>
              <div className="dashboard-bar-track" aria-hidden="true">
                <div style={{ width: `${Number(total) / Number(summary.total_expenses) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function RecentExpenses({ expenses }) {
  return (
    <section className="panel" aria-labelledby="recent-expenses-heading">
      <h2 id="recent-expenses-heading">Recent expenses</h2>
      {expenses.length === 0 ? <p>No expenses this month.</p> : (
        <ul className="record-list dashboard-recent">
          {expenses.map((expense) => (
            <li key={expense.id}>
              <div>
                <strong>{expense.title}</strong>
                <p>{expense.categories?.name} · <time dateTime={expense.expense_date}>{expense.expense_date}</time></p>
              </div>
              <strong className="expense-amount">{pkr.format(expense.amount)}</strong>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export default function DashboardPage() {
  const [month, setMonth] = useState(currentMonth)
  const load = useCallback((signal) => fetchDashboard(month, signal), [month])
  const { data, loading, loadError, reload } = useCrudPage(month ? load : null)

  return (
    <section aria-labelledby="dashboard-heading">
      <div className="dashboard-header">
        <h1 id="dashboard-heading">Dashboard</h1>
        <a className="dashboard-add" href="#expenses">Add expense</a>
      </div>
      <label className="dashboard-month">
        Month
        <input type="month" min="0001-01" max="9999-12" placeholder="YYYY-MM" value={month} onChange={(event) => setMonth(event.target.value)} />
      </label>
      {!month && <p role="status">Choose a month to see your spending.</p>}
      {loading && <p role="status">Loading dashboard…</p>}
      {month && loadError && (
        <div>
          <p className="notice error" role="alert">Could not load the dashboard. {loadError}</p>
          <button onClick={reload}>Retry</button>
        </div>
      )}
      {month && data && !loading && !loadError && (
        <>
          <MonthSummary summary={data.summary} />
          <div className="dashboard-details">
            <CategoryBreakdown summary={data.summary} />
            <RecentExpenses expenses={data.recent} />
          </div>
        </>
      )}
    </section>
  )
}
