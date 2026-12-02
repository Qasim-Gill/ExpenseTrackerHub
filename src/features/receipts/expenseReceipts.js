import { getSupabase, readResult } from '../../lib/supabase.js'
import { deleteExpense, getExpenseReceipt, updateExpenseReceipt } from '../expenses/api.js'
import { deleteReceipt, prepareReceiptUpload } from './api.js'

export async function retryReceiptCleanup(items) {
  const results = await Promise.all(items.map(async (item) => {
    const [, expenseFolder, filename, extra] = item.path.split('/')
    if (expenseFolder !== item.expenseId || !filename || extra !== undefined) return null
    try {
      const current = await getExpenseReceipt(item.expenseId)
      // A lost response can leave this file attached. Keep anything the row still references.
      if (current?.receipt_path !== item.path) await deleteReceipt(item.path)
      return null
    } catch {
      return item
    }
  }))
  return results.filter(Boolean)
}

function cleanUp(expenseId, ...paths) {
  return retryReceiptCleanup(paths.filter(Boolean).map((path) => ({ expenseId, path })))
}

async function confirmChange(expenseId, operation, isCommitted) {
  try {
    await operation()
  } catch (error) {
    // The database may have committed the change even if the response was lost.
    const current = await getExpenseReceipt(expenseId).catch(() => undefined)
    if (current === undefined || !isCommitted(current)) throw error
  }
}

async function recoverCleanup(expenseId, paths, error) {
  const cleanup = await cleanUp(expenseId, ...paths)
  throw Object.assign(new Error(error.message, { cause: error }), { code: error.code, cleanup })
}

export async function attachExpenseReceipt(expenseId, previousPath, file) {
  const { user } = await readResult(getSupabase().auth.getUser())
  if (!user) throw new Error('Sign in to attach a receipt.')
  const { path, upload } = prepareReceiptUpload(user.id, expenseId, file)

  try {
    await upload()
    await confirmChange(
      expenseId,
      () => updateExpenseReceipt(expenseId, previousPath, path),
      (current) => current?.receipt_path === path,
    )
  } catch (error) {
    await recoverCleanup(expenseId, [path, previousPath], error)
  }
  return cleanUp(expenseId, previousPath)
}

export async function removeExpenseReceipt(expenseId, path) {
  try {
    await confirmChange(
      expenseId,
      () => updateExpenseReceipt(expenseId, path, null),
      (current) => current?.receipt_path === null,
    )
  } catch (error) {
    await recoverCleanup(expenseId, [path], error)
  }
  return cleanUp(expenseId, path)
}

export async function deleteExpenseWithReceipt(expenseId, path) {
  try {
    await confirmChange(expenseId, () => deleteExpense(expenseId, path), (current) => current === null)
  } catch (error) {
    await recoverCleanup(expenseId, [path], error)
  }
  return cleanUp(expenseId, path)
}
