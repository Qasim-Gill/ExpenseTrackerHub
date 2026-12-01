import { createClient } from 'npm:@supabase/supabase-js@2'

const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Cache-Control': 'no-store',
}

function fail(message, status) {
  return Response.json({ error: message }, { status, headers })
}

function csvCell(value) {
  const text = String(value ?? '')
  // Keep user-entered text from being evaluated as a spreadsheet formula.
  const escaped = /^[\t\r\n]|^\s*[=+\-@＝＋－＠]/u.test(text) ? `'${text}` : text
  return `"${escaped.replaceAll('"', '""')}"`
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers })
  if (request.method !== 'POST') return fail('Use POST.', 405)

  const authorization = request.headers.get('Authorization')
  const token = authorization?.match(/^Bearer (\S+)$/i)?.[1]
  if (!token) return fail('Sign in to export your expenses.', 401)

  const url = Deno.env.get('SUPABASE_URL')
  const keys = JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS') ?? '{}')
  const key = keys.default || Deno.env.get('SUPABASE_ANON_KEY')
  if (!url || !key) return fail('Supabase environment is missing.', 500)

  const supabase = createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
    global: { headers: { Authorization: authorization } },
  })
  const { data: { user }, error: authError } = await supabase.auth.getUser(token)
  if (authError || !user) return fail('Sign in to export your expenses.', 401)

  const body = await request.json().catch(() => null)
  const month = body?.month
  if (typeof month !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month) || month.startsWith('0000')) {
    return fail('Provide a month in YYYY-MM format.', 400)
  }

  const [year, monthNumber] = month.split('-').map(Number)
  const endYear = String(year + (monthNumber === 12 ? 1 : 0)).padStart(4, '0')
  const endMonth = String(monthNumber === 12 ? 1 : monthNumber + 1).padStart(2, '0')
  const start = `${month}-01`
  const end = `${endYear}-${endMonth}-01`

  // Page by ID to avoid silently truncating exports at the API row limit.
  const expenses = []
  let lastId
  for (;;) {
    let query = supabase
      .from('expenses')
      .select('id, expense_date, title, amount, description, categories(name)')
      .eq('user_id', user.id)
      .gte('expense_date', start)
      .lt('expense_date', end)
      .order('id')
      .limit(500)
    if (lastId) query = query.gt('id', lastId)

    const { data, error } = await query
    if (error) {
      console.error('Expense export query failed', error.code)
      return fail('Unable to export expenses.', 500)
    }
    if (!data.length) break
    expenses.push(...data)
    lastId = data.at(-1).id
  }

  expenses.sort((first, second) => first.expense_date.localeCompare(second.expense_date))
  const rows = expenses.map((expense) => [
    expense.expense_date,
    Number(expense.amount).toFixed(2),
    expense.categories?.name ?? '',
    expense.description,
    expense.title,
  ].map(csvCell).join(','))
  const csv = ['date,amount,category,description,title', ...rows].join('\r\n') + '\r\n'

  return new Response(csv, {
    headers: {
      ...headers,
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="expenses-${month}.csv"`,
    },
  })
})
