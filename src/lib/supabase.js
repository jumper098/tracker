import { createClient } from '@supabase/supabase-js'

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_KEY

export const db = createClient(SUPABASE_URL, SUPABASE_KEY)

// Supabase liefert pro Abfrage hoechstens 1000 Zeilen. fetchAll holt seitenweise alles.
// build(q) bekommt die Abfrage und haengt Filter/Sortierung an; ein eindeutiges Sortierfeld (id) haelt die Seiten stabil.
export async function fetchAll(table, columns, build = q => q, pageSize = 1000) {
  const rows = []
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await build(db.from(table).select(columns)).order('id', { ascending: true }).range(from, from + pageSize - 1)
    if (error) return { data: null, error }
    rows.push(...(data || []))
    if (!data || data.length < pageSize) return { data: rows, error: null }
  }
}
