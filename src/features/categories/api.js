import { getSupabase, readResult } from '../../lib/supabase.js'

const categoryFields = 'id, name, created_at'

export function listCategories({ offset = 0, limit = 50 } = {}) {
  return readResult(
    getSupabase().from('categories').select(categoryFields).order('name').range(offset, offset + limit - 1),
  )
}

export function createCategory(name) {
  return readResult(
    getSupabase().from('categories').insert({ name: name.trim() }).select(categoryFields).single(),
  )
}

export function updateCategory(id, name) {
  return readResult(
    getSupabase().from('categories').update({ name: name.trim() }).eq('id', id).select(categoryFields).single(),
  )
}

export function deleteCategory(id) {
  return readResult(
    getSupabase().from('categories').delete().eq('id', id).select('id').single(),
  )
}
