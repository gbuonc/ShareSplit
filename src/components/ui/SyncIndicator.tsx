import { useEffect, useState } from 'react'
import { useIsFetching } from '@tanstack/react-query'

interface SyncIndicatorProps {
  className?: string
}

export function SyncIndicator({ className = "" }: SyncIndicatorProps) {
  const isFetching = useIsFetching()
  const [showSynced, setShowSynced] = useState(false)
  const [lastFetchTime, setLastFetchTime] = useState<number>(0)

  useEffect(() => {
    if (isFetching > 0) {
      // Clear any existing "synced" state when fetching starts
      setShowSynced(false)
    } else if (isFetching === 0 && lastFetchTime > 0) {
      // Show "synced" indicator briefly when fetching completes
      setShowSynced(true)
      const timer = setTimeout(() => setShowSynced(false), 2000) // Show for 2 seconds
      return () => clearTimeout(timer)
    }
    
    if (isFetching > 0) {
      setLastFetchTime(Date.now())
    }
  }, [isFetching, lastFetchTime])

  // Don't show anything if we haven't fetched yet or if nothing is happening
  if (!showSynced && isFetching === 0) return null

  return (
    <div className={`flex items-center gap-2 text-sm ${className}`}>
      {isFetching > 0 ? (
        <>
          <div className="h-2 w-2 bg-blue-500 rounded-full animate-pulse" />
          <span className="text-blue-600">Syncing...</span>
        </>
      ) : showSynced ? (
        <>
          <div className="h-2 w-2 bg-green-500 rounded-full" />
          <span className="text-green-600">Synced</span>
        </>
      ) : null}
    </div>
  )
} 