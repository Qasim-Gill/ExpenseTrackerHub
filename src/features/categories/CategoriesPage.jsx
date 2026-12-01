import { useRef, useState } from 'react'
import { listAll, useCrudPage } from '../useCrudPage.js'
import { createCategory, deleteCategory, listCategories, updateCategory } from './api.js'

const loadCategories = () => listAll(listCategories)

function describeError(error) {
  switch (error.code) {
    case '23505':
      return 'You already have a category with that name.'
    case '23001':
    case '23503':
      return 'Move or delete the expenses in this category before deleting it.'
    case 'PGRST116':
      return 'This category is no longer available. Reload the list and try again.'
    default:
      return error.message
  }
}

export default function CategoriesPage() {
  const page = useCrudPage(loadCategories)
  const [editing, setEditing] = useState(null)
  const [name, setName] = useState('')
  const nameInput = useRef(null)
  const busy = page.pending || page.loading

  function resetForm() {
    setEditing(null)
    setName('')
  }

  async function submit(event) {
    event.preventDefault()
    if (!name.trim()) {
      page.clearFeedback()
      page.setActionError('Enter a category name.')
      nameInput.current.focus()
      return
    }

    const saved = editing
      ? await page.mutate(() => updateCategory(editing, name), 'Category updated.', describeError)
      : await page.mutate(() => createCategory(name), 'Category created.', describeError)
    if (saved) resetForm()
  }

  function edit(category) {
    page.clearFeedback()
    setEditing(category.id)
    setName(category.name)
    nameInput.current.focus()
  }

  async function remove(category) {
    if (!window.confirm(`Delete the category "${category.name}"?`)) return
    const deleted = await page.mutate(() => deleteCategory(category.id), 'Category deleted.', describeError)
    if (deleted && editing === category.id) resetForm()
  }

  return (
    <section aria-labelledby="categories-heading">
      <h1 id="categories-heading">Categories</h1>
      {page.pending && <p role="status">Saving changes…</p>}
      {page.success && <p className="notice success" role="status">{page.success}</p>}
      {page.actionError && <p className="notice error" role="alert">{page.actionError}</p>}
      <div className="workspace-grid">
        <section className="panel" aria-labelledby="category-form-heading">
          <h2 id="category-form-heading">{editing ? 'Edit category' : 'New category'}</h2>
          <form onSubmit={submit}>
            <label>
              Category name
              <input ref={nameInput} value={name} onChange={(event) => setName(event.target.value)} disabled={page.pending} required />
            </label>
            <div className="actions">
              <button type="submit" disabled={busy}>{editing ? 'Save category' : 'Add category'}</button>
              {editing && <button type="button" disabled={busy} onClick={resetForm}>Cancel</button>}
            </div>
          </form>
        </section>
        <section className="panel" aria-labelledby="category-list-heading" aria-busy={page.loading}>
          <h2 id="category-list-heading">Your categories</h2>
          {page.loading && <p role="status">Loading categories…</p>}
          {page.loadError && (
            <div>
              <p role="alert">Could not load categories. {page.loadError}</p>
              <button onClick={page.reload}>Retry</button>
            </div>
          )}
          {!page.loading && !page.loadError && page.data?.length === 0 && <p>No categories yet.</p>}
          {!!page.data?.length && (
            <ul className="record-list">
              {page.data.map((category) => (
                <li key={category.id}>
                  <strong>{category.name}</strong>
                  <div className="actions">
                    <button disabled={busy} aria-label={`Edit ${category.name}`} onClick={() => edit(category)}>Edit</button>
                    <button disabled={busy} className="danger" aria-label={`Delete ${category.name}`} onClick={() => remove(category)}>Delete</button>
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
