import { getSupabase, readResult } from '../../lib/supabase.js'

const expenseFields = 'id, category_id, title, amount, expense_date, description, receipt_path, created_at'

export function listExpenses({ offset = 0, limit = 50 } = {}) {
  return readResult(
    getSupabase()
      .from('expenses')
      .select(`${expenseFields}, categories(id, name)`)
      .order('expense_date', { ascending: false })
      .order('id')
      .range(offset, offset + limit - 1),
  )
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

export function deleteExpense(id) {
  return readResult(
    getSupabase().from('expenses').delete().eq('id', id).select('id').single(),
  )
}
