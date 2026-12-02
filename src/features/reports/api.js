import { FunctionsHttpError } from '@supabase/supabase-js'
import { isReportRange } from '../../../supabase/functions/_shared/reportDates.js'
import { getSupabase, readResult } from '../../lib/supabase.js'

export async function exportExpenseReport(start, end, signal) {
  if (!isReportRange(start, end)) {
    throw new Error('Enter valid start and end dates, with the start date on or before the end date.')
  }

  const { data, error } = await getSupabase().functions.invoke('generate-expense-report', {
    body: { start_date: start, end_date: end },
    signal,
  })

  if (error instanceof FunctionsHttpError) {
    if (error.context.status === 401) throw new Error('Sign in again to download an expense report.')
    const body = await error.context.json().catch(() => null)
    if (typeof body?.error === 'string') throw new Error(body.error)
  }
  if (error) throw error
  if (typeof data !== 'string') throw new Error('The report service returned an invalid CSV response.')

  return new Blob([data], { type: 'text/csv;charset=utf-8' })
}

export function getMonthlySpending(month) {
  return readResult(getSupabase().rpc('monthly_spending', { month_start: `${month}-01` }))
}

export async function exportMonthlyExpenses(month) {
  const csv = await readResult(
    getSupabase().functions.invoke('export-expenses', { body: { month } }),
  )
  return new Blob([csv], { type: 'text/csv;charset=utf-8' })
}
