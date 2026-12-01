import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

export const supabase = url && publishableKey ? createClient(url, publishableKey) : null

export function getSupabase() {
  if (!supabase) {
    throw new Error('Set the Supabase project URL and publishable key in .env.local.')
  }
  return supabase
}

export async function readResult(request) {
  const { data, error } = await request
  if (error) throw error
  return data
}
