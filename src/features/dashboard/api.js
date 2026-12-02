import { getMonthRange } from '../../lib/dates.js'
import { getSupabase, readResult } from '../../lib/supabase.js'

export { getMonthRange }

export async function fetchDashboard(month, signal) {
  const { start, end } = getMonthRange(month)
  const supabase = getSupabase()
  const summaryQuery = supabase.rpc('get_expense_summary', { start_date: start, end_date: end })
  const recentQuery = supabase
    .from('expenses')
    .select('id, title, amount, expense_date, categories(name)')
    .gte('expense_date', start)
    .lte('expense_date', end)
    .order('expense_date', { ascending: false })
    .order('id', { ascending: true })
    .limit(5)
  const [summary, recent] = await Promise.all([
    readResult(signal ? summaryQuery.abortSignal(signal) : summaryQuery),
    readResult(signal ? recentQuery.abortSignal(signal) : recentQuery),
  ])
  return { summary, recent }
}
