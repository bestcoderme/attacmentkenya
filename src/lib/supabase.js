import { createClient } from '@supabase/supabase-js'
import { auth } from './firebase'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

if (!supabaseUrl || !supabaseKey) {
  console.warn('Supabase configuration is incomplete. Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to .env.local.')
}

export const supabase = createClient(
  supabaseUrl || 'https://cmkrpouruqkugxguewdf.supabase.co',
  supabaseKey || 'missing-publishable-key',
  {
    accessToken: async () => {
      return (await auth.currentUser?.getIdToken()) ?? null
    },
  },
)
