-- ============ ROLES ============
CREATE TYPE public.app_role AS ENUM ('coach', 'client');

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role) $$;

CREATE POLICY "users read own roles" ON public.user_roles FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "users insert own role" ON public.user_roles FOR INSERT WITH CHECK (auth.uid() = user_id);

-- ============ PROFILES extend ============
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS bio text,
  ADD COLUMN IF NOT EXISTS specialty text,
  ADD COLUMN IF NOT EXISTS invite_code text UNIQUE,
  ADD COLUMN IF NOT EXISTS height_cm numeric,
  ADD COLUMN IF NOT EXISTS goal text;

-- Generate invite code for coaches on profile insert
CREATE OR REPLACE FUNCTION public.gen_invite_code()
RETURNS text LANGUAGE sql AS $$ SELECT upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6)) $$;

-- Anyone can look up a coach by invite_code (needed for client to connect)
CREATE POLICY "public read coach invite codes" ON public.profiles FOR SELECT USING (
  invite_code IS NOT NULL AND public.has_role(id, 'coach')
);

-- ============ COACH-CLIENT LINK ============
CREATE TABLE public.coach_clients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  coach_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  client_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (coach_id, client_id)
);
ALTER TABLE public.coach_clients ENABLE ROW LEVEL SECURITY;

CREATE POLICY "coach sees own clients" ON public.coach_clients FOR SELECT USING (auth.uid() = coach_id OR auth.uid() = client_id);
CREATE POLICY "client links self to coach" ON public.coach_clients FOR INSERT WITH CHECK (auth.uid() = client_id);
CREATE POLICY "coach updates link" ON public.coach_clients FOR UPDATE USING (auth.uid() = coach_id);
CREATE POLICY "either side deletes link" ON public.coach_clients FOR DELETE USING (auth.uid() = coach_id OR auth.uid() = client_id);

-- Coaches can read their clients' profiles
CREATE POLICY "coach reads client profile" ON public.profiles FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.coach_clients cc WHERE cc.coach_id = auth.uid() AND cc.client_id = profiles.id AND cc.status = 'active')
);

-- ============ WORKOUTS ============
CREATE TABLE public.workouts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  category text NOT NULL, -- yoga, dumbbell, core, leg, pranayama, mood, cardio, full_body
  mood text, -- energized, calm, stressed, tired, focused (nullable)
  difficulty text NOT NULL DEFAULT 'beginner',
  duration_min integer NOT NULL DEFAULT 20,
  description text,
  image_emoji text DEFAULT '💪',
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  is_public boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.workouts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "read public workouts" ON public.workouts FOR SELECT USING (is_public OR created_by = auth.uid());
CREATE POLICY "coach creates workout" ON public.workouts FOR INSERT WITH CHECK (auth.uid() = created_by AND public.has_role(auth.uid(), 'coach'));
CREATE POLICY "owner updates workout" ON public.workouts FOR UPDATE USING (auth.uid() = created_by);
CREATE POLICY "owner deletes workout" ON public.workouts FOR DELETE USING (auth.uid() = created_by);

CREATE TABLE public.exercises (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workout_id uuid NOT NULL REFERENCES public.workouts(id) ON DELETE CASCADE,
  name text NOT NULL,
  sets integer,
  reps text,
  duration_sec integer,
  notes text,
  position integer NOT NULL DEFAULT 0
);
ALTER TABLE public.exercises ENABLE ROW LEVEL SECURITY;
CREATE POLICY "read exercises" ON public.exercises FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.workouts w WHERE w.id = workout_id AND (w.is_public OR w.created_by = auth.uid()))
);
CREATE POLICY "owner manages exercises" ON public.exercises FOR ALL USING (
  EXISTS (SELECT 1 FROM public.workouts w WHERE w.id = workout_id AND w.created_by = auth.uid())
) WITH CHECK (
  EXISTS (SELECT 1 FROM public.workouts w WHERE w.id = workout_id AND w.created_by = auth.uid())
);

-- ============ RECIPES ============
CREATE TABLE public.recipes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  category text NOT NULL, -- breakfast, lunch, dinner, snack, smoothie, quick
  description text,
  prep_min integer DEFAULT 10,
  servings integer DEFAULT 1,
  calories integer,
  instructions text,
  image_emoji text DEFAULT '🥗',
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  is_public boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.recipes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "read public recipes" ON public.recipes FOR SELECT USING (is_public OR created_by = auth.uid());
CREATE POLICY "coach creates recipe" ON public.recipes FOR INSERT WITH CHECK (auth.uid() = created_by AND public.has_role(auth.uid(), 'coach'));
CREATE POLICY "owner updates recipe" ON public.recipes FOR UPDATE USING (auth.uid() = created_by);
CREATE POLICY "owner deletes recipe" ON public.recipes FOR DELETE USING (auth.uid() = created_by);

