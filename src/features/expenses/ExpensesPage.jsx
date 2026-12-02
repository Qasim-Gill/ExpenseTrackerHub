import { useCallback, useEffect, useRef, useState } from 'react'
import { listCategories } from '../categories/api.js'
import { receiptAccept, validateReceipt } from '../receipts/api.js'
import { attachExpenseReceipt, deleteExpenseWithReceipt, removeExpenseReceipt } from '../receipts/expenseReceipts.js'
import ReceiptPreview from '../receipts/ReceiptPreview.jsx'
import { listAll, useCrudPage } from '../useCrudPage.js'
import { createExpense, EXPENSE_PAGE_SIZE, fetchExpenses, updateExpense } from './api.js'
import ExpenseFilters from './ExpenseFilters.jsx'

const loadCategories = () => listAll(listCategories)
const initialQuery = {
  search: '',
  categoryId: '',
  startDate: '',
  endDate: '',
  sortField: 'expense_date',
  ascending: false,
  page: 0,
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
  if (error.code === 'PGRST116') return 'This expense changed or is no longer available. Reload the list and try again.'
  return error.message
}

export default function ExpensesPage({ receiptCleanup }) {
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState(initialQuery)
  const trimmedSearch = search.trim()
  const searchPending = trimmedSearch !== query.search
  const invalidDates = !!query.startDate && !!query.endDate && query.startDate > query.endDate
  const loadExpenses = useCallback((signal) => fetchExpenses(query, signal), [query])
  const page = useCrudPage(searchPending || invalidDates ? null : loadExpenses)
  const { data: categories, loading: categoriesLoading, loadError: categoriesError, reload: reloadCategories } =
    useCrudPage(loadCategories)
  const [editing, setEditing] = useState(null)
  const [draft, setDraft] = useState(newExpense)
  const [receiptFile, setReceiptFile] = useState(null)
  const [receiptError, setReceiptError] = useState('')
  const [preview, setPreview] = useState(null)
  const titleInput = useRef(null)
  const receiptInput = useRef(null)
  const count = page.data?.count ?? 0
  const totalPages = Math.ceil(count / EXPENSE_PAGE_SIZE)
  const lastPage = Math.max(0, totalPages - 1)
  const currentResult = !searchPending && !invalidDates && !page.loading && !page.loadError && page.data
  const clamping = !!currentResult && query.page > lastPage
  const loading = searchPending || page.loading || clamping
  const filtered = query.search || query.categoryId || query.startDate || query.endDate
  const busy = page.pending || loading

  useEffect(() => {
    if (!searchPending) return
    const timer = setTimeout(() => {
      setQuery((current) => ({ ...current, search: trimmedSearch, page: 0 }))
    }, 300)
    return () => clearTimeout(timer)
  }, [searchPending, trimmedSearch])

  useEffect(() => {
    if (clamping) {
      setQuery((current) => current === query ? { ...current, page: lastPage } : current)
    }
  }, [clamping, lastPage, query])

  function changeFilters(changes) {
    setQuery((current) => ({ ...current, ...changes, page: 0 }))
  }

  function goToPage(index) {
    setQuery((current) => ({ ...current, page: index }))
  }

  function change(event) {
    const { name, value } = event.target
    setDraft((current) => ({ ...current, [name]: value }))
  }

  function resetForm() {
    setEditing(null)
    setDraft(newExpense())
    clearReceiptInput()
  }

  function clearReceiptInput() {
    if (receiptInput.current) receiptInput.current.value = ''
    setReceiptFile(null)
    setReceiptError('')
  }

  function chooseReceipt(event) {
    const file = event.target.files[0] ?? null
    setReceiptFile(file)
    setReceiptError('')
    if (file) {
      try {
        validateReceipt(file)
      } catch (error) {
        setReceiptError(error.message)
      }
    }
  }

  function closeExpensePreview(expenseId) {
    setPreview((current) => current?.id === expenseId ? null : current)
  }

  async function submit(event) {
    event.preventDefault()
    if (receiptError) return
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
    let attachmentError
    const saved = await page.mutate(async () => {
      const expense = editing ? await updateExpense(editing.id, payload) : await createExpense(payload)
      if (receiptFile) {
        closeExpensePreview(expense.id)
        try {
          receiptCleanup.remember(await attachExpenseReceipt(expense.id, editing?.receipt_path ?? null, receiptFile))
        } catch (error) {
          receiptCleanup.remember(error.cleanup)
          attachmentError = describeError(error)
        }
      }
    }, editing ? 'Expense updated.' : 'Expense created.', describeError)

    if (saved) {
      resetForm()
      if (attachmentError) {
        page.setActionError(`Expense saved. The receipt change could not be confirmed. ${attachmentError} Check the expense before retrying.`)
      }
    }
  }

  function edit(expense) {
    page.clearFeedback()
    setEditing(expense)
    clearReceiptInput()
    setDraft({
      title: expense.title,
      category_id: expense.category_id,
      amount: String(expense.amount),
      description: expense.description ?? '',
      expense_date: expense.expense_date,
    })
    titleInput.current.focus()
  }

  async function changeStoredReceipt(expense, operation, message) {
    closeExpensePreview(expense.id)
    return page.mutate(async () => {
      try {
        receiptCleanup.remember(await operation(expense.id, expense.receipt_path))
      } catch (error) {
        receiptCleanup.remember(error.cleanup)
        page.reload()
        throw error
      }
    }, message, describeError)
  }

  async function remove(expense) {
    if (!window.confirm(`Delete the expense "${expense.title}"?`)) return
    const deleted = await changeStoredReceipt(expense, deleteExpenseWithReceipt, 'Expense deleted.')
    if (deleted && editing?.id === expense.id) resetForm()
  }

  async function removeReceipt(expense) {
    if (!window.confirm(`Remove the receipt for "${expense.title}"?`)) return
    const removed = await changeStoredReceipt(expense, removeExpenseReceipt, 'Receipt removed.')
    if (removed && editing?.id === expense.id) {
      setEditing((current) => ({ ...current, receipt_path: null }))
    }
  }

  return (
    <section aria-labelledby="expenses-heading">
      <h1 id="expenses-heading">Expenses</h1>
      {page.pending && <p role="status">Saving changes…</p>}
      {page.success && <p className="notice success" role="status">{page.success}</p>}
      {page.actionError && <p className="notice error" role="alert">{page.actionError}</p>}
      {receiptCleanup.count > 0 && (
        <div className="notice warning">
          <p role="status">Receipt cleanup is pending for {receiptCleanup.count === 1 ? 'one file' : `${receiptCleanup.count} files`}.</p>
          <button disabled={page.pending} onClick={() => page.mutate(receiptCleanup.retry, 'Receipt cleanup complete.', describeError)}>
            Retry receipt cleanup
          </button>
        </div>
      )}
      {preview && <ReceiptPreview key={preview.receipt_path} expense={preview} close={() => setPreview(null)} />}
      <div className="workspace-grid expense-workspace">
        <section className="panel" aria-labelledby="expense-form-heading">
          <h2 id="expense-form-heading">{editing ? 'Edit expense' : 'New expense'}</h2>
          {categoriesLoading && <p role="status">Loading categories…</p>}
          {categoriesError && (
            <div>
              <p role="alert">Could not load categories. {categoriesError}</p>
              <button onClick={reloadCategories}>Retry categories</button>
            </div>
          )}
          {!categoriesLoading && !categoriesError && categories?.length === 0 && (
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
              <div className="form-field">
                <label htmlFor="expense-receipt">{editing?.receipt_path ? 'Replace receipt (optional)' : 'Receipt (optional)'}</label>
                <input
                  id="expense-receipt"
                  type="file"
                  ref={receiptInput}
                  accept={receiptAccept}
                  onChange={chooseReceipt}
                  aria-describedby={receiptError ? 'receipt-help receipt-file-error' : 'receipt-help'}
                  aria-invalid={!!receiptError || undefined}
                />
                <p className="field-help" id="receipt-help">JPEG, PNG, or PDF up to 5 MiB.</p>
                {receiptError && <p className="field-help" id="receipt-file-error" role="alert">{receiptError}</p>}
                {receiptFile && <button type="button" className="clear-file" onClick={clearReceiptInput}>Clear selected file</button>}
              </div>
              <div className="actions">
                <button type="submit" disabled={page.pending || categoriesLoading || !categories?.length || !!receiptError}>{editing ? 'Save expense' : 'Add expense'}</button>
                {editing && <button type="button" disabled={page.pending} onClick={resetForm}>Cancel</button>}
              </div>
            </fieldset>
          </form>
        </section>
        <section className="panel" aria-labelledby="expense-list-heading">
          <h2 id="expense-list-heading">Your expenses</h2>
          <ExpenseFilters
            search={search}
            setSearch={setSearch}
            query={query}
            categories={categories}
            changeFilters={changeFilters}
            invalidDates={invalidDates}
          />
          {loading && !invalidDates && <p role="status">Loading expenses…</p>}
          {!invalidDates && !loading && page.loadError && (
            <div>
              <p role="alert">Could not load expenses. {page.loadError}</p>
              <button onClick={page.reload}>Retry</button>
            </div>
          )}
          {currentResult && !clamping && (
            <>
              <p className="matching-count" role="status">{count} matching {count === 1 ? 'expense' : 'expenses'}</p>
              {count === 0 ? <p>{filtered ? 'No expenses match your filters.' : 'No expenses yet.'}</p> : (
                <div className="expense-table-scroll" role="region" aria-label="Matching expenses" tabIndex={0}>
                  <table className="expense-table">
                    <thead>
                      <tr>
                        <th scope="col">Title</th>
                        <th scope="col">Category</th>
                        <th scope="col" className="expense-amount">Amount (PKR)</th>
                        <th scope="col">Date</th>
                        <th scope="col">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {page.data.expenses.map((expense) => (
                        <tr key={expense.id}>
                          <th scope="row">
                            {expense.title}
                            {expense.description && <span className="expense-description">{expense.description}</span>}
                          </th>
                          <td>{expense.categories?.name}</td>
                          <td className="expense-amount">{amountFormat.format(expense.amount)}</td>
                          <td><time dateTime={expense.expense_date}>{expense.expense_date}</time></td>
                          <td>
                            <div className="actions">
                              <button disabled={busy} aria-label={`Edit ${expense.title}`} onClick={() => edit(expense)}>Edit</button>
                              <button disabled={busy} className="danger" aria-label={`Delete ${expense.title}`} onClick={() => remove(expense)}>Delete</button>
                            </div>
                            {expense.receipt_path && (
                              <div className="actions receipt-actions">
                                <button disabled={busy} aria-label={`View receipt for ${expense.title}`} onClick={() => setPreview(expense)}>View receipt</button>
                                <button disabled={busy} className="danger" aria-label={`Remove receipt for ${expense.title}`} onClick={() => removeReceipt(expense)}>Remove receipt</button>
                              </div>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
          {!invalidDates && !page.loadError && totalPages > 0 && (
            <nav className="expense-pagination" aria-label="Expense pages">
              <button disabled={busy || query.page === 0} onClick={() => goToPage(query.page - 1)}>Previous</button>
              <span>Page {Math.min(query.page + 1, totalPages)} of {totalPages}</span>
              <button disabled={busy || query.page >= lastPage} onClick={() => goToPage(query.page + 1)}>Next</button>
            </nav>
          )}
        </section>
      </div>
    </section>
  )
}
