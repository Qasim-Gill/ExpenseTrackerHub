import { createClient } from 'npm:@supabase/supabase-js@2'
import { csvCell } from '../_shared/csv.js'
import { isReportRange } from '../_shared/reportDates.js'

const csvLimit = 500
const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Expose-Headers': 'Content-Disposition',
  'Cache-Control': 'no-store',
}

function fail(error, status) {
  return Response.json({ error }, { status, headers })
}

function publishableKey() {
  return Deno.env.get('APP_PUBLISHABLE_KEY')
    || JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS') ?? '{}').default
    || Deno.env.get('SUPABASE_ANON_KEY')
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers })
  if (request.method !== 'POST') return fail('Use POST to generate a report.', 405)

  const authorization = request.headers.get('Authorization')
  const token = authorization?.match(/^Bearer (\S+)$/i)?.[1]
  if (!token) return fail('Sign in to download an expense report.', 401)

  try {
    const url = Deno.env.get('SUPABASE_URL')
    const key = publishableKey()
    if (!url || !key) return fail('The report service is missing its Supabase configuration.', 500)

    const supabase = createClient(url, key, {
      global: { headers: { Authorization: authorization } },
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    })
    const { data: { user }, error: authError } = await supabase.auth.getUser(token)
    if (authError || !user) return fail('Sign in to download an expense report.', 401)

    const body = await request.json().catch(() => null)
    const start = body?.start_date
    const end = body?.end_date
    if (!isReportRange(start, end)) {
      return fail('Enter valid start and end dates, with the start date on or before the end date.', 400)
    }

    const { data, count, error } = await supabase
      .from('expenses')
      .select('title, amount, expense_date, categories(name)', { count: 'exact' })
      .eq('user_id', user.id)
      .gte('expense_date', start)
      .lte('expense_date', end)
      .order('expense_date')
      .order('id')
      .limit(csvLimit + 1)

    if (error) {
      console.error('Expense report query failed', error.code)
      return fail('Unable to fetch expenses for this report.', 500)
    }
    if (data.length > csvLimit || count > csvLimit) {
      return fail('This report exceeds 500 expenses. Choose a shorter date range.', 413)
    }
    if (count !== data.length) {
      return fail('The Data API did not return all matching expenses. Try a shorter date range.', 500)
    }

    const rows = data.map((expense) => [
      expense.title,
      expense.categories?.name,
      Number(expense.amount).toFixed(2),
      expense.expense_date,
    ].map(csvCell).join(','))
    const csv = ['Title,Category,Amount,Date', ...rows].join('\r\n') + '\r\n'

    return new Response(csv, {
      headers: {
        ...headers,
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="expenses.csv"',
      },
    })
  } catch (error) {
    console.error('Expense report failed', error.name)
    return fail('Unable to generate the expense report.', 500)
  }
})
