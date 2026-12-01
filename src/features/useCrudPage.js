import { useEffect, useState } from 'react'

export async function listAll(list) {
  const records = []
  const limit = 100
  for (;;) {
    const page = await list({ offset: records.length, limit })
    if (!page.length) return records
    records.push(...page)
  }
}

export function useCrudPage(load) {
  const [result, setResult] = useState(null)
  const [actionError, setActionError] = useState('')
  const [success, setSuccess] = useState('')
  const [pending, setPending] = useState(false)
  const [revision, setRevision] = useState(0)

  useEffect(() => {
    if (!load) return
    const controller = new AbortController()
    load(controller.signal).then((data) => {
      if (!controller.signal.aborted) setResult({ load, revision, data, error: '' })
    }).catch((error) => {
      if (!controller.signal.aborted) {
        setResult((previous) => ({ load, revision, data: previous?.data ?? null, error: error.message }))
      }
    })
    return () => controller.abort()
  }, [load, revision])

  const loading = !!load && (result?.load !== load || result.revision !== revision)

  function reload() {
    setRevision((current) => current + 1)
  }

  function clearFeedback() {
    setSuccess('')
    setActionError('')
  }

  async function mutate(operation, message, describeError) {
    clearFeedback()
    setPending(true)
    try {
      await operation()
      setSuccess(message)
      reload()
      return true
    } catch (error) {
      setActionError(describeError(error))
      return false
    } finally {
      setPending(false)
    }
  }

  return {
    data: result?.data ?? null,
    loading,
    loadError: loading ? '' : result?.error ?? '',
    actionError, success, pending,
    reload, mutate, clearFeedback, setActionError,
  }
}
