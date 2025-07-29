import { useState, useEffect, useCallback } from 'react'
import { savePageState, loadPageState } from '@/lib/storage'

interface CollapsibleStates {
  balancesOpen: boolean
  expensesOpen: boolean
}

const DEFAULT_STATES: CollapsibleStates = {
  balancesOpen: true,
  expensesOpen: true
}

export function useCollapsibleState() {
  const [states, setStates] = useState<CollapsibleStates>(DEFAULT_STATES)
  const [loading, setLoading] = useState(true)

  // Load states from storage on mount
  useEffect(() => {
    const loadStates = async () => {
      try {
        const pageState = await loadPageState()
        if (pageState?.data?.collapsibleStates) {
          setStates({
            ...DEFAULT_STATES,
            ...pageState.data.collapsibleStates as CollapsibleStates
          })
        }
      } catch (error) {
        console.error('Error loading collapsible states:', error)
      } finally {
        setLoading(false)
      }
    }

    loadStates()
  }, [])

  // Save states to storage
  const updateStates = useCallback(async (updates: Partial<CollapsibleStates>) => {
    try {
      const newStates = { ...states, ...updates }
      setStates(newStates)
      
      // Save to IndexedDB
      await savePageState('/room', {
        collapsibleStates: newStates
      })
    } catch (error) {
      console.error('Error saving collapsible states:', error)
    }
  }, [states])

  // Individual state setters
  const setBalancesOpen = useCallback((open: boolean) => {
    updateStates({ balancesOpen: open })
  }, [updateStates])

  const setExpensesOpen = useCallback((open: boolean) => {
    updateStates({ expensesOpen: open })
  }, [updateStates])

  return {
    states,
    loading,
    setBalancesOpen,
    setExpensesOpen,
    updateStates
  }
} 