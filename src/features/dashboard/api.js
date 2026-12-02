import { getSupabase, readResult } from '../../lib/supabase.js'

export function getMonthRange(month) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month) || month.startsWith('0000')) {
    throw new Error('Enter a month in YYYY-MM format.')
  }

  const [year, monthNumber] = month.split('-').map(Number)
  const lastDay = new Date(2000, 0, 1)
  lastDay.setFullYear(year, monthNumber, 0)
  return { start: `${month}-01`, end: `${month}-${lastDay.getDate()}` }
}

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
