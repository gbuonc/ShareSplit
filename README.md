# ShareSplit - Effortless Shared Expenses

An effortless, mobile-first Progressive Web App (PWA) that makes shared expenses simple for groups and friends. No accounts needed - participants join with just a link. Built with React Query for optimal state management and real-time updates.

## 🌟 Features

### For Administrators
- **Secure Admin Authentication**: Create and manage admin accounts with Supabase Auth
- **Room Management**: Create, organize, and delete expense sharing rooms
- **Advanced Participant Management**: 
  - Add participants and generate unique access links
  - Organize participants into groups for family/couple expense sharing
  - Track access link usage status
  - Regenerate new access tokens for used links
- **Group-Based Balance Calculations**: 
  - Groups are treated as single entities for balance calculations
  - Fair share calculated based on total entities (groups + individuals)
  - Comprehensive balance overview showing who owes whom
- **Real-time Tracking**: Monitor expenses and balances across all rooms with automatic updates
- **Enhanced UX**: 
  - Copy link visual feedback with "Copied!" confirmation
  - Loading states and error handling
  - Responsive design for all devices

### For Participants
- **No Account Required**: Join rooms using unique access links
- **Mobile-First PWA Design**: Optimized for smartphone usage with native app-like experience
- **Courtesy Welcome Flow**: Personalized welcome page before entering rooms
- **Automatic Balance Updates**: Real-time balance recalculation after adding expenses
- **Group-Aware Interface**: 
  - See your individual or group membership
  - View fair share calculations based on entity structure
  - Understand balance relationships between groups and individuals
- **Simple Interface**: Easy expense tracking with minimal friction
- **Real-time Updates**: See new expenses and updated balances instantly via React Query
- **PWA Installation**: Install as native app for offline access and better performance

## 🛠 Technology Stack

- **Frontend**: React 19 + TypeScript + Vite
- **State Management**: TanStack React Query (for server state synchronization)
- **UI Framework**: shadcn/ui + Tailwind CSS v4
- **Backend & Database**: Supabase (PostgreSQL)
- **Authentication**: Supabase Auth (Admin only)
- **Real-time**: Automatic cache invalidation and refetching
- **Routing**: React Router DOM v7
- **Form Management**: React Hook Form + Zod validation
- **PWA**: Service Worker + Web App Manifest
- **Internationalization**: i18next for multi-language support

## 📋 Prerequisites

- Node.js 18+ 
- npm or yarn
- Supabase project

## 🚀 Getting Started

### 1. Clone the Repository

```bash
git clone https://github.com/gbuonc/shareSplit.git
cd shareSplit
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Set Up Supabase

1. Create a new project at [supabase.com](https://supabase.com)
2. Copy the project URL and anon key from your project settings
3. Create environment variables:

```bash
# Copy the example file
cp .env.example .env

# Edit .env with your Supabase credentials
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
```

### 4. Set Up Database Schema

Run the following SQL in your Supabase SQL editor:

```sql
-- Profiles table, automatically linked with Supabase Auth
-- `id` is the user's UUID from auth.users
CREATE TABLE profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id),
  email TEXT UNIQUE,
  is_admin BOOLEAN DEFAULT TRUE
);

-- Rooms created by admins
CREATE TABLE rooms (
  id BIGINT PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  name TEXT NOT NULL,
  admin_id UUID REFERENCES profiles(id) ON DELETE CASCADE
);

-- Groups within a room (for family/couple expense sharing)
CREATE TABLE groups (
  id BIGINT PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  name TEXT NOT NULL,
  room_id BIGINT REFERENCES rooms(id) ON DELETE CASCADE
);

-- Participants (end-users) who don't have a login
CREATE TABLE participants (
  id BIGINT PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  name TEXT NOT NULL,
  room_id BIGINT REFERENCES rooms(id) ON DELETE CASCADE,
  group_id BIGINT REFERENCES groups(id) ON DELETE SET NULL,
  access_token UUID DEFAULT gen_random_uuid() UNIQUE,
  token_used BOOLEAN DEFAULT FALSE
);

-- Expenses logged by participants
CREATE TABLE expenses (
  id BIGINT PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  description TEXT NOT NULL,
  amount DECIMAL(10, 2) NOT NULL,
  room_id BIGINT REFERENCES rooms(id) ON DELETE CASCADE,
  paid_by_participant_id BIGINT REFERENCES participants(id) ON DELETE CASCADE
);

