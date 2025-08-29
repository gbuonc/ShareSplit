# Performance Audit Report

This document outlines the findings of a performance audit conducted on the ShareSplit codebase. The audit focused on identifying performance bottlenecks and providing recommendations for optimization.

## Summary

The ShareSplit application is generally well-performant, especially due to the use of Vite for the frontend and Supabase for the backend. However, there are several areas where performance can be improved, particularly in the database and frontend rendering.

## Findings and Recommendations

### 1. Database Performance

- **Finding**: The database schema is missing indexes on foreign key columns, such as `rooms.admin_id`, `groups.room_id`, `participants.room_id`, `participants.group_id`, and `expenses.room_id`. This can lead to slow query performance, especially when joining tables.
- **Risk**: High. As the number of users and expenses grows, the application's performance will degrade significantly.
- **Recommendation**: Add indexes to all foreign key columns. This will significantly improve the performance of `JOIN` operations and other queries that filter on these columns.

  ```sql
  CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_rooms_admin_id ON public.rooms(admin_id);
  CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_groups_room_id  ON public.groups(room_id);
  CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_participants_room_id  ON public.participants(room_id);
  CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_participants_group_id  ON public.participants(group_id);
  CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_expenses_room_id  ON public.expenses(room_id);
  ```



- **Finding**: The database function `get_participant_data` fetches all columns for a given participant. In many cases, only a subset of this data is needed, leading to unnecessary data transfer.
- **Risk**: Medium. This can increase latency and data transfer costs.
- **Recommendation**: Create more specific database functions that return only the required data for a given view. Alternatively, on the client-side, be more specific with the `select()` statement to only fetch the necessary columns.

### 2. Frontend Performance

- **Finding**: The application fetches all expenses for a room at once in `ParticipantRoom.tsx`. For rooms with a large number of expenses, this can lead to a long initial load time and high memory usage.
- **Risk**: Medium. This can result in a poor user experience for users in active rooms.
- **Recommendation**: Implement pagination or infinite scrolling for the expenses list. This will allow the application to fetch and render expenses in smaller chunks, improving the initial load time and reducing memory usage.

- **Finding**: The application does not consistently use `React.memo`, `useCallback`, and `useMemo` to optimize component rendering. This can lead to unnecessary re-renders, especially in components that display large lists of data.
- **Risk**: Medium. This can cause the UI to feel sluggish and unresponsive.
- **Recommendation**: Use `React.memo` to memoize components that are expensive to render and are rendered with the same props. Use `useCallback` to memoize callback functions that are passed to child components, and `useMemo` to memoize expensive calculations.

- **Finding**: The application's bundle size could be optimized. While Vite provides good defaults for code splitting, there may be opportunities to further reduce the bundle size.
- **Risk**: Low. A smaller bundle size can improve the initial load time, especially for users on slow network connections.
- **Recommendation**: Analyze the bundle size using a tool like `rollup-plugin-visualizer`. This will help identify large dependencies and opportunities for code splitting. Consider lazy loading components that are not needed for the initial render.

### 3. Caching

- **Finding**: The application uses Supabase's real-time capabilities to keep data up-to-date. However, there is no client-side caching strategy for data that does not change often, such as user profiles or room details.
- **Risk**: Low. This can lead to unnecessary database queries and increased latency.
- **Recommendation**: Implement a client-side caching strategy using a library like React Query or SWR. This will allow the application to cache data on the client and only fetch it from the server when it becomes stale.
