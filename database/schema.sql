-- XSkill Complete Database Schema
-- Run this SQL in your Supabase SQL Editor

-- =============================================
-- 1. USERS TABLE
-- =============================================
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT UNIQUE NOT NULL,
  name TEXT,
  avatar_url TEXT,
  bio TEXT,
  user_role TEXT DEFAULT 'learner' CHECK (user_role IN ('learner', 'teacher', 'swapper')),
  
  -- Teacher verification
  is_verified_teacher BOOLEAN DEFAULT FALSE,
  teacher_status TEXT DEFAULT 'none' CHECK (teacher_status IN ('none', 'pending', 'approved', 'rejected')),
  degree_url TEXT,
  certification_urls TEXT[],
  verification_notes TEXT,
  
  -- Credits and XScore
  credits INTEGER DEFAULT 2,
  x_score INTEGER DEFAULT 0,
  
  -- Skills
  skills_offered TEXT[] DEFAULT '{}',
  skills_learning TEXT[] DEFAULT '{}',
  
  -- Metadata
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- =============================================
-- 2. COURSES/SKILLS TABLE
-- =============================================
CREATE TABLE IF NOT EXISTS courses (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  category TEXT NOT NULL,
  difficulty TEXT DEFAULT 'beginner' CHECK (difficulty IN ('beginner', 'intermediate', 'advanced')),
  image_url TEXT,
  duration_minutes INTEGER DEFAULT 60,
  
  -- Stats
  total_enrollments INTEGER DEFAULT 0,
  total_completions INTEGER DEFAULT 0,
  average_rating DECIMAL(3,2) DEFAULT 0.0,
  
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- =============================================
-- 3. SESSIONS TABLE
-- =============================================
CREATE TABLE IF NOT EXISTS sessions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  course_id UUID REFERENCES courses(id) ON DELETE CASCADE,
  teacher_id UUID REFERENCES users(id) ON DELETE CASCADE,
  learner_id UUID REFERENCES users(id) ON DELETE CASCADE,
  
  scheduled_at TIMESTAMP WITH TIME ZONE NOT NULL,
  duration_minutes INTEGER DEFAULT 60,
  
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'completed', 'cancelled', 'no_show', 'declined')),
  
  meeting_link TEXT,
  notes TEXT,
  learner_notes TEXT,
  teacher_notes TEXT,
  
  -- Ratings
  learner_rating INTEGER CHECK (learner_rating >= 1 AND learner_rating <= 5),
  teacher_rating INTEGER CHECK (teacher_rating >= 1 AND teacher_rating <= 5),
  learner_feedback TEXT,
  teacher_feedback TEXT,
  
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- =============================================
-- 4. TRANSACTIONS TABLE
-- =============================================
CREATE TABLE IF NOT EXISTS transactions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  session_id UUID REFERENCES sessions(id) ON DELETE SET NULL,
  
  amount INTEGER NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('earned', 'spent', 'subscription', 'bonus', 'penalty')),
  description TEXT,
  
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- =============================================
-- 5. SUBSCRIPTIONS TABLE
-- =============================================
CREATE TABLE IF NOT EXISTS subscriptions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  
  status TEXT DEFAULT 'active' CHECK (status IN ('active', 'cancelled', 'expired')),
  plan_type TEXT DEFAULT 'monthly' CHECK (plan_type IN ('monthly', 'annual')),
  price DECIMAL(10,2) NOT NULL,
  
  started_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  expires_at TIMESTAMP WITH TIME ZONE,
  cancelled_at TIMESTAMP WITH TIME ZONE,
  
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- =============================================
-- 6. NOTIFICATIONS TABLE
-- =============================================
CREATE TABLE IF NOT EXISTS notifications (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  type TEXT DEFAULT 'info' CHECK (type IN ('info', 'success', 'warning', 'error')),
  
  read BOOLEAN DEFAULT FALSE,
  action_url TEXT,
  
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- =============================================
-- 7. TEACHER VERIFICATION REQUESTS TABLE
-- =============================================
CREATE TABLE IF NOT EXISTS teacher_verifications (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  
  degree_url TEXT NOT NULL,
  certification_urls TEXT[] DEFAULT '{}',
  experience_years INTEGER,
  expertise_areas TEXT[] DEFAULT '{}',
  additional_info TEXT,
  
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  admin_notes TEXT,
  reviewed_by UUID REFERENCES users(id),
  reviewed_at TIMESTAMP WITH TIME ZONE,
  
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- =============================================
-- INDEXES FOR PERFORMANCE
-- =============================================
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_user_role ON users(user_role);
CREATE INDEX IF NOT EXISTS idx_users_teacher_status ON users(teacher_status);

CREATE INDEX IF NOT EXISTS idx_courses_category ON courses(category);
CREATE INDEX IF NOT EXISTS idx_courses_difficulty ON courses(difficulty);

CREATE INDEX IF NOT EXISTS idx_sessions_teacher_id ON sessions(teacher_id);
CREATE INDEX IF NOT EXISTS idx_sessions_learner_id ON sessions(learner_id);
CREATE INDEX IF NOT EXISTS idx_sessions_status ON sessions(status);
CREATE INDEX IF NOT EXISTS idx_sessions_scheduled_at ON sessions(scheduled_at);

CREATE INDEX IF NOT EXISTS idx_transactions_user_id ON transactions(user_id);
CREATE INDEX IF NOT EXISTS idx_transactions_created_at ON transactions(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_subscriptions_user_id ON subscriptions(user_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_status ON subscriptions(status);

CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_read ON notifications(read);

CREATE INDEX IF NOT EXISTS idx_teacher_verifications_status ON teacher_verifications(status);
CREATE INDEX IF NOT EXISTS idx_teacher_verifications_user_id ON teacher_verifications(user_id);

-- =============================================
-- ROW LEVEL SECURITY POLICIES
-- =============================================

-- Users table
ALTER TABLE users ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own profile" ON users
  FOR SELECT USING (auth.uid() = id);

CREATE POLICY "Users can update their own profile" ON users
  FOR UPDATE USING (auth.uid() = id);

CREATE POLICY "Anyone can view public user info" ON users
  FOR SELECT USING (true);

-- Courses table
ALTER TABLE courses ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view courses" ON courses
  FOR SELECT USING (true);

-- Sessions table
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own sessions" ON sessions
  FOR SELECT USING (auth.uid() = teacher_id OR auth.uid() = learner_id);

CREATE POLICY "Users can create sessions as learners" ON sessions
  FOR INSERT WITH CHECK (auth.uid() = learner_id);

CREATE POLICY "Teachers and learners can update their sessions" ON sessions
  FOR UPDATE USING (auth.uid() = teacher_id OR auth.uid() = learner_id);

-- Transactions table
ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own transactions" ON transactions
  FOR SELECT USING (auth.uid() = user_id);

-- Subscriptions table
ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own subscriptions" ON subscriptions
  FOR SELECT USING (auth.uid() = user_id);

-- Notifications table
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own notifications" ON notifications
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can update their own notifications" ON notifications
  FOR UPDATE USING (auth.uid() = user_id);

-- Teacher verifications table
ALTER TABLE teacher_verifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own verifications" ON teacher_verifications
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can create verification requests" ON teacher_verifications
  FOR INSERT WITH CHECK (auth.uid() = user_id);

-- =============================================
-- FUNCTIONS AND TRIGGERS
-- =============================================

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Triggers for updated_at
CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_courses_updated_at BEFORE UPDATE ON courses
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_sessions_updated_at BEFORE UPDATE ON sessions
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Function to create user profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.users (id, email, name, avatar_url)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'name', NEW.email),
    NEW.raw_user_meta_data->>'avatar_url'
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger for auto-creating user profile
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Function to handle session completion
CREATE OR REPLACE FUNCTION complete_session(session_id UUID)
RETURNS void AS $$
DECLARE
  teacher UUID;
  learner UUID;
BEGIN
  SELECT teacher_id, learner_id INTO teacher, learner
  FROM sessions WHERE id = session_id;
  
  -- Give credit to teacher
  UPDATE users SET credits = credits + 1
  WHERE id = teacher;
  
  -- Deduct credit from learner (if not subscription user)
  UPDATE users SET credits = credits - 1
  WHERE id = learner AND id NOT IN (
    SELECT user_id FROM subscriptions WHERE status = 'active'
  );
  
  -- Create transactions
  INSERT INTO transactions (user_id, session_id, amount, type, description)
  VALUES 
    (teacher, session_id, 1, 'earned', 'Session completed as teacher'),
    (learner, session_id, -1, 'spent', 'Session completed as learner');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =============================================
-- SEED DATA FOR COURSES
-- =============================================
INSERT INTO courses (title, description, category, difficulty, image_url) VALUES
('Web Development Fundamentals', 'Learn the basics of HTML, CSS, and JavaScript', 'Technology', 'beginner', 'https://images.unsplash.com/photo-1498050108023-c5249f4df085?w=400'),
('Digital Marketing Strategy', 'Master social media marketing and SEO basics', 'Marketing', 'intermediate', 'https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=400'),
('Graphic Design with Figma', 'Create stunning designs using Figma', 'Design', 'beginner', 'https://images.unsplash.com/photo-1561070791-2526d30994b5?w=400'),
('Python Programming', 'Learn Python from scratch to advanced', 'Technology', 'intermediate', 'https://images.unsplash.com/photo-1526379095098-d400fd0bf935?w=400'),
('Public Speaking Mastery', 'Overcome fear and speak confidently', 'Communication', 'beginner', 'https://images.unsplash.com/photo-1475721027785-f74eccf877e2?w=400'),
('Financial Planning 101', 'Learn to manage personal finances', 'Finance', 'beginner', 'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?w=400'),
('Photography Basics', 'Master camera settings and composition', 'Arts', 'beginner', 'https://images.unsplash.com/photo-1542038784456-1ea8e935640e?w=400'),
('Data Science with R', 'Analyze data and create visualizations', 'Technology', 'advanced', 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=400'),
('Content Writing', 'Write compelling copy for web and blogs', 'Writing', 'intermediate', 'https://images.unsplash.com/photo-1455390582262-044cdead277a?w=400'),
('Yoga for Beginners', 'Learn basic yoga poses and breathing', 'Health & Wellness', 'beginner', 'https://images.unsplash.com/photo-1544367567-0f2fcb009e0b?w=400')
ON CONFLICT DO NOTHING;

-- Add some comments
COMMENT ON TABLE users IS 'Main user profiles with roles and verification status';
COMMENT ON TABLE courses IS 'Available courses/skills in the platform';
COMMENT ON TABLE sessions IS 'Scheduled learning sessions between teachers and learners';
COMMENT ON TABLE transactions IS 'Credit transaction history';
COMMENT ON TABLE subscriptions IS 'User subscription information';
COMMENT ON TABLE notifications IS 'User notifications';
COMMENT ON TABLE teacher_verifications IS 'Teacher verification requests and status';
-- XSkill Schema Additions: Swipes, Matches, Conversations, Messages
-- Run this SQL in your Supabase SQL Editor AFTER the main schema

-- =============================================
-- 1. SWIPES TABLE (Discovery System)
-- =============================================
CREATE TABLE IF NOT EXISTS swipes (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  swiper_id UUID REFERENCES users(id) ON DELETE CASCADE,
  target_id UUID REFERENCES users(id) ON DELETE CASCADE,
  direction TEXT NOT NULL CHECK (direction IN ('right', 'left')),
  context TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(swiper_id, target_id)
);

-- =============================================
-- 2. MATCHES TABLE (Mutual Right-Swipes)
-- =============================================
CREATE TABLE IF NOT EXISTS matches (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user1_id UUID REFERENCES users(id) ON DELETE CASCADE,
  user2_id UUID REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(user1_id, user2_id)
);

-- =============================================
-- 3. CONVERSATIONS TABLE
-- =============================================
CREATE TABLE IF NOT EXISTS conversations (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  match_id UUID REFERENCES matches(id) ON DELETE CASCADE UNIQUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- =============================================
-- 4. MESSAGES TABLE (Real-time Chat)
-- =============================================
CREATE TABLE IF NOT EXISTS messages (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  conversation_id UUID REFERENCES conversations(id) ON DELETE CASCADE,
  sender_id UUID REFERENCES users(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  read BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- =============================================
-- INDEXES FOR PERFORMANCE
-- =============================================
CREATE INDEX IF NOT EXISTS idx_swipes_swiper_id ON swipes(swiper_id);
CREATE INDEX IF NOT EXISTS idx_swipes_target_id ON swipes(target_id);
CREATE INDEX IF NOT EXISTS idx_swipes_direction ON swipes(direction);

CREATE INDEX IF NOT EXISTS idx_matches_user1_id ON matches(user1_id);
CREATE INDEX IF NOT EXISTS idx_matches_user2_id ON matches(user2_id);

CREATE INDEX IF NOT EXISTS idx_conversations_match_id ON conversations(match_id);

CREATE INDEX IF NOT EXISTS idx_messages_conversation_id ON messages(conversation_id);
CREATE INDEX IF NOT EXISTS idx_messages_sender_id ON messages(sender_id);
CREATE INDEX IF NOT EXISTS idx_messages_created_at ON messages(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_messages_read ON messages(read);

-- =============================================
-- ROW LEVEL SECURITY POLICIES
-- =============================================

-- Swipes table
ALTER TABLE swipes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own swipes" ON swipes
  FOR SELECT USING (auth.uid() = swiper_id);

CREATE POLICY "Users can create swipes" ON swipes
  FOR INSERT WITH CHECK (auth.uid() = swiper_id);

CREATE POLICY "Users can view swipes targeting them" ON swipes
  FOR SELECT USING (auth.uid() = target_id);

CREATE POLICY "Users can update their own swipes" ON swipes
  FOR UPDATE USING (auth.uid() = swiper_id);

-- Matches table
ALTER TABLE matches ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own matches" ON matches
  FOR SELECT USING (auth.uid() = user1_id OR auth.uid() = user2_id);

CREATE POLICY "System can create matches" ON matches
  FOR INSERT WITH CHECK (auth.uid() = user1_id OR auth.uid() = user2_id);

CREATE POLICY "Users can delete their own matches" ON matches
  FOR DELETE USING (auth.uid() = user1_id OR auth.uid() = user2_id);

-- Conversations table
ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view conversations from their matches" ON conversations
  FOR SELECT USING (
    match_id IN (
      SELECT id FROM matches WHERE user1_id = auth.uid() OR user2_id = auth.uid()
    )
  );

CREATE POLICY "Users can create conversations for their matches" ON conversations
  FOR INSERT WITH CHECK (
    match_id IN (
      SELECT id FROM matches WHERE user1_id = auth.uid() OR user2_id = auth.uid()
    )
  );

-- Messages table
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view messages in their conversations" ON messages
  FOR SELECT USING (
    conversation_id IN (
      SELECT c.id FROM conversations c
      JOIN matches m ON c.match_id = m.id
      WHERE m.user1_id = auth.uid() OR m.user2_id = auth.uid()
    )
  );

CREATE POLICY "Users can send messages in their conversations" ON messages
  FOR INSERT WITH CHECK (
    auth.uid() = sender_id AND
    conversation_id IN (
      SELECT c.id FROM conversations c
      JOIN matches m ON c.match_id = m.id
      WHERE m.user1_id = auth.uid() OR m.user2_id = auth.uid()
    )
  );

CREATE POLICY "Users can update messages they received" ON messages
  FOR UPDATE USING (
    conversation_id IN (
      SELECT c.id FROM conversations c
      JOIN matches m ON c.match_id = m.id
      WHERE m.user1_id = auth.uid() OR m.user2_id = auth.uid()
    )
  );

-- =============================================
-- ENABLE REALTIME FOR MESSAGES
-- =============================================
ALTER PUBLICATION supabase_realtime ADD TABLE messages;

-- =============================================
-- COMMENTS
-- =============================================
COMMENT ON TABLE swipes IS 'User swipe actions for skill matching discovery';
COMMENT ON TABLE matches IS 'Mutual matches between users who swiped right on each other';
COMMENT ON TABLE conversations IS 'Chat conversations linked to matches';
COMMENT ON TABLE messages IS 'Individual chat messages within conversations';
-- Add declined status to sessions table check constraint
ALTER TABLE sessions DROP CONSTRAINT IF EXISTS sessions_status_check;
ALTER TABLE sessions ADD CONSTRAINT sessions_status_check CHECK (status IN ('pending', 'confirmed', 'completed', 'cancelled', 'no_show', 'declined'));
-- Migration to support Teacher Expertise Levels

-- Add expertise_levels JSONB column to users table
-- This will store data in the format: { "Topic Name": ["beginner", "intermediate"] }
ALTER TABLE users ADD COLUMN IF NOT EXISTS expertise_levels JSONB DEFAULT '{}'::jsonb;
-- Change default starting credits to 2
ALTER TABLE users ALTER COLUMN credits SET DEFAULT 2;

-- Retroactively give 2 credits to any users who are currently stuck at 0
UPDATE users SET credits = 2 WHERE credits = 0;
CREATE TABLE IF NOT EXISTS teacher_verifications (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  degree_url TEXT,
  certification_urls TEXT[],
  experience_years INTEGER NOT NULL,
  expertise_areas TEXT[] NOT NULL,
  additional_info TEXT,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  reviewed_by UUID REFERENCES auth.users(id),
  reviewed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Ensure RLS is configured correctly
ALTER TABLE teacher_verifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view their own verifications" ON teacher_verifications;
CREATE POLICY "Users can view their own verifications" ON teacher_verifications
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can create verification requests" ON teacher_verifications;
CREATE POLICY "Users can create verification requests" ON teacher_verifications
  FOR INSERT WITH CHECK (auth.uid() = user_id);
-- Add UPDATE and DELETE policies for Unmatching

-- Allow users to update their own swipes (e.g., changing from right to left)
CREATE POLICY "Users can update their own swipes" ON swipes
  FOR UPDATE USING (auth.uid() = swiper_id);

-- Allow users to delete matches they are a part of
CREATE POLICY "Users can delete their own matches" ON matches
  FOR DELETE USING (auth.uid() = user1_id OR auth.uid() = user2_id);
-- =============================================
-- XSkill Automated Notification Triggers
-- Run this SQL in your Supabase SQL Editor
-- =============================================

-- 1. SESSIONS TRIGGER
CREATE OR REPLACE FUNCTION process_session_notifications()
RETURNS TRIGGER AS $$
DECLARE
  course_title TEXT;
  teacher_name TEXT;
  learner_name TEXT;
BEGIN
  -- Get course title safely (it might be null if a generic peer session is implemented later)
  SELECT title INTO course_title FROM courses WHERE id = NEW.course_id;
  
  -- Get names safely
  SELECT name INTO teacher_name FROM users WHERE id = NEW.teacher_id;
  SELECT name INTO learner_name FROM users WHERE id = NEW.learner_id;

  -- Default to fallbacks if names aren't set
  course_title := COALESCE(course_title, 'a course');
  teacher_name := COALESCE(teacher_name, 'A user');
  learner_name := COALESCE(learner_name, 'A user');

  -- New Session Request
  IF TG_OP = 'INSERT' AND NEW.status = 'pending' THEN
    INSERT INTO notifications (user_id, title, message, type, action_url)
    VALUES (
      NEW.teacher_id, 
      'New Session Request', 
      learner_name || ' requested a session with you for ' || course_title || '.', 
      'info', 
      '/dashboard/sessions'
    );
  END IF;

  -- Status Updates
  IF TG_OP = 'UPDATE' THEN
    -- Session Confirmed
    IF OLD.status = 'pending' AND NEW.status = 'confirmed' THEN
      INSERT INTO notifications (user_id, title, message, type, action_url)
      VALUES (
        NEW.learner_id, 
        'Session Confirmed', 
        teacher_name || ' confirmed your session for ' || course_title || '.', 
        'success', 
        '/dashboard/sessions'
      );
    END IF;

    -- Session Declined
    IF OLD.status = 'pending' AND NEW.status = 'declined' THEN
      INSERT INTO notifications (user_id, title, message, type, action_url)
      VALUES (
        NEW.learner_id, 
        'Session Declined', 
        teacher_name || ' declined your session request for ' || course_title || '.', 
        'warning', 
        '/dashboard/sessions'
      );
    END IF;

    -- Session Completed
    IF OLD.status = 'confirmed' AND NEW.status = 'completed' THEN
      -- Notify Learner to rate
      INSERT INTO notifications (user_id, title, message, type, action_url)
      VALUES (
        NEW.learner_id, 
        'Session Completed', 
        'Your session for ' || course_title || ' was completed. Please leave a rating!', 
        'info', 
        '/dashboard/sessions'
      );
      -- Notify Teacher of credits
      INSERT INTO notifications (user_id, title, message, type, action_url)
      VALUES (
        NEW.teacher_id, 
        'Credits Earned', 
        'You earned 1 credit for completing ' || course_title || '!', 
        'success', 
        '/dashboard/xscore'
      );
    END IF;

    -- Rating Received
    IF OLD.learner_rating IS NULL AND NEW.learner_rating IS NOT NULL THEN
      INSERT INTO notifications (user_id, title, message, type, action_url)
      VALUES (
        NEW.teacher_id, 
        'New Rating Received', 
        learner_name || ' rated your session ' || NEW.learner_rating || '/5 stars!', 
        'success', 
        '/dashboard/xscore'
      );
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_session_status_change ON sessions;
CREATE TRIGGER on_session_status_change
  AFTER INSERT OR UPDATE ON sessions
  FOR EACH ROW EXECUTE FUNCTION process_session_notifications();


-- 2. MATCHES TRIGGER
CREATE OR REPLACE FUNCTION process_match_notifications()
RETURNS TRIGGER AS $$
DECLARE
  user1_name TEXT;
  user2_name TEXT;
BEGIN
  SELECT name INTO user1_name FROM users WHERE id = NEW.user1_id;
  SELECT name INTO user2_name FROM users WHERE id = NEW.user2_id;

  user1_name := COALESCE(user1_name, 'A user');
  user2_name := COALESCE(user2_name, 'A user');

  -- Notify user1
  INSERT INTO notifications (user_id, title, message, type, action_url)
  VALUES (
    NEW.user1_id, 
    'New Match!', 
    'You matched with ' || user2_name || '! Send them a message.', 
    'success', 
    '/dashboard/matches'
  );

  -- Notify user2
  INSERT INTO notifications (user_id, title, message, type, action_url)
  VALUES (
    NEW.user2_id, 
    'New Match!', 
    'You matched with ' || user1_name || '! Send them a message.', 
    'success', 
    '/dashboard/matches'
  );

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_new_match ON matches;
CREATE TRIGGER on_new_match
  AFTER INSERT ON matches
  FOR EACH ROW EXECUTE FUNCTION process_match_notifications();


-- 3. VERIFICATION TRIGGER
CREATE OR REPLACE FUNCTION process_user_verification_notifications()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    -- Teacher Approved
    IF OLD.teacher_status = 'pending' AND NEW.teacher_status = 'approved' THEN
      INSERT INTO notifications (user_id, title, message, type, action_url)
      VALUES (
        NEW.id, 
        'Verification Approved', 
        'Congratulations! Your teaching verification has been approved.', 
        'success', 
        '/dashboard/profile'
      );
    END IF;

    -- Teacher Rejected
    IF OLD.teacher_status = 'pending' AND NEW.teacher_status = 'rejected' THEN
      INSERT INTO notifications (user_id, title, message, type, action_url)
      VALUES (
        NEW.id, 
        'Verification Rejected', 
        'Unfortunately, your teaching verification was rejected. Please review your documents.', 
        'error', 
        '/dashboard/profile'
      );
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_user_verification_change ON users;
CREATE TRIGGER on_user_verification_change
  AFTER UPDATE OF teacher_status ON users
  FOR EACH ROW EXECUTE FUNCTION process_user_verification_notifications();
-- Rename the table to bypass aggressive AdBlockers (uBlock Origin, etc.)
-- that silently block URLs containing 'verifications'
ALTER TABLE IF EXISTS teacher_verifications RENAME TO teacher_applications;

-- Rename the indexes for consistency
ALTER INDEX IF EXISTS idx_teacher_verifications_status RENAME TO idx_teacher_applications_status;
ALTER INDEX IF EXISTS idx_teacher_verifications_user_id RENAME TO idx_teacher_applications_user_id;

-- Update the RLS policies to reflect the new name (Policies don't rename automatically in all PG versions)
DROP POLICY IF EXISTS "Users can view their own verifications" ON teacher_applications;
DROP POLICY IF EXISTS "Users can create verification requests" ON teacher_applications;

CREATE POLICY "Users can view their own applications" ON teacher_applications
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can create application requests" ON teacher_applications
  FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Update the table comment
COMMENT ON TABLE teacher_applications IS 'Teacher application requests and status';
-- Relax RLS policies specifically for the demonstration Admin Dashboard
-- In a real production app, this would check if auth.role() equals an admin role,
-- but for this showcase, we're locking the admin page behind a frontend PIN instead.

-- Allow any authenticated user to view pending applications
DROP POLICY IF EXISTS "Admins can view all applications" ON teacher_applications;
CREATE POLICY "Admins can view all applications" ON teacher_applications
  FOR SELECT USING (auth.role() = 'authenticated');

-- Allow any authenticated user to update applications (Approve/Reject)
DROP POLICY IF EXISTS "Admins can update applications" ON teacher_applications;
CREATE POLICY "Admins can update applications" ON teacher_applications
  FOR UPDATE USING (auth.role() = 'authenticated');

-- Allow any authenticated user to delete swipes (Wipe left-swipes feature)
DROP POLICY IF EXISTS "Admins can delete swipes" ON swipes;
CREATE POLICY "Admins can delete swipes" ON swipes
  FOR DELETE USING (auth.role() = 'authenticated');
-- Allow the admin to update the users table to change their roles and verification status
DROP POLICY IF EXISTS "Admins can update users" ON users;
CREATE POLICY "Admins can update users" ON users
  FOR UPDATE USING (auth.role() = 'authenticated');
-- Fix for complete_session RPC function
-- Adding SECURITY DEFINER allows the function to bypass Row Level Security.
-- This is required because the teacher is calling the function, but the function
-- needs to update the learner's credits and insert into the transactions table (which has no insert policy).

CREATE OR REPLACE FUNCTION complete_session(session_id UUID)
RETURNS void AS $$
DECLARE
  teacher UUID;
  learner UUID;
BEGIN
  SELECT teacher_id, learner_id INTO teacher, learner
  FROM sessions WHERE id = session_id;
  
  -- Give credit to teacher
  UPDATE users SET credits = credits + 1
  WHERE id = teacher;
  
  -- Deduct credit from learner (if not subscription user)
  UPDATE users SET credits = credits - 1
  WHERE id = learner AND id NOT IN (
    SELECT user_id FROM subscriptions WHERE status = 'active'
  );
  
  -- Create transactions
  INSERT INTO transactions (user_id, session_id, amount, type, description)
  VALUES 
    (teacher, session_id, 1, 'earned', 'Session completed as teacher'),
    (learner, session_id, -1, 'spent', 'Session completed as learner');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
