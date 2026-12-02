export function csvCell(value) {
  const text = String(value ?? '')
  // Keep user-entered text from being evaluated as a spreadsheet formula.
  const escaped = /^[\t\r\n]|^\s*[=+\-@＝＋－＠]/u.test(text) ? `'${text}` : text
  return `"${escaped.replaceAll('"', '""')}"`
}
