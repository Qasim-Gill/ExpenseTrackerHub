import { getSupabase, readResult } from '../../lib/supabase.js'

const expenseFields = 'id, category_id, title, amount, expense_date, description, receipt_path, created_at'

export const EXPENSE_PAGE_SIZE = 20

export async function fetchExpenses({
  page = 0,
  search = '',
  categoryId = '',
  startDate = '',
  endDate = '',
  sortField = 'expense_date',
  ascending = false,
} = {}, signal) {
  if (!['expense_date', 'amount'].includes(sortField)) {
    throw new Error('Choose a supported expense sort field.')
  }
  if (startDate && endDate && startDate > endDate) {
    throw new Error('Start date must be on or before end date.')
  }

  const expenses = getSupabase().from('expenses')
  const title = search.trim()
  function filtered(query) {
    if (title) query = query.ilike('title', `%${title}%`)
    if (categoryId) query = query.eq('category_id', categoryId)
    if (startDate) query = query.gte('expense_date', startDate)
    if (endDate) query = query.lte('expense_date', endDate)
    return signal ? query.abortSignal(signal) : query
  }

  const offset = page * EXPENSE_PAGE_SIZE
  const { data, count, error } = await filtered(
    expenses.select(`${expenseFields}, categories(id, name)`, { count: 'exact' }),
  )
    .order(sortField, { ascending })
    .order('id', { ascending: true })
    .range(offset, offset + EXPENSE_PAGE_SIZE - 1)

  if (page > 0 && error?.code === 'PGRST103') {
    // PostgREST can reject a page that disappeared after a mutation.
    const result = await filtered(expenses.select('id', { count: 'exact', head: true }))
    if (result.error) throw result.error
    return { expenses: [], count: result.count ?? 0 }
  }
  if (error) throw error
  return { expenses: data, count: count ?? 0 }
}

export function createExpense(expense) {
  return readResult(
    getSupabase().from('expenses').insert(expense).select(expenseFields).single(),
  )
}

export function updateExpense(id, changes) {
  return readResult(
    getSupabase().from('expenses').update(changes).eq('id', id).select(expenseFields).single(),
  )
}

export function getExpenseReceipt(id) {
  return readResult(
    getSupabase().from('expenses').select('receipt_path').eq('id', id).maybeSingle(),
  )
}

function whereReceipt(query, path) {
  return path === null ? query.is('receipt_path', null) : query.eq('receipt_path', path)
}

export function updateExpenseReceipt(id, previousPath, receiptPath) {
  const query = getSupabase().from('expenses').update({ receipt_path: receiptPath }).eq('id', id)
  return readResult(whereReceipt(query, previousPath).select('id').single())
}

export function deleteExpense(id, previousPath) {
  let query = getSupabase().from('expenses').delete().eq('id', id)
  if (previousPath !== undefined) query = whereReceipt(query, previousPath)
  return readResult(query.select('id').single())
}
