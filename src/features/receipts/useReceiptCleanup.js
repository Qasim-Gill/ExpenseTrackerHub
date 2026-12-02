import { useRef, useState } from 'react'
import { retryReceiptCleanup } from './expenseReceipts.js'

export function useReceiptCleanup(userId) {
  const storageKey = `expensehub:receipt-cleanup:${userId}`
  const [items, setItems] = useState(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(storageKey) ?? '[]')
      return Array.isArray(saved)
        ? saved.filter((item) => typeof item?.expenseId === 'string' && typeof item.path === 'string' && item.path.startsWith(`${userId}/`))
        : []
    } catch {
      return []
    }
  })
  const currentItems = useRef(items)

  function save(next) {
    currentItems.current = next
    try {
      if (next.length) sessionStorage.setItem(storageKey, JSON.stringify(next))
      else sessionStorage.removeItem(storageKey)
    } catch {
      // The retry queue is still available while this page is open.
    }
    setItems(next)
  }

  function remember(cleanup) {
    if (!cleanup?.length) return
    const byPath = new Map([...currentItems.current, ...cleanup].map((item) => [item.path, item]))
    save([...byPath.values()])
  }

  async function retry() {
    const attempted = currentItems.current
    const remaining = await retryReceiptCleanup(attempted)
    const added = currentItems.current.filter((item) => !attempted.includes(item))
    save([...remaining, ...added])
    if (remaining.length) throw new Error('Some receipt files could not be cleaned up. Try again.')
  }

  return { count: items.length, remember, retry }
}
