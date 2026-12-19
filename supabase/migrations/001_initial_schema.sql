-- ============================================================================
-- Sri Yoga Transport (Hosur) — Initial Supabase Schema & RLS Migration
-- Run this entire file once in the Supabase SQL Editor.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. SEQUENCES FOR LOADING ADVICE & COMMISSION BILL NUMBERS
-- ----------------------------------------------------------------------------
CREATE SEQUENCE IF NOT EXISTS public.loading_advice_no_seq
  AS BIGINT
  INCREMENT BY 1
  MINVALUE 1
  START WITH 1924;

CREATE SEQUENCE IF NOT EXISTS public.commission_bill_no_seq
  AS BIGINT
  INCREMENT BY 1
  MINVALUE 1
  START WITH 1867;

-- ----------------------------------------------------------------------------
-- 2. TABLES
-- ----------------------------------------------------------------------------

-- 2.1 Profiles (linked to auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  full_name TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'staff' CHECK (role IN ('admin', 'staff')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2.2 Settings (singleton row id = 1)
CREATE TABLE IF NOT EXISTS public.settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  company_name TEXT NOT NULL DEFAULT 'SRI YOGA TRANSPORT',
  company_subtitle TEXT NOT NULL DEFAULT 'Transport Contractors & Commission Agent',
  proprietor_name TEXT NOT NULL DEFAULT 'R.Logesh',
  address TEXT NOT NULL DEFAULT 'No.25B-A4, Cherry Bakery Upstair, Brindavan Nagar, Gopi Garden Circle, Bagalur Road, Hosur - 635109',
  phone_1 TEXT NOT NULL DEFAULT '97505 38838',
  phone_2 TEXT NOT NULL DEFAULT '93451 38838',
  default_commission_pct NUMERIC(5,2) NOT NULL DEFAULT 6.00,
  loading_advice_start_no BIGINT NOT NULL DEFAULT 1924,
  commission_bill_start_no BIGINT NOT NULL DEFAULT 1867,
  receipt_overdue_days INTEGER NOT NULL DEFAULT 5,
  last_backup_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

-- 2.3 Parties (M/s / Transport Offices / Companies)
CREATE TABLE IF NOT EXISTS public.parties (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  place TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  gstin TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2.4 Vehicles
CREATE TABLE IF NOT EXISTS public.vehicles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_no TEXT NOT NULL UNIQUE,
  vehicle_type TEXT NOT NULL DEFAULT '',
  owner_name TEXT NOT NULL DEFAULT '',
  owner_phone TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  engine_no TEXT NOT NULL DEFAULT '',
  chassis_no TEXT NOT NULL DEFAULT '',
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2.5 Drivers
CREATE TABLE IF NOT EXISTS public.drivers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  place TEXT NOT NULL DEFAULT '',
  dl_no TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2.6 Loading Advices
CREATE TABLE IF NOT EXISTS public.loading_advices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  advice_no BIGINT NOT NULL UNIQUE DEFAULT nextval('public.loading_advice_no_seq'),
  advice_date DATE NOT NULL,
  party_id UUID REFERENCES public.parties(id) ON DELETE SET NULL,
  ms_name TEXT NOT NULL,
  place TEXT NOT NULL DEFAULT '',
  vehicle_id UUID REFERENCES public.vehicles(id) ON DELETE SET NULL,
  vehicle_no TEXT NOT NULL,
  from_location TEXT NOT NULL,
  to_location TEXT NOT NULL,
  hire_fixed NUMERIC(12,2) NOT NULL CHECK (hire_fixed >= 0),
  weight_vehicle_type TEXT NOT NULL DEFAULT '',
  servicing NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (servicing >= 0),
  total NUMERIC(12,2) NOT NULL DEFAULT 0,
  less_advance NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (less_advance >= 0),
  balance_hire NUMERIC(12,2) NOT NULL DEFAULT 0,
  driver_id UUID REFERENCES public.drivers(id) ON DELETE SET NULL,
  driver_name TEXT NOT NULL DEFAULT '',
  driver_place TEXT NOT NULL DEFAULT '',
  owner_name TEXT NOT NULL DEFAULT '',
  dl_no TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  engine_no TEXT NOT NULL DEFAULT '',
  chassis_no TEXT NOT NULL DEFAULT '',
  remark TEXT NOT NULL DEFAULT '',
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2.7 Commission Bills
CREATE TABLE IF NOT EXISTS public.commission_bills (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bill_no BIGINT NOT NULL UNIQUE DEFAULT nextval('public.commission_bill_no_seq'),
  bill_date DATE NOT NULL,
  loading_advice_id UUID REFERENCES public.loading_advices(id) ON DELETE SET NULL,
  from_location TEXT NOT NULL,
  to_location TEXT NOT NULL,
  truck_no TEXT NOT NULL,
  ton_vehicle_type TEXT NOT NULL DEFAULT '',
  delivery TEXT NOT NULL DEFAULT '',
  hire NUMERIC(12,2) NOT NULL CHECK (hire >= 0),
  advance NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (advance >= 0),
  balance NUMERIC(12,2) NOT NULL DEFAULT 0,
  driver_mobile TEXT NOT NULL DEFAULT '',
  commission_pct NUMERIC(5,2) NOT NULL DEFAULT 6.00 CHECK (commission_pct >= 0),
  commission_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  loading_expense NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (loading_expense >= 0),
  total_commission NUMERIC(12,2) NOT NULL DEFAULT 0,
  entry_receipt_no TEXT NOT NULL DEFAULT '',
  entry_receipt_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (entry_receipt_amount >= 0),
  deduction NUMERIC(12,2) NOT NULL DEFAULT 0,
  total_advance NUMERIC(12,2) NOT NULL DEFAULT 0,
  receipt_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (receipt_status IN ('pending', 'received', 'waived_by_admin', 'forfeited_by_admin')),
  receipt_received_date DATE,
  receipt_admin_note TEXT NOT NULL DEFAULT '',
  receipt_decided_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  receipt_decided_at TIMESTAMPTZ,
  remark TEXT NOT NULL DEFAULT '',
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2.8 Payments (to_lorry: total_advance / balance; from_company)
CREATE TABLE IF NOT EXISTS public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_date DATE NOT NULL,
  direction TEXT NOT NULL CHECK (direction IN ('to_lorry', 'from_company')),
  lorry_payment_stage TEXT CHECK (lorry_payment_stage IN ('total_advance', 'balance') OR lorry_payment_stage IS NULL),
  commission_bill_id UUID REFERENCES public.commission_bills(id) ON DELETE SET NULL,
  loading_advice_id UUID REFERENCES public.loading_advices(id) ON DELETE SET NULL,
  party_id UUID REFERENCES public.parties(id) ON DELETE SET NULL,
  party_or_payee_name TEXT NOT NULL DEFAULT '',
  vehicle_no TEXT NOT NULL DEFAULT '',
  amount NUMERIC(12,2) NOT NULL CHECK (amount > 0),
  payment_mode TEXT NOT NULL CHECK (payment_mode IN ('cash', 'upi', 'bank_transfer', 'cheque', 'other')),
  reference_no TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 3. INDEXES
-- ----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_loading_advices_date ON public.loading_advices(advice_date DESC);
CREATE INDEX IF NOT EXISTS idx_loading_advices_vehicle ON public.loading_advices(vehicle_no);
CREATE INDEX IF NOT EXISTS idx_loading_advices_ms ON public.loading_advices(ms_name);

CREATE INDEX IF NOT EXISTS idx_commission_bills_date ON public.commission_bills(bill_date DESC);
CREATE INDEX IF NOT EXISTS idx_commission_bills_truck ON public.commission_bills(truck_no);
CREATE INDEX IF NOT EXISTS idx_commission_bills_advice ON public.commission_bills(loading_advice_id);
CREATE INDEX IF NOT EXISTS idx_commission_bills_receipt ON public.commission_bills(receipt_status, bill_date);

CREATE INDEX IF NOT EXISTS idx_payments_date ON public.payments(payment_date DESC);
CREATE INDEX IF NOT EXISTS idx_payments_bill ON public.payments(commission_bill_id);
CREATE INDEX IF NOT EXISTS idx_payments_advice ON public.payments(loading_advice_id);
CREATE INDEX IF NOT EXISTS idx_payments_direction ON public.payments(direction);

-- ----------------------------------------------------------------------------
-- 4. UPDATED_AT TRIGGER & NEW USER PROFILE TRIGGER
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'profiles', 'settings', 'parties', 'vehicles', 'drivers',
    'loading_advices', 'commission_bills', 'payments'
  ]
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_updated_at ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE TRIGGER trg_%I_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();',
      tbl, tbl
    );
  END LOOP;
END;
$$;

-- Automatically create a profile row when a new auth user is created.
-- The very first user created becomes 'admin'; subsequent users default to 'staff'.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  existing_count INTEGER;
  assigned_role TEXT;
BEGIN
  SELECT COUNT(*) INTO existing_count FROM public.profiles;
  IF existing_count = 0 THEN
    assigned_role := 'admin';
  ELSE
    assigned_role := COALESCE(NEW.raw_user_meta_data->>'role', 'staff');
    IF assigned_role NOT IN ('admin', 'staff') THEN
      assigned_role := 'staff';
    END IF;
  END IF;

  INSERT INTO public.profiles (id, email, full_name, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    assigned_role
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ----------------------------------------------------------------------------
-- 5. HELPER FUNCTIONS & SEQUENCE RPCs
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_authenticated_user()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_active = TRUE
  );
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin' AND is_active = TRUE
  );
$$;

-- Peek next numbers without incrementing sequences
CREATE OR REPLACE FUNCTION public.peek_next_numbers()
RETURNS TABLE (next_advice_no BIGINT, next_bill_no BIGINT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  la_last BIGINT;
  la_called BOOLEAN;
  cb_last BIGINT;
  cb_called BOOLEAN;
BEGIN
  IF NOT public.is_authenticated_user() THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT last_value, is_called INTO la_last, la_called FROM public.loading_advice_no_seq;
  SELECT last_value, is_called INTO cb_last, cb_called FROM public.commission_bill_no_seq;

  next_advice_no := CASE WHEN la_called THEN la_last + 1 ELSE la_last END;
  next_bill_no := CASE WHEN cb_called THEN cb_last + 1 ELSE cb_last END;
  RETURN NEXT;
END;
$$;

-- Admin-only: configure starting sequence numbers
CREATE OR REPLACE FUNCTION public.configure_sequence_starts(
  p_advice_start BIGINT,
  p_bill_start BIGINT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  max_advice BIGINT;
  max_bill BIGINT;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only admin can configure sequence starting numbers';
  END IF;

  IF p_advice_start < 1 OR p_bill_start < 1 THEN
    RAISE EXCEPTION 'Starting numbers must be >= 1';
  END IF;

  SELECT COALESCE(MAX(advice_no), 0) INTO max_advice FROM public.loading_advices;
  SELECT COALESCE(MAX(bill_no), 0) INTO max_bill FROM public.commission_bills;

  IF p_advice_start <= max_advice THEN
    RAISE EXCEPTION 'Loading advice start (%) must be greater than existing max advice_no (%)', p_advice_start, max_advice;
  END IF;

  IF p_bill_start <= max_bill THEN
    RAISE EXCEPTION 'Commission bill start (%) must be greater than existing max bill_no (%)', p_bill_start, max_bill;
  END IF;

  PERFORM setval('public.loading_advice_no_seq', p_advice_start, FALSE);
  PERFORM setval('public.commission_bill_no_seq', p_bill_start, FALSE);

  UPDATE public.settings
  SET
    loading_advice_start_no = p_advice_start,
    commission_bill_start_no = p_bill_start,
    updated_at = NOW()
  WHERE id = 1;
END;
$$;

-- ----------------------------------------------------------------------------
-- 6. ROW LEVEL SECURITY (RLS) ON EVERY TABLE
--    Logged-in active users: SELECT / INSERT / UPDATE
--    Admin only: DELETE (and settings/profiles management)
-- ----------------------------------------------------------------------------

-- 6.1 profiles
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "profiles_select_auth" ON public.profiles;
CREATE POLICY "profiles_select_auth" ON public.profiles
  FOR SELECT USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "profiles_insert_own_or_admin" ON public.profiles;
CREATE POLICY "profiles_insert_own_or_admin" ON public.profiles
  FOR INSERT WITH CHECK (auth.uid() = id OR public.is_admin());

DROP POLICY IF EXISTS "profiles_update_admin_only" ON public.profiles;
CREATE POLICY "profiles_update_admin_only" ON public.profiles
  FOR UPDATE USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "profiles_delete_admin_only" ON public.profiles;
CREATE POLICY "profiles_delete_admin_only" ON public.profiles
  FOR DELETE USING (public.is_admin());

-- 6.2 settings
ALTER TABLE public.settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "settings_select_auth" ON public.settings;
CREATE POLICY "settings_select_auth" ON public.settings
  FOR SELECT USING (public.is_authenticated_user());

DROP POLICY IF EXISTS "settings_insert_admin_only" ON public.settings;
CREATE POLICY "settings_insert_admin_only" ON public.settings
  FOR INSERT WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "settings_update_admin_only" ON public.settings;
CREATE POLICY "settings_update_admin_only" ON public.settings
  FOR UPDATE USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "settings_delete_admin_only" ON public.settings;
CREATE POLICY "settings_delete_admin_only" ON public.settings
  FOR DELETE USING (public.is_admin());

-- 6.3 Standard operational tables: parties, vehicles, drivers, loading_advices, commission_bills, payments
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'parties', 'vehicles', 'drivers', 'loading_advices', 'commission_bills', 'payments'
  ]
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', tbl);

    EXECUTE format('DROP POLICY IF EXISTS "%I_select_auth" ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE POLICY "%I_select_auth" ON public.%I FOR SELECT USING (public.is_authenticated_user());',
      tbl, tbl
    );

    EXECUTE format('DROP POLICY IF EXISTS "%I_insert_auth" ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE POLICY "%I_insert_auth" ON public.%I FOR INSERT WITH CHECK (public.is_authenticated_user());',
      tbl, tbl
    );

    EXECUTE format('DROP POLICY IF EXISTS "%I_update_auth" ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE POLICY "%I_update_auth" ON public.%I FOR UPDATE USING (public.is_authenticated_user()) WITH CHECK (public.is_authenticated_user());',
      tbl, tbl
    );

    EXECUTE format('DROP POLICY IF EXISTS "%I_delete_admin" ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE POLICY "%I_delete_admin" ON public.%I FOR DELETE USING (public.is_admin());',
      tbl, tbl
    );
  END LOOP;
END;
$$;
