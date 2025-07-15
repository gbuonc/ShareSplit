import { Link } from 'react-router-dom'

export function NotFoundPage() {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-gray-100 text-gray-800 p-4">
      <h1 className="text-4xl font-bold mb-4">404 - Not Found</h1>
      <p className="text-lg text-center mb-8">
        The page you are looking for does not exist.
      </p>
      <Link to="/" className="text-blue-500 hover:underline">Return Home</Link>
    </div>
  );
}
