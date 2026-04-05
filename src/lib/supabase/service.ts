import { createClient } from '@supabase/supabase-js'
import type { Database } from '@/types/supabase'

// Service role client — bypasses RLS, for background jobs only.
// Never expose to the browser.
export function createServiceClient() {
  return createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  )
}
