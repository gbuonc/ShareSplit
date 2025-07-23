import type { LucideIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

interface EmptyStateProps {
  icon: LucideIcon
  title: string
  description: string
  actionLabel?: string
  onAction?: () => void
  className?: string
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  actionLabel,
  onAction,
  className
}: EmptyStateProps) {
  return (
    <div className={cn(
      "flex flex-col items-center justify-center text-center p-8",
      className
    )}>
      {/* Large illustration icon */}
      <div className="mb-6">
        <Icon 
          className="h-32 w-32 text-muted-foreground/60" 
          strokeWidth={1}
          absoluteStrokeWidth={true}
        />
      </div>
      
      {/* Title */}
      <h2 className="text-2xl font-semibold mb-3 text-foreground">
        {title}
      </h2>
      
      {/* Description */}
      <p className="text-muted-foreground mb-8 max-w-md">
        {description}
      </p>
      
      {/* Call to action button */}
      {actionLabel && onAction && (
        <Button onClick={onAction} size="lg">
          {actionLabel}
        </Button>
      )}
    </div>
  )
} 