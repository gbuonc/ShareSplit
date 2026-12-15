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

## Production keep-alive

The scheduled jobs that keep the free Supabase project active reuse the same Supabase URL and anon key. They do not use the service role key.

### Netlify Functions

`netlify/functions/keep-supabase-alive.js` reads:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

Set both in the Netlify site environment with the **Functions** scope (on the free team the default scope already includes Functions). A missing value fails the scheduled invocation.

### GitHub Actions

`.github/workflows/keep-supabase-alive.yml` reads repository secrets, not the `.env` file:

| Secret name | Value |
|---|---|
| `SUPABASE_URL` | Same value as `VITE_SUPABASE_URL` |
| `SUPABASE_ANON_KEY` | Same value as `VITE_SUPABASE_ANON_KEY` |

Add them under **Repository secrets** at [github.com/gbuonc/ShareSplit/settings/secrets/actions](https://github.com/gbuonc/ShareSplit/settings/secrets/actions). The names are case-sensitive. Environment secrets and organization secrets are not read by this workflow. 