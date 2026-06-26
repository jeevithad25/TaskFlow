import { createClient } from '@supabase/supabase-js'

const supabaseUrl = 'https://pbkxunnxkarcpjhonipf.supabase.co'
const supabaseKey = 'sb_publishable_XonIArQrykP85igIhvVwow_Bm6tLPQ6'

export const supabase = createClient(supabaseUrl, supabaseKey)
