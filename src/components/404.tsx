import { Link } from 'react-router-dom'
import { LineSquiggle } from 'lucide-react';

export function NotFoundPage() {
  return (
    <div className="flex flex-col items-center justify-center min-h-full bg-background text-foreground p-4">
      <LineSquiggle className="w-28 h-28" strokeWidth={1} absoluteStrokeWidth={true}/>
      <h1 className="text-xl font-bold mb-4 flex items-center gap-2">
        
        404 - Not Found
      </h1>
      <p className="text-lg text-center mb-8 text-muted-foreground">
        The page you are looking for does not exist.
      </p>
      <Link to="/" className="text-primary hover:underline">Return Home</Link>
    </div>
  );
}
