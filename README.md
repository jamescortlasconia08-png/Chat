# Relay — Role-Based Web Chat Application

A minimalist, secure, real-time 1:1 private web chat application built with **React (JSX), Vite, Tailwind CSS, React Router DOM, Lucide React, Sonner, and Supabase**.

Only **Admins** can create User accounts (via a Supabase Edge Function using the Service Role Key server-side). **Users** communicate privately only with the **Admin**, while the **Admin** communicates privately with every registered User.

---

## Project Structure

```text
├── .env.example
├── index.html
├── package.json
├── vite.config.ts
├── supabase/
│   ├── config.toml
│   ├── schema.sql                  # Tables, indexes, triggers, RLS policies, Realtime
│   └── functions/
│       └── create-user/
│           └── index.ts            # Secure Admin-only account creation Edge Function
└── src/
    ├── main.jsx
    ├── index.css
    ├── App.jsx                     # Router, Toaster, ProtectedRoute, RoleBasedRoute
    ├── lib/
    │   ├── supabase.js             # Supabase client (anon key only)
    │   └── formatters.js           # Date, avatar, and validation helpers
    ├── context/
    │   └── AuthContext.jsx         # Session, email/username login, profile, logout
    ├── hooks/
    │   ├── useAdminConversations.js # Live user directory, previews, unread counts
    │   ├── useUserConversation.js   # Live private Admin conversation for User role
    │   └── useChatMessages.js       # Live messages, optimistic send, read receipts
    ├── components/
    │   ├── AdminDashboard.jsx
    │   ├── AdminSidebar.jsx
    │   ├── ChatHeader.jsx
    │   ├── ChatWindow.jsx
    │   ├── CreateUserModal.jsx
    │   ├── EmptyChatState.jsx
    │   ├── LoadingSkeleton.jsx
    │   ├── LoginForm.jsx
    │   ├── MessageBubble.jsx
    │   ├── MessageInput.jsx
    │   ├── MessageList.jsx
    │   ├── ProfileMenu.jsx
    │   ├── ProtectedRoute.jsx
    │   ├── RoleBasedRoute.jsx
    │   ├── UserList.jsx
    │   ├── UserListItem.jsx
    │   └── UserSidebar.jsx
    └── pages/
        ├── AdminChatPage.jsx
        ├── AdminDashboardPage.jsx
        ├── AdminLayout.jsx
        ├── LoginPage.jsx
        ├── NotFoundPage.jsx
        └── UserChatPage.jsx
```

---

## Setup Instructions

### 1. Create a Supabase Project

Create a project at [supabase.com](https://supabase.com), then note:
- **Project URL** (`https://<project-ref>.supabase.co`)
- **Anon / Publishable Key**
- **Service Role Key** (for server-side Edge Function secret **only** — never expose in the frontend)

### 2. Apply the Database Schema & RLS Policies

1. Open **Supabase Dashboard → SQL Editor**.
2. Paste and run the full contents of [`supabase/schema.sql`](./supabase/schema.sql).

This creates:
- `public.profiles` (`id`, `full_name`, `email`, `username`, `role`, `created_at`)
- `public.conversations` (`id`, `admin_id`, `user_id UNIQUE`, `created_at`)
- `public.messages` (`id`, `conversation_id`, `sender_id`, `receiver_id`, `content`, `created_at`, `is_read`)
- Indexes on `conversation_id`, `sender_id`, `receiver_id`, `created_at`, and unread queries
- Triggers preventing role escalation, participant tampering, and message content alteration
- Strict Row Level Security policies on all tables
- Realtime publication entries for `messages`, `conversations`, and `profiles`
- `resolve_login_email(p_identifier)` RPC so users can sign in with either email or username without opening `profiles` to anonymous queries

### 3. Create the Initial Admin Account

1. Go to **Supabase Dashboard → Authentication → Users → Add user**.
2. Create your initial Admin user with an email and strong password (check **Auto Confirm User**).
3. Run this query in the **SQL Editor** (replace with your Admin's email):

```sql
UPDATE public.profiles
SET role = 'admin', full_name = 'Workspace Admin'
WHERE lower(email) = lower('admin@yourcompany.com');
```

### 4. Configure Environment Variables

Copy `.env.example` to `.env` (or add these values in your hosting environment / AI Studio Secrets):

```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
```

> Never put `SUPABASE_SERVICE_ROLE_KEY` in `.env` with a `VITE_` prefix or in frontend code.

### 5. Deploy the `create-user` Edge Function

The Admin **Create User** modal invokes the Edge Function at `supabase/functions/create-user/index.ts`. It verifies the caller's JWT and `admin` role server-side, creates the Auth account without logging the Admin out, inserts the profile with `role = 'user'`, and creates the private 1:1 conversation row.

Using the [Supabase CLI](https://supabase.com/docs/guides/cli):

```bash
supabase login
supabase link --project-ref <your-project-ref>

# Set server-side secrets (never exposed to browser)
supabase secrets set SUPABASE_URL=https://<your-project-ref>.supabase.co
supabase secrets set SUPABASE_SERVICE_ROLE_KEY=<your-service-role-key>
# Optional: restrict CORS to your deployed frontend origin
supabase secrets set ALLOWED_ORIGIN=https://your-app-domain.com

# Deploy the function
supabase functions deploy create-user
```

### 6. Run Locally

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
npm run preview
```

---

## Security Highlights

- **Zero public registration**: Accounts can only be provisioned by an authenticated Admin via the `create-user` Edge Function.
- **No frontend service role key**: Only `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are exposed to Vite.
- **Defense-in-depth database security**: RLS policies and `BEFORE INSERT/UPDATE` triggers prevent users from reading other conversations, spoofing `sender_id`, messaging other users, editing message history, or elevating their own `role`.
- **Immutable conversation pairing**: `UNIQUE(user_id)` ensures each User has exactly one private conversation with the Admin.
- **Real-time scoping & cleanup**: Subscriptions are scoped to authorized conversations, deduplicated by message ID, re-synced on reconnect, and removed on component unmount.

---

## Application Routes

| Route | Access | Behavior |
| --- | --- | --- |
| `/` | Public | Redirects to `/admin`, `/chat`, or `/login` |
| `/login` | Public | Email or username sign-in; redirects authenticated users by role |
| `/admin` | Admin only | Dashboard overview, user directory, search, create user modal |
| `/admin/chat/:userId` | Admin only | Full private 1:1 chat with the selected User |
| `/chat` | User only | Private 1:1 chat strictly with the assigned Admin |
| `*` | Any | Minimalist 404 page with role-aware return link |
