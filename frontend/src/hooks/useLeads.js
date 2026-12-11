'use client'
import { useCallback, useEffect, useState } from 'react'
import { api } from '@/lib/api'

// Loads one page of leads from `path` (e.g. "/leads/mine?page=1"). Reloads when the path changes.
export default function useLeads(path) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  const load = useCallback(() => {
    let cancelled = false
    setLoading(true)
    setError('')
    api(path)
      .then((d) => !cancelled && setData(d))
      .catch((e) => !cancelled && setError(e.message))
      .finally(() => !cancelled && setLoading(false))
    return () => { cancelled = true }
  }, [path])

  useEffect(() => load(), [load])

  return { data, error, loading, reload: load }
}
