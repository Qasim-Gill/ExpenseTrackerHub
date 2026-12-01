import { useRef, useState } from 'react'
import { listCategories } from '../categories/api.js'
import { listAll, useCrudPage } from '../useCrudPage.js'
import { createExpense, deleteExpense, listExpenses, updateExpense } from './api.js'

const loadExpenses = async () => {
  const [expenses, categories] = await Promise.all([
    listAll(listExpenses),
    listAll(listCategories),
  ])
  return { expenses, categories }
}

const amountFormat = new Intl.NumberFormat(undefined, {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

function newExpense() {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return { title: '', category_id: '', amount: '', description: '', expense_date: `${now.getFullYear()}-${month}-${day}` }
}

function describeError(error) {
  if (error.code === '23503') return 'The selected category is unavailable. Reload and choose another category.'
  if (error.code === 'PGRST116') return 'This expense is no longer available. Reload the list and try again.'
  return error.message
}

export default function ExpensesPage() {
  const page = useCrudPage(loadExpenses)
  const [editing, setEditing] = useState(null)
  const [draft, setDraft] = useState(newExpense)
  const titleInput = useRef(null)
  const categories = page.data?.categories
  const expenses = page.data?.expenses
  const busy = page.pending || page.loading

  function change(event) {
    const { name, value } = event.target
    setDraft((current) => ({ ...current, [name]: value }))
  }

  function resetForm() {
    setEditing(null)
    setDraft(newExpense())
  }

  async function submit(event) {
    event.preventDefault()
    const title = draft.title.trim()
    const amount = Number(draft.amount)
    if (!title || !draft.category_id || !draft.expense_date || !Number.isFinite(amount) || amount <= 0) {
      page.clearFeedback()
      page.setActionError('Enter a title, category, date, and positive amount.')
      return
    }

    const payload = {
      title,
      category_id: draft.category_id,
      amount,
      description: draft.description.trim() || null,
      expense_date: draft.expense_date,
    }
    const saved = editing
      ? await page.mutate(() => updateExpense(editing, payload), 'Expense updated.', describeError)
      : await page.mutate(() => createExpense(payload), 'Expense created.', describeError)
    if (saved) resetForm()
  }

  function edit(expense) {
    page.clearFeedback()
    setEditing(expense.id)
    setDraft({
      title: expense.title,
      category_id: expense.category_id,
      amount: String(expense.amount),
      description: expense.description ?? '',
      expense_date: expense.expense_date,
    })
    titleInput.current.focus()
  }

  async function remove(expense) {
    if (!window.confirm(`Delete the expense "${expense.title}"?`)) return
    const deleted = await page.mutate(() => deleteExpense(expense.id), 'Expense deleted.', describeError)
    if (deleted && editing === expense.id) resetForm()
  }

  return (
    <section aria-labelledby="expenses-heading">
      <h1 id="expenses-heading">Expenses</h1>
      {page.pending && <p role="status">Saving changes…</p>}
      {page.success && <p className="notice success" role="status">{page.success}</p>}
      {page.actionError && <p className="notice error" role="alert">{page.actionError}</p>}
      <div className="workspace-grid">
        <section className="panel" aria-labelledby="expense-form-heading">
          <h2 id="expense-form-heading">{editing ? 'Edit expense' : 'New expense'}</h2>
          {!page.loading && categories?.length === 0 && (
            <p>Create a <a href="#categories">category</a> to add your first expense.</p>
          )}
          <form onSubmit={submit}>
            <fieldset disabled={page.pending}>
              <label>
                Title
                <input ref={titleInput} name="title" value={draft.title} onChange={change} required />
              </label>
              <div className="form-field">
                <label htmlFor="expense-category">Category</label>
                <select id="expense-category" name="category_id" value={draft.category_id} onChange={change} required>
                  <option value="">Choose a category</option>
                  {categories?.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
                </select>
              </div>
              <div className="form-columns">
                <label>
                  Amount
                  <input name="amount" type="number" inputMode="decimal" min="0.01" max="9999999999.99" step="0.01" value={draft.amount} onChange={change} required />
                </label>
                <label>
                  Expense date
                  <input name="expense_date" type="date" value={draft.expense_date} onChange={change} required />
                </label>
              </div>
              <label>
                Description (optional)
                <textarea name="description" value={draft.description} onChange={change} rows={3} />
              </label>
              <div className="actions">
                <button type="submit" disabled={busy || !categories?.length}>{editing ? 'Save expense' : 'Add expense'}</button>
                {editing && <button type="button" disabled={busy} onClick={resetForm}>Cancel</button>}
              </div>
            </fieldset>
          </form>
        </section>
        <section className="panel" aria-labelledby="expense-list-heading" aria-busy={page.loading}>
          <h2 id="expense-list-heading">Your expenses</h2>
          {page.loading && <p role="status">Loading expenses…</p>}
          {page.loadError && (
            <div>
              <p role="alert">Could not load expenses and categories. {page.loadError}</p>
              <button onClick={page.reload}>Retry</button>
            </div>
          )}
          {!page.loading && !page.loadError && expenses?.length === 0 && <p>No expenses yet.</p>}
          {!!expenses?.length && (
            <ul className="record-list">
              {expenses.map((expense) => (
                <li key={expense.id}>
                  <div className="record-details">
                    <strong>{expense.title}</strong>
                    <div className="record-meta">
                      <span>{expense.categories?.name}</span>
                      <time dateTime={expense.expense_date}>{expense.expense_date}</time>
                    </div>
                    {expense.description && <p>{expense.description}</p>}
                  </div>
                  <div className="record-controls">
                    <strong className="expense-amount">{amountFormat.format(expense.amount)}</strong>
                    <div className="actions">
                      <button disabled={busy} aria-label={`Edit ${expense.title}`} onClick={() => edit(expense)}>Edit</button>
                      <button disabled={busy} className="danger" aria-label={`Delete ${expense.title}`} onClick={() => remove(expense)}>Delete</button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </section>
  )
}
