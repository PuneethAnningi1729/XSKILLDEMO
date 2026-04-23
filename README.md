# XSKILLDEMO

This is the XSkill demo project.

XSkill is a modern peer-to-peer skill-swapping platform designed to connect people who want to learn new skills with those who can teach them. It features a complete interactive ecosystem including skill-matching, real-time messaging, video sessions, and an automated credit economy.

## Features

- **Authentication**: Secure login, signup, and profile management using Supabase Auth.
- **Skill Discovery**: A Tinder-style swiping interface to find and match with peers based on complementary skills.
- **Real-Time Messaging**: Chat system for matched users to communicate and coordinate.
- **Video Sessions**: Integrated video conferencing via Jitsi for conducting remote skill-swap sessions.
- **Credit Economy**: Users start with credits, spend them to book sessions with Verified Teachers, and earn them by teaching.
- **XScore System**: Gamified reputation scoring based on completed sessions and community engagement.
- **Teacher Verification**: Application workflow for users to become Verified Teachers.
- **Admin Dashboard**: Tucked-away control panel to approve verifications and manage the Discover stack.
- **Modern UI**: Fully responsive, accessible, and animated interface built with Tailwind CSS.

---

## Setup Instructions for Demos

Follow these steps exactly to set up the XSkill demonstration environment. 

### 1. Install Dependencies

Open your terminal and install the required Node modules:

```bash
npm install
```

### 2. Configure Supabase

XSkill relies heavily on Supabase for Auth, PostgreSQL Database, and Realtime Subscriptions.

1. Create a new project at [supabase.com](https://supabase.com).
2. Once your project is ready, navigate to the **SQL Editor**.
3. Copy the contents of the local `database/schema.sql` file.
4. Paste it into the SQL Editor and click **Run**.
   *This single master script will automatically create all tables, indexes, row-level security (RLS) policies, database functions, triggers, and dummy data needed for the platform.*

### 3. Environment Variables

Create a `.env.local` file in the root directory and add the following keys. 

```env
# Supabase Configuration
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key

# Nodemailer Configuration (For early access / notifications)
EMAIL_USER=your_email@gmail.com
EMAIL_PASS=your_app_password
```
*(To get an App Password for Gmail, enable 2-Step Verification on your Google Account, then generate an App Password for "Mail".)*

### 4. Run the Application

Start the local Next.js development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser. 

## Project Structure

```text
demo/
├── app/
│   ├── auth/                # Login, Signup, and Auth Callbacks
│   ├── dashboard/           # Main application shell
│   │   ├── admin/           # Tucked-away admin control panel
│   │   ├── discover/        # Tinder-style skill swiping interface
│   │   ├── matches/         # Approved matches list
│   │   ├── messages/        # Real-time chat & session booking
│   │   ├── profile/         # User profile & teacher verification forms
│   │   └── sessions/        # Jitsi video conferencing routes
│   ├── globals.css          # Tailwind and global styles
│   ├── layout.tsx           # Root layout
│   └── page.tsx             # Marketing landing page
├── components/
│   └── dashboard/           # Reusable UI components (Sidebar, Modals, etc.)
├── hooks/
│   └── useAuth.ts           # Unified authentication state management
├── lib/
│   ├── supabase.ts          # Supabase client initialization
│   └── types.ts             # Global TypeScript interfaces
├── database/
│   └── schema.sql           # Complete Master SQL (Tables, RLS, Triggers, Functions)
└── public/
    └── logo.png             # Static assets
```

## Brand Colors

- **Primary (Orange)**: `#f97316` - Main brand color
- **Accent (Teal)**: `#14b8a6` - Secondary brand color

These colors are used throughout the design for gradients, buttons, and highlights.

## Tech Stack

- **Framework**: Next.js 14 (App Router)
- **Frontend**: React 18, Tailwind CSS, Lucide React
- **Backend/Database**: Supabase (PostgreSQL, Auth, Realtime)
- **Video Conferencing**: Jitsi Meet External API
- **Emails**: Nodemailer
- **State Management**: Zustand