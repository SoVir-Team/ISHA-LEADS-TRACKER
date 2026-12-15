'use client'
import { useCallback, useEffect, useState } from 'react'
import { api } from '@/lib/api'

// Loads one page of leads from `path` (e.g. "/leads/mine?page=1"). Reloads when the path changes.
export default function useLeads(path) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [denied, setDenied] = useState(false) // the server says this account may not see this list

  const load = useCallback(() => {
    let cancelled = false
    setLoading(true)
    setError('')
    setDenied(false)
    api(path)
      .then((d) => !cancelled && setData(d))
      .catch((e) => { if (!cancelled) { setError(e.message); setDenied(e.status === 403) } })
      .finally(() => !cancelled && setLoading(false))
    return () => { cancelled = true }
  }, [path])

  useEffect(() => load(), [load])

  return { data, error, loading, denied, reload: load }
}
