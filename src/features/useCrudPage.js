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
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [actionError, setActionError] = useState('')
  const [success, setSuccess] = useState('')
  const [pending, setPending] = useState(false)
  const [revision, setRevision] = useState(0)

  useEffect(() => {
    let active = true
    load().then((result) => {
      if (active) setData(result)
    }).catch((error) => {
      if (active) setLoadError(error.message)
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => { active = false }
  }, [load, revision])

  function reload() {
    setLoadError('')
    setLoading(true)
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
    data, loading, loadError, actionError, success, pending,
    reload, mutate, clearFeedback, setActionError,
  }
}
