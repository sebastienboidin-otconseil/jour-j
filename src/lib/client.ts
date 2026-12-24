import { createClient } from '@supabase/supabase-js'
const url = import.meta.env.VITE_SUPABASE_URL as string, cle = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string
/** En mode démo, ce fichier est remplacé par src/demo/client.ts (voir vite.config.ts). */
export const supabase = createClient(url || 'http://localhost', cle || 'manquante')
