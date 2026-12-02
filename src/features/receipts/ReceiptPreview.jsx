import { useEffect, useState } from 'react'
import { createReceiptSignedUrl } from './api.js'

export default function ReceiptPreview({ expense, close }) {
  const [result, setResult] = useState(null)
  const [revision, setRevision] = useState(0)

  useEffect(() => {
    let active = true
    let expiry
    createReceiptSignedUrl(expense.receipt_path).then((url) => {
      if (!active) return
      setResult({ url })
      expiry = setTimeout(() => setResult({ expired: true }), 60_000)
    }).catch((error) => {
      if (active) setResult({ error: error.message })
    })
    return () => {
      active = false
      clearTimeout(expiry)
    }
  }, [expense.receipt_path, revision])

  function refresh() {
    setResult(null)
    setRevision((current) => current + 1)
  }

  return (
    <section className="panel receipt-preview" aria-labelledby="receipt-preview-heading">
      <h2 id="receipt-preview-heading">Receipt for {expense.title}</h2>
      {!result && <p role="status">Preparing receipt link…</p>}
      {result?.error && <p role="alert">Could not open the receipt. {result.error}</p>}
      {result?.expired && <p role="status">The receipt link expired.</p>}
      {result?.url && <p><a href={result.url} target="_blank" rel="noopener noreferrer">Open receipt in a new tab</a></p>}
      <div className="actions">
        {(result?.error || result?.expired) && <button onClick={refresh}>Generate new link</button>}
        <button onClick={close}>Close receipt</button>
      </div>
    </section>
  )
}
