import { getSupabase, readResult } from '../../lib/supabase.js'

const bucket = () => getSupabase().storage.from('receipts')
const maxReceiptBytes = 5 * 1024 * 1024
const receiptExtensions = new Map([
  ['image/jpeg', 'jpg'],
  ['image/png', 'png'],
  ['application/pdf', 'pdf'],
])

export const receiptAccept = [...receiptExtensions.keys()].join(',')

export function validateReceipt(file) {
  const extension = receiptExtensions.get(file?.type)
  if (!extension) throw new Error('Choose a JPEG, PNG, or PDF receipt.')
  if (file.size > maxReceiptBytes) throw new Error('Receipt files must be 5 MiB or smaller.')
  return extension
}

export function prepareReceiptUpload(userId, expenseId, file) {
  const extension = validateReceipt(file)
  const path = `${userId}/${expenseId}/${crypto.randomUUID()}.${extension}`
  return { path, upload: () => readResult(bucket().upload(path, file, { upsert: false })) }
}

export async function uploadReceipt(userId, expenseId, file) {
  const upload = prepareReceiptUpload(userId, expenseId, file)
  await upload.upload()
  return upload.path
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

export async function createReceiptSignedUrl(path) {
  const { signedUrl } = await readResult(bucket().createSignedUrl(path, 60))
  return signedUrl
}

export function deleteReceipt(path) {
  return readResult(bucket().remove([path]))
}