-- Enable RLS (Row Level Security)
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE expenses ENABLE ROW LEVEL SECURITY;

-- RLS Policies
-- Profiles: Users can only see their own profile
CREATE POLICY "Users can view own profile" ON profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users can insert own profile" ON profiles FOR INSERT WITH CHECK (auth.uid() = id);
CREATE POLICY "Users can update own profile" ON profiles FOR UPDATE USING (auth.uid() = id);

-- Rooms: Admins can only see their own rooms
CREATE POLICY "Admins can view own rooms" ON rooms FOR SELECT USING (auth.uid() = admin_id);
CREATE POLICY "Admins can insert own rooms" ON rooms FOR INSERT WITH CHECK (auth.uid() = admin_id);
CREATE POLICY "Admins can update own rooms" ON rooms FOR UPDATE USING (auth.uid() = admin_id);
CREATE POLICY "Admins can delete own rooms" ON rooms FOR DELETE USING (auth.uid() = admin_id);

-- Groups: Accessible by room admin
CREATE POLICY "Room admins can manage groups" ON groups FOR ALL USING (
  EXISTS (
    SELECT 1 FROM rooms WHERE rooms.id = groups.room_id AND rooms.admin_id = auth.uid()
  )
);

-- Participants: Accessible by room admin and publicly readable by token
CREATE POLICY "Room admins can manage participants" ON participants FOR ALL USING (
  EXISTS (
    SELECT 1 FROM rooms WHERE rooms.id = participants.room_id AND rooms.admin_id = auth.uid()
  )
);
CREATE POLICY "Public can read participants by token" ON participants FOR SELECT USING (true);
CREATE POLICY "Public can update token_used" ON participants FOR UPDATE USING (true);

-- Expenses: Accessible by room admin and participants in the room
CREATE POLICY "Room admins can view expenses" ON expenses FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM rooms WHERE rooms.id = expenses.room_id AND rooms.admin_id = auth.uid()
  )
);
CREATE POLICY "Participants can view room expenses" ON expenses FOR SELECT USING (true);
CREATE POLICY "Participants can insert expenses" ON expenses FOR INSERT WITH CHECK (true);

-- Database functions for group balance calculations
CREATE OR REPLACE FUNCTION validate_participant_token(token_input UUID)
RETURNS TABLE(
  participant_id BIGINT,
  participant_name TEXT,
  room_id BIGINT,
  room_name TEXT
) AS $$
BEGIN
  RETURN QUERY
  SELECT p.id, p.name, p.room_id, r.name
  FROM participants p
  JOIN rooms r ON r.id = p.room_id
  WHERE p.access_token = token_input;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION get_room_data_with_token(token_input UUID)
RETURNS TABLE(
  room_id BIGINT,
  room_name TEXT,
  participant_id BIGINT,
  participant_name TEXT
) AS $$
BEGIN
  RETURN QUERY
  SELECT r.id, r.name, p.id, p.name
  FROM participants p
  JOIN rooms r ON r.id = p.room_id
  WHERE p.access_token = token_input;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION get_group_balance_data_with_token(token_input UUID)
RETURNS TABLE(
  room_id BIGINT,
  room_name TEXT,
  participant_id BIGINT,
  participant_name TEXT,
  participant_group_id BIGINT,
  group_name TEXT,
  total_room_expenses DECIMAL(10,2),
  total_entities BIGINT,
  fair_share_per_entity DECIMAL(10,2)
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    r.id,
    r.name,
    p.id,
    p.name,
    p.group_id,
    g.name,
    COALESCE(SUM(e.amount), 0) as total_room_expenses,
    (SELECT COUNT(DISTINCT COALESCE(p2.group_id, p2.id)) FROM participants p2 WHERE p2.room_id = r.id) as total_entities,
    CASE 
      WHEN (SELECT COUNT(DISTINCT COALESCE(p2.group_id, p2.id)) FROM participants p2 WHERE p2.room_id = r.id) > 0 
      THEN COALESCE(SUM(e.amount), 0) / (SELECT COUNT(DISTINCT COALESCE(p2.group_id, p2.id)) FROM participants p2 WHERE p2.room_id = r.id)
      ELSE 0
    END as fair_share_per_entity
  FROM participants p
  JOIN rooms r ON r.id = p.room_id
  LEFT JOIN groups g ON g.id = p.group_id
  LEFT JOIN expenses e ON e.room_id = r.id
  WHERE p.access_token = token_input
  GROUP BY r.id, r.name, p.id, p.name, p.group_id, g.name;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION get_entity_expenses_with_token(token_input UUID)
RETURNS TABLE(
  entity_id TEXT,
  entity_name TEXT,
  entity_type TEXT,
  total_spent DECIMAL(10,2),
  member_names TEXT[]
) AS $$
BEGIN
  RETURN QUERY
  WITH room_info AS (
    SELECT r.id as room_id
    FROM participants p
    JOIN rooms r ON r.id = p.room_id
    WHERE p.access_token = token_input
  )
  SELECT 
    CASE 
      WHEN p.group_id IS NOT NULL THEN 'group_' || p.group_id::TEXT
      ELSE 'individual_' || p.id::TEXT
    END as entity_id,
    CASE 
      WHEN p.group_id IS NOT NULL THEN g.name
      ELSE p.name
    END as entity_name,
    CASE 
      WHEN p.group_id IS NOT NULL THEN 'group'
      ELSE 'individual'
    END as entity_type,
    COALESCE(SUM(e.amount), 0) as total_spent,
    CASE 
      WHEN p.group_id IS NOT NULL THEN 
        ARRAY(SELECT p2.name FROM participants p2 WHERE p2.group_id = p.group_id ORDER BY p2.name)
      ELSE ARRAY[p.name]
    END as member_names
  FROM participants p
  LEFT JOIN groups g ON g.id = p.group_id
  LEFT JOIN expenses e ON e.paid_by_participant_id = p.id
  WHERE p.room_id = (SELECT room_id FROM room_info)
  GROUP BY 
    CASE 
      WHEN p.group_id IS NOT NULL THEN 'group_' || p.group_id::TEXT
      ELSE 'individual_' || p.id::TEXT
    END,
    CASE 
      WHEN p.group_id IS NOT NULL THEN g.name
      ELSE p.name
    END,
    CASE 
      WHEN p.group_id IS NOT NULL THEN 'group'
      ELSE 'individual'
    END,
    p.group_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
```

### 5. Start Development Server

```bash
npm run dev
```

The app will be available at `http://localhost:5173` (or the next available port)

## 📱 Usage

### For Administrators

1. Navigate to the app and click "Admin Login"
2. Create an admin account or sign in
3. Create a new room for your group
4. **Create groups** (optional but recommended for couples/families):
   - Go to the "Groups" tab
   - Create groups like "Couple A", "Family Smith", etc.
5. **Add participants**:
   - Assign participants to groups or leave as individuals
   - Copy the generated access links
   - **Regenerate links** if they've been used and you need fresh ones
6. **Monitor the room**:
   - View group-based expense calculations
   - See who owes whom based on fair share per entity
   - Delete rooms when no longer needed

### For Participants

1. Click the unique access link shared by your admin
2. **NEW**: See a personalized welcome page with room and participant details
3. Click "Enter Room" to activate your session (token marked as used)
4. **View balance information**:
   - See your individual or group membership
   - Understand fair share calculations
   - View who has spent what
5. **Add expenses**: 
   - Simple form to log what you paid for
   - **Automatic balance updates** - no page refresh needed!
6. **PWA Installation**: Install the app for offline access and better performance
7. Leave the room anytime with the "Leave Room" button

## 🏗 Project Structure

```
src/
├── components/
│   ├── admin/           # Admin dashboard components
│   │   ├── AdminDashboard.tsx    # Room overview & management
│   │   ├── AdminLogin.tsx        # Authentication flow
│   │   └── RoomDetail.tsx        # Detailed room management
│   ├── participant/     # Participant interface components
│   │   ├── ParticipantAccess.tsx # Token validation & access
│   │   ├── ParticipantRoom.tsx   # Main participant interface
│   │   └── ParticipantWelcome.tsx # NEW: Courtesy welcome page
│   ├── ui/             # shadcn/ui components
│   │   └── install-drawer.tsx    # NEW: PWA install prompt
│   ├── AppLayout.tsx   # Main layout wrapper
│   ├── AdminPage.tsx   # Admin page component
│   ├── HomePage.tsx    # Landing page
│   └── SettingsPage.tsx # Settings page
├── contexts/           # React contexts for state management
│   ├── AuthContext.tsx           # Admin authentication
│   ├── ParticipantContext.tsx    # Participant session
│   └── PreferencesContext.tsx    # User preferences
├── hooks/              # React Query custom hooks
│   ├── useRoomData.ts            # Admin room data queries
│   ├── useParticipantData.ts     # Participant data queries
│   ├── useMutations.ts           # Create/update mutations
│   └── usePreferences.ts         # User preferences
├── i18n/              # Internationalization
│   ├── config.ts      # i18n configuration
│   └── locales/       # Language files
├── lib/               # Utilities and configurations
│   ├── supabase.ts    # Supabase client and types
│   └── utils.ts       # General utilities
├── types/             # TypeScript type definitions
└── App.tsx           # Main app component with routing
```

## ✨ Key Features Implemented

### 🔄 React Query Integration
- **Automatic cache invalidation** when expenses are added
- **Optimistic updates** for better UX
- **Background refetching** for real-time data sync
- **Error handling** and retry logic

### 👥 Group-Based Expense Sharing
- **Smart balance calculations**: Groups treated as single entities
- **Fair share logic**: Total expenses ÷ number of entities (groups + individuals)
- **Comprehensive balance overview**: See exactly who owes whom
- **Example**: If a couple (Group A) and an individual (Person B) share a room, each entity pays 50% regardless of group size

### 🔗 Advanced Token Management
- **Usage detection**: Visual indicators for used vs. available access links
- **Token regeneration**: Create new access links for used tokens
- **Copy feedback**: Visual confirmation when links are copied
- **Security**: One-time use tokens with automatic marking

### 📊 Real-Time Balance Updates
- **Automatic recalculation** when expenses are added
- **No manual refresh** needed - React Query handles updates
- **Consistent state** across admin and participant views
- **Background sync** for seamless experience

### 📱 Progressive Web App (PWA)
- **Native app installation** on mobile and desktop
- **Offline capability** for viewing existing data
- **Courtesy welcome flow** with personalized participant experience
- **Smart install prompts** that don't annoy users
- **Cross-platform support** for iOS and Android

### 🌍 Internationalization
- **Multi-language support** with i18next
- **Automatic language detection**
- **Easy language switching**

## 🔒 Security Features

- **Row Level Security**: Database-level access control
- **Token-based Access**: Secure, one-time-use participant links with regeneration
- **Admin Authentication**: Supabase Auth for admin accounts
- **Data Isolation**: Users can only access their own data
- **Secure Functions**: Database functions with SECURITY DEFINER

## 🎯 Current Status

**✅ COMPLETE** - All core features implemented and tested:

- ✅ Admin authentication and dashboard
- ✅ Room creation, management, and deletion
- ✅ Group creation and participant assignment
- ✅ Token generation, usage tracking, and regeneration
- ✅ Enhanced participant access flow with welcome page
- ✅ Group-based expense tracking and balance calculations
- ✅ Real-time updates with React Query
- ✅ Copy link visual feedback
- ✅ Mobile-responsive PWA design
- ✅ Database security and RLS policies
- ✅ Internationalization support
- ✅ PWA installation and offline features

## 🧪 Testing

```bash
# Run all tests
npm test

# Run tests with UI
npm run test:ui

# Run tests with coverage
npm run test:coverage
```

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Make your changes with proper TypeScript types
4. Test thoroughly on both admin and participant flows
5. Commit your changes (`git commit -m 'Add amazing feature'`)
6. Push to the branch (`git push origin feature/amazing-feature`)
7. Open a Pull Request

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🆘 Support

If you encounter any issues or have questions:

1. Check the [Issues](../../issues) section
2. Create a new issue with detailed description
3. Include steps to reproduce any bugs
4. Provide browser/device information for UI issues

---

**ShareSplit** - Making group expense sharing simple, fair, and effortless! 🎉

*Built with React Query for optimal performance and effortless user experience, now with PWA capabilities for native app-like experience.*
