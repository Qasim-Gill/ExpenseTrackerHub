import { getSupabase, readResult } from '../../lib/supabase.js'

export function getMonthlySpending(month) {
  return readResult(getSupabase().rpc('monthly_spending', { month_start: `${month}-01` }))
}

export async function exportMonthlyExpenses(month) {
  const csv = await readResult(
    getSupabase().functions.invoke('export-expenses', { body: { month } }),
  )
  return new Blob([csv], { type: 'text/csv;charset=utf-8' })
}
