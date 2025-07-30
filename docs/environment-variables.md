# Environment Variables

This document describes the environment variables used in the ShareSplit application.

## Required Variables

### Supabase Configuration
- `VITE_SUPABASE_URL`: Your Supabase project URL
- `VITE_SUPABASE_ANON_KEY`: Your Supabase anonymous key

### App Configuration
- `VITE_APP_URL`: The public URL of your application (used in share messages)

## Example .env file

Create a `.env` file in the root directory with the following variables:

```env
# Supabase Configuration
VITE_SUPABASE_URL=your-supabase-url
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key

# App Configuration
VITE_APP_URL=https://your-app-domain.com
```

## Usage

The `VITE_APP_URL` variable is used in the share functionality to provide users with the correct app URL in share messages. If not set, it defaults to `window.location.origin`. 