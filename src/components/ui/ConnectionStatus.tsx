interface ConnectionStatusProps {
  isConnected: boolean
  error?: string | null
  className?: string
}

export function ConnectionStatus({ isConnected, error, className = "" }: ConnectionStatusProps) {
  const getStatusColor = () => {
    if (error) return 'bg-red-500'
    if (isConnected) return 'bg-green-500'
    return 'bg-yellow-500'
  }

  const getTitle = () => {
    if (error) return `Real-time sync error: ${error}`
    if (isConnected) return 'Real-time sync active'
    return 'Connecting to real-time sync...'
  }

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <div 
        className={`h-3 w-3 rounded-full ${getStatusColor()} ${!isConnected ? 'animate-pulse' : ''}`}
        title={getTitle()}
      />
      
    </div>
  )
} 