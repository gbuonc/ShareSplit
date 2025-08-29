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
