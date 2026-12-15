# API Reference

This document provides a detailed reference for the APIs, hooks, and functions used in the ShareSplit application.

## Backend API (Supabase)

The backend is provided by Supabase, which auto-generates a RESTful API from the database schema. The following custom database functions are also available:

- **`validate_participant_token(p_access_token TEXT)`**: Validates a participant's access token.
- **`get_room_data_with_token(p_access_token TEXT)`**: Retrieves room data for a given access token.
- **`get_group_balance_data_with_token(p_access_token TEXT)`**: Retrieves group balance data.
- **`get_entity_expenses_with_token(p_access_token TEXT, entity_type TEXT, entity_id BIGINT)`**: Retrieves expenses for a specific entity (room or group).
- **`get_participant_data(p_participant_id_to_fetch BIGINT)`**: Retrieves data for a specific participant.
- **`ping()`**: Returns `{ "status": "alive", "timestamp": "<timestamptz>" }`. It only reads `now()`. `anon` and `authenticated` can execute it. The production keep-alive jobs call it at `POST /rest/v1/rpc/ping`. See the [Developer Guide](developer-guide.md#production-keep-alive).

For more information on the auto-generated API, please refer to the [Supabase documentation](https://supabase.com/docs/guides/api).

## Frontend

### Hooks (`src/hooks`)

- **`useAuth()`**: Provides access to the authentication state and functions from `AuthContext`.
- **`useCollapsibleState()`**: Manages the state of collapsible UI elements.
- **`useLanguage()`**: Provides the current language and a function to change it.
- **`useMutations()`**: A collection of functions for performing data mutations (e.g., adding, updating, deleting data).
- **`useParticipantData()`**: Fetches and manages data for a participant.
- **`usePreferences()`**: Provides access to user preferences from `PreferencesContext`.
- **`useRealtimeSync()`**: Manages real-time data synchronization with Supabase.
- **`useRoomData()`**: Fetches and manages data for a room.
- **`useStorage()`**: A hook for interacting with the browser's local storage.
- **`useTheme()`**: Provides access to the current theme and a function to change it.
- **`useThemeContext()`**: A hook for accessing the `ThemeContext`.

### Contexts (`src/contexts`)

- **`AuthContext`**: Manages user authentication state, including the user object and session.
- **`ParticipantContext`**: Manages the state of the current participant, including their ID, name, and accessed rooms.
- **`PreferencesContext`**: Stores user preferences, such as language and theme.
- **`ThemeContext`**: Manages the application's theme (e.g., light, dark).

### Library Functions (`src/lib`)

- **`device.ts`**: Contains utility functions for detecting device information, such as the operating system and browser.
- **`storage.ts`**: Provides a simple API for interacting with local storage.
- **`supabase.ts`**: Initializes the Supabase client and exports it for use throughout the application.
- **`utils.ts`**: Contains utility functions used throughout the application, including the `cn` function for merging Tailwind CSS classes.
