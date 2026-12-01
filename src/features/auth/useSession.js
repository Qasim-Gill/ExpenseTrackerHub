import { useEffect, useState } from 'react'
import { getSupabase } from '../../lib/supabase.js'

export function useSession() {
  const [session, setSession] = useState(undefined)

  useEffect(() => {
    const { data: { subscription } } = getSupabase().auth.onAuthStateChange(
      (_event, nextSession) => setSession(nextSession),
    )
    return () => subscription.unsubscribe()
  }, [])

  return session
}
