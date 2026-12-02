import { useEffect, useRef, useState } from 'react'
import { currentMonth, getMonthRange } from '../../lib/dates.js'
import { exportExpenseReport } from './api.js'

function downloadCsv(blob) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = 'expenses.csv'
  link.hidden = true
  document.body.append(link)
  try {
    link.click()
  } finally {
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
}

export default function ReportsPage() {
  const [dates, setDates] = useState(() => getMonthRange(currentMonth()))
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)
  const [pending, setPending] = useState(false)
  const request = useRef(null)

  useEffect(() => () => request.current?.abort(), [])

  function changeDate(event) {
    const { name, value } = event.target
    setDates((current) => ({ ...current, [name]: value }))
    setError('')
    setSuccess(false)
  }

  async function submit(event) {
    event.preventDefault()
    if (request.current) return

    const controller = new AbortController()
    request.current = controller
    setPending(true)
    setError('')
    setSuccess(false)
    try {
      const csv = await exportExpenseReport(dates.start, dates.end, controller.signal)
      if (!controller.signal.aborted) {
        downloadCsv(csv)
        setSuccess(true)
      }
    } catch (error) {
      if (!controller.signal.aborted) setError(error.message)
    } finally {
      if (request.current === controller) request.current = null
      if (!controller.signal.aborted) setPending(false)
    }
  }

  return (
    <section aria-labelledby="reports-heading">
      <h1 id="reports-heading">Reports</h1>
      <section className="panel report-panel" aria-labelledby="report-form-heading">
        <h2 id="report-form-heading">Export expenses</h2>
        <p>Choose a date range to download up to 500 expenses with title, category, amount in PKR, and date.</p>
        <form onSubmit={submit} noValidate aria-busy={pending}>
          <fieldset disabled={pending}>
            <div className="form-columns">
              <label>
                Start date
                <input type="date" name="start" value={dates.start} min="0001-01-01" max="9999-12-31" onChange={changeDate} required />
              </label>
              <label>
                End date
                <input type="date" name="end" value={dates.end} min="0001-01-01" max="9999-12-31" onChange={changeDate} required />
              </label>
            </div>
            <div className="actions">
              <button type="submit">{pending ? 'Preparing CSV…' : 'Download CSV'}</button>
            </div>
          </fieldset>
        </form>
        {pending && <p role="status">Preparing your expense report…</p>}
        {error && <p className="notice error" role="alert">{error}</p>}
        {success && <p className="notice success" role="status">CSV download started.</p>}
      </section>
    </section>
  )
}
