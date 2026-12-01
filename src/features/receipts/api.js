import { getSupabase, readResult } from '../../lib/supabase.js'

const bucket = () => getSupabase().storage.from('receipts')

export async function uploadReceipt(userId, expenseId, file) {
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(-100)
  const path = `${userId}/${expenseId}/${crypto.randomUUID()}-${safeName}`
  await readResult(bucket().upload(path, file))
  return path
}

export async function listReceipts(userId, expenseId, { offset = 0, limit = 50 } = {}) {
  const folder = `${userId}/${expenseId}`
  const files = await readResult(bucket().list(folder, {
    offset,
    limit,
    sortBy: { column: 'name', order: 'asc' },
  }))
  return files.map((file) => ({ ...file, path: `${folder}/${file.name}` }))
}

export function downloadReceipt(path) {
  return readResult(bucket().download(path))
}

export function deleteReceipt(path) {
  return readResult(bucket().remove([path]))
}
