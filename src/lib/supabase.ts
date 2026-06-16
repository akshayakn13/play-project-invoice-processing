import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

// We use the service role key for backend operations to bypass RLS.
export const supabaseAdmin = createClient(supabaseUrl, supabaseServiceRoleKey);
