import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import type { User, Session, AuthError } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'
import { AuthContext, type AuthContextType } from './auth'

interface AuthProviderProps {
  children: ReactNode
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<User | null>(null)
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // Get initial session
    const getSession = async () => {
      try {
        // First try to recover session from storage
        const { data: { session: storedSession } } = await supabase.auth.getSession()
        
        if (storedSession) {
          // Validate the session
          const { data: { user: currentUser }, error } = await supabase.auth.getUser()
          
          if (!error && currentUser) {
            setSession(storedSession)
            setUser(currentUser)
          } else {
            // If session is invalid, try to refresh it
            const { data: { session: refreshedSession }, error: refreshError } = 
              await supabase.auth.refreshSession()
            
            if (!refreshError && refreshedSession) {
              setSession(refreshedSession)
              setUser(refreshedSession.user)
            } else {
              // If refresh fails, clear the session
              await supabase.auth.signOut()
              setSession(null)
              setUser(null)
            }
          }
        }
      } catch (error) {
        console.error('Error recovering session:', error)
        // On error, ensure we're in a clean state
        setSession(null)
        setUser(null)
      } finally {
        setLoading(false)
      }
    }

    getSession()

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
          setSession(session)
          setUser(session?.user ?? null)
        } else if (event === 'SIGNED_OUT') {
          setSession(null)
          setUser(null)
        }
        setLoading(false)
      }
    )

    return () => subscription.unsubscribe()
  }, [])

  const signIn = async (email: string, password: string) => {
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      })
      return { error }
    } catch (error) {
      console.error('Error during sign in:', error)
      return { error: error as AuthError }
    }
  }

  const signUp = async (email: string, password: string) => {
    try {
      const { error } = await supabase.auth.signUp({
        email,
        password,
      })
      return { error }
    } catch (error) {
      console.error('Error during sign up:', error)
      return { error: error as AuthError }
    }
  }

  const signOut = async () => {
    try {
      await supabase.auth.signOut()
      // Clear any additional auth-related state here if needed
    } catch (error) {
      console.error('Error during sign out:', error)
    }
  }

  const value: AuthContextType = {
    user,
    session,
    loading,
    signIn,
    signUp,
    signOut,
  }

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  )
} 