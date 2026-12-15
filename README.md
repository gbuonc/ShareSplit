# ShareSplit - Shared Expenses Made Easy

An effortless, mobile-first Progressive Web App (PWA) that makes shared expenses simple for groups and friends. No accounts needed—participants join with just a link. Built with React and Supabase, this application provides a seamless experience for both administrators and participants.

## 🌟 Features

- **Secure Admin Authentication**: Manage rooms and participants with a secure admin account.
- **Easy Room Management**: Create, organize, and delete expense-sharing rooms.
- **Flexible Participant Management**: Add participants, generate unique access links, and organize them into groups.
- **Real-time Updates**: Expenses and balances are updated in real-time for all participants.
- **Progressive Web App (PWA)**: Install the application on your mobile device or desktop for a native-like experience.
- **Internationalization**: Support for multiple languages.

## 📚 Documentation

- **[Application Architecture](docs/app-architecture.md)**: A high-level overview of the application's architecture.
- **[Developer Guide](docs/developer-guide.md)**: Instructions for setting up the development environment and an overview of the coding conventions.
- **[API Reference](docs/api-reference.md)**: Detailed documentation of the APIs, hooks, and functions used in the application.
- **[Environment Variables](docs/environment-variables.md)**: Local variables, Netlify function configuration, and the GitHub Actions secrets used by the keep-alive.

## 🛠 Technology Stack

- **Frontend**: React, Vite, TypeScript, Tailwind CSS, shadcn/ui
- **Backend**: Supabase (PostgreSQL, Auth, Realtime), kept active on the free plan by a read-only `ping` on a schedule
- **Hosting**: Netlify
- **State Management**: React Context API
- **PWA**: Vite PWA Plugin

## 🚀 Getting Started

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

## 🧪 Testing

To run the test suite, use the following command:

```bash
yarn test
```

## 🤝 Contributing

Contributions are welcome! Please open an issue or submit a pull request.

## 📄 License

This project is licensed under the MIT License.
