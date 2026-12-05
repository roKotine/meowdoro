import { createClient } from '@supabase/supabase-js'

// These two values are PUBLIC by design (they ship to every browser).
// Security comes from the database rules in supabase/migrations, not from
// hiding these. NEVER put the secret / service_role key in this project.
const SUPABASE_URL = 'https://zqolrdtgqqgkighhijga.supabase.co'
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_6TP5H1XpgU2yhUiGO4ItYQ_OfNax54V'

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true },
})
