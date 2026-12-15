# Developer Guide

This guide provides instructions for setting up the development environment, as well as an overview of the coding conventions and component library used in this project.

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/en/) (v18 or higher)
- [Yarn](https://yarnpkg.com/)
- A [Supabase](https://supabase.com/) account

### Installation

1. **Clone the repository:**

   ```bash
   git clone <repository-url>
   cd share-split
   ```

2. **Install dependencies:**

   ```bash
   yarn install
   ```

3. **Set up environment variables:**

   Create a `.env` file by copying the example file:

   ```bash
   cp .env.example .env
   ```

   Then, add your Supabase project URL and anon key to the `.env` file. You can find these in your Supabase project settings under **API**.

   ```
   VITE_SUPABASE_URL=your_supabase_project_url_here
   VITE_SUPABASE_ANON_KEY=your_supabase_anon_key_here
   ```

4. **Run the development server:**

   ```bash
   yarn dev
   ```

   The application will be available at `https://localhost:5173`.

## Coding Conventions

- **Language**: We use TypeScript for all new code.
- **Formatting**: Code is formatted with Prettier, which is configured to run on save.
- **Linting**: ESLint is used to enforce code quality and consistency. You can run the linter with `yarn lint`.
- **Naming**: 
  - Components should be named in `PascalCase` (e.g., `MyComponent`).
  - Files should be named in `kebab-case` (e.g., `my-component.tsx`).
  - Hooks should be prefixed with `use` (e.g., `useAuth`).

## Component Library

The UI is built with a combination of custom components and components from the [shadcn/ui](https://ui.shadcn.com/) library. All components are located in `src/components`.

- **`src/components/ui`**: Contains the base UI components from `shadcn/ui`.
- **`src/components/admin`**: Components specific to the admin dashboard.
- **`src/components/participant`**: Components for the participant view.

When creating new components, please follow the existing structure and conventions.

## Production keep-alive

The Supabase project is on the free plan. Supabase pauses a free project that does not receive enough database requests over a 7-day window. A few requests each day is the level their guide describes as typically enough. The paid plan is the only option they document as excluded from that pause.

Two schedulers call `POST /rest/v1/rpc/ping` with the anon key. `public.ping()` runs `SELECT now()` and returns `{ "status": "alive", "timestamp": "<server time>" }`. It does not insert or update rooms, expenses, or participants. A non-2xx response fails the job.

| Scheduler | When (UTC) | Where |
|---|---|---|
| Netlify scheduled function | 08:00, 14:00, 20:00 | `netlify/functions/keep-supabase-alive.js` |
| GitHub Actions | 11:00, and on manual dispatch | `.github/workflows/keep-supabase-alive.yml` |

The Netlify schedule runs only on the published production deploy ([sharesplit.netlify.app](https://sharesplit.netlify.app)). The function reads `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` from the Netlify environment. The GitHub workflow reads the repository secrets `SUPABASE_URL` and `SUPABASE_ANON_KEY`. See [Environment Variables](environment-variables.md).

To check the GitHub job without waiting for 11:00 UTC, open Actions and run **Keep Supabase alive** with **Run workflow**. The log should contain `"status": "alive"`.

`netlify link` writes `.netlify/state.json`. That directory is listed in `.gitignore` and must stay uncommitted.