CREATE TABLE public.recipe_ingredients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipe_id uuid NOT NULL REFERENCES public.recipes(id) ON DELETE CASCADE,
  name text NOT NULL,
  quantity numeric,
  unit text,
  category text DEFAULT 'other' -- produce, dairy, grains, protein, pantry, other
);
ALTER TABLE public.recipe_ingredients ENABLE ROW LEVEL SECURITY;
CREATE POLICY "read ingredients" ON public.recipe_ingredients FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.recipes r WHERE r.id = recipe_id AND (r.is_public OR r.created_by = auth.uid()))
);
CREATE POLICY "owner manages ingredients" ON public.recipe_ingredients FOR ALL USING (
  EXISTS (SELECT 1 FROM public.recipes r WHERE r.id = recipe_id AND r.created_by = auth.uid())
) WITH CHECK (
  EXISTS (SELECT 1 FROM public.recipes r WHERE r.id = recipe_id AND r.created_by = auth.uid())
);

-- ============ MEAL PLANS ============
CREATE TABLE public.meal_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE, -- owner (client or coach)
  title text NOT NULL,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.meal_plans ENABLE ROW LEVEL SECURITY;
CREATE POLICY "owner reads meal plan" ON public.meal_plans FOR SELECT USING (
  auth.uid() = user_id OR EXISTS (SELECT 1 FROM public.coach_clients cc WHERE cc.client_id = user_id AND cc.coach_id = auth.uid())
);
CREATE POLICY "owner writes meal plan" ON public.meal_plans FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "owner updates meal plan" ON public.meal_plans FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "owner deletes meal plan" ON public.meal_plans FOR DELETE USING (auth.uid() = user_id);

CREATE TABLE public.meal_plan_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  meal_plan_id uuid NOT NULL REFERENCES public.meal_plans(id) ON DELETE CASCADE,
  recipe_id uuid NOT NULL REFERENCES public.recipes(id) ON DELETE CASCADE,
  day_of_week integer NOT NULL DEFAULT 1, -- 1-7
  meal_slot text NOT NULL DEFAULT 'breakfast',
  servings integer NOT NULL DEFAULT 1
);
ALTER TABLE public.meal_plan_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "read meal items" ON public.meal_plan_items FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.meal_plans mp WHERE mp.id = meal_plan_id AND (
    mp.user_id = auth.uid() OR EXISTS (SELECT 1 FROM public.coach_clients cc WHERE cc.client_id = mp.user_id AND cc.coach_id = auth.uid())
  ))
);
CREATE POLICY "owner manages meal items" ON public.meal_plan_items FOR ALL USING (
  EXISTS (SELECT 1 FROM public.meal_plans mp WHERE mp.id = meal_plan_id AND mp.user_id = auth.uid())
) WITH CHECK (
  EXISTS (SELECT 1 FROM public.meal_plans mp WHERE mp.id = meal_plan_id AND mp.user_id = auth.uid())
);

-- ============ ASSIGNMENTS (coach -> client) ============
CREATE TABLE public.assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  coach_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  client_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type text NOT NULL, -- workout, meal_plan, lifestyle
  workout_id uuid REFERENCES public.workouts(id) ON DELETE SET NULL,
  meal_plan_id uuid REFERENCES public.meal_plans(id) ON DELETE SET NULL,
  title text NOT NULL,
  notes text,
  due_date date,
  completed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.assignments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "coach or client reads assignment" ON public.assignments FOR SELECT USING (auth.uid() = coach_id OR auth.uid() = client_id);
CREATE POLICY "coach creates assignment" ON public.assignments FOR INSERT WITH CHECK (
  auth.uid() = coach_id AND EXISTS (SELECT 1 FROM public.coach_clients cc WHERE cc.coach_id = auth.uid() AND cc.client_id = assignments.client_id)
);
CREATE POLICY "coach or client updates assignment" ON public.assignments FOR UPDATE USING (auth.uid() = coach_id OR auth.uid() = client_id);
CREATE POLICY "coach deletes assignment" ON public.assignments FOR DELETE USING (auth.uid() = coach_id);

-- ============ GROCERY LIST ============
CREATE TABLE public.grocery_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  quantity numeric,
  unit text,
  category text DEFAULT 'other',
  checked boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.grocery_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own grocery" ON public.grocery_items FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- ============ PROGRESS LOGS ============
CREATE TABLE public.workout_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  workout_id uuid REFERENCES public.workouts(id) ON DELETE SET NULL,
  date date NOT NULL DEFAULT CURRENT_DATE,
  duration_min integer,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.workout_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own workout logs" ON public.workout_logs FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "coach reads client workout logs" ON public.workout_logs FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.coach_clients cc WHERE cc.client_id = user_id AND cc.coach_id = auth.uid())
);

CREATE TABLE public.weight_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  date date NOT NULL DEFAULT CURRENT_DATE,
  weight_kg numeric NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.weight_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own weight logs" ON public.weight_logs FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "coach reads client weight logs" ON public.weight_logs FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.coach_clients cc WHERE cc.client_id = user_id AND cc.coach_id = auth.uid())
);

-- ============ Update handle_new_user to set invite_code ============
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name, invite_code)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'display_name', split_part(NEW.email, '@', 1)),
    public.gen_invite_code()
  );
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();