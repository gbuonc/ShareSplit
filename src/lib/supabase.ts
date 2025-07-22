import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing Supabase environment variables')
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    storage: window.localStorage,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    flowType: 'pkce',
    debug: false, // Disable debug mode to prevent auth loops
    storageKey: 'supabase.auth.token'
  },
  realtime: {
    params: {
      eventsPerSecond: 10,
    },
  },
})

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string
          email: string | null
          is_admin: boolean | null
        }
        Insert: {
          id: string
          email?: string | null
          is_admin?: boolean | null
        }
        Update: {
          id?: string
          email?: string | null
          is_admin?: boolean | null
        }
      }
      rooms: {
        Row: {
          id: number
          created_at: string | null
          name: string
          admin_id: string | null
        }
        Insert: {
          id?: number
          created_at?: string | null
          name: string
          admin_id?: string | null
        }
        Update: {
          id?: number
          created_at?: string | null
          name?: string
          admin_id?: string | null
        }
      }
      groups: {
        Row: {
          id: number
          name: string
          room_id: number | null
        }
        Insert: {
          id?: number
          name: string
          room_id?: number | null
        }
        Update: {
          id?: number
          name?: string
          room_id?: number | null
        }
      }
      participants: {
        Row: {
          id: number
          created_at: string | null
          name: string
          room_id: number | null
          group_id: number | null
          access_token: string | null
          token_used: boolean | null
        }
        Insert: {
          id?: number
          created_at?: string | null
          name: string
          room_id?: number | null
          group_id?: number | null
          access_token?: string | null
          token_used?: boolean | null
        }
        Update: {
          id?: number
          created_at?: string | null
          name?: string
          room_id?: number | null
          group_id?: number | null
          access_token?: string | null
          token_used?: boolean | null
        }
      }
      expenses: {
        Row: {
          id: number
          created_at: string | null
          description: string
          amount: number
          room_id: number | null
          paid_by_participant_id: number | null
          split_type: string | null
        }
        Insert: {
          id?: number
          created_at?: string | null
          description: string
          amount: number
          room_id?: number | null
          paid_by_participant_id?: number | null
          split_type?: string | null
        }
        Update: {
          id?: number
          created_at?: string | null
          description?: string
          amount?: number
          room_id?: number | null
          paid_by_participant_id?: number | null
          split_type?: string | null
        }
      }
    }
  }
} 