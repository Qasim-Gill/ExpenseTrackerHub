export function currentMonth() {
  const today = new Date()
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`
}

export function getMonthRange(month) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month) || month.startsWith('0000')) {
    throw new Error('Enter a month in YYYY-MM format.')
  }

  const [year, monthNumber] = month.split('-').map(Number)
  const lastDay = new Date(2000, 0, 1)
  lastDay.setFullYear(year, monthNumber, 0)
  return { start: `${month}-01`, end: `${month}-${lastDay.getDate()}` }
}
