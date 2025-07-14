import React from 'react';

export function ComingSoonPage() {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-gray-100 text-gray-800 p-4">
      <h1 className="text-4xl font-bold mb-4">Coming Soon!</h1>
      <p className="text-lg text-center mb-8">
        This feature is currently under development for desktop.
        <br />
        Please access the application on a mobile device for the full experience.
      </p>
      <img
        src="/vite.svg" // Using an existing asset as a placeholder
        alt="Coming Soon"
        className="w-32 h-32 animate-bounce"
      />
    </div>
  );
}
