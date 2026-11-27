-- Migration 001: Fix Supabase permissions and missing tables for Dashboard and Company Domain Subscriptions
-- Run this script in the Supabase SQL Editor (Dashboard > SQL Editor > New query).

-- ----------------------------------------------------------------------------
-- 1. Fix Error 42501: Permission denied for table public.assessment_violations
-- Grant full access to service_role and postgres so backend API can query violations.
-- ----------------------------------------------------------------------------
GRANT ALL ON public.assessment_violations TO service_role;
GRANT ALL ON public.assessment_violations TO postgres;
GRANT ALL ON public.assessment_violations TO authenticated;

ALTER TABLE IF EXISTS public.assessment_violations ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'public' 
      AND tablename = 'assessment_violations' 
      AND policyname = 'service_role_full_access_assessment_violations'
  ) THEN
    CREATE POLICY service_role_full_access_assessment_violations 
      ON public.assessment_violations 
      FOR ALL 
      TO service_role 
      USING (true) 
      WITH CHECK (true);
  END IF;
END $$;


-- ----------------------------------------------------------------------------
-- 2. Fix Error PGRST205: Missing table 'public.company_domain_requests'
-- Analysis: Supabase suggested 'company_access_requests', which stores external company 
-- registration applications (company_name, email, website, contact_number, location, status).
-- In contrast, 'company_domain_requests' stores requests by enrolled companies for custom hiring domains.
-- Therefore, 'company_access_requests' is NOT the same entity; creating 'company_domain_requests' is required.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.company_domain_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid REFERENCES public.companies(id) ON DELETE CASCADE,
  name text NOT NULL,
  note text,
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.company_domain_requests ENABLE ROW LEVEL SECURITY;
GRANT ALL ON public.company_domain_requests TO service_role;
GRANT ALL ON public.company_domain_requests TO postgres;


-- ----------------------------------------------------------------------------
-- 3. Fix Error PGRST205: Missing table 'public.company_selections'
-- Analysis: Supabase suggested 'company_login', which maps auth.users credentials to company IDs.
-- In contrast, 'company_selections' tracks companies selecting students for hire (Hall of Fame).
-- Therefore, 'company_login' is NOT the replacement; creating 'company_selections' is required.
-- ----------------------------------------------------------------------------
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS placed boolean NOT NULL DEFAULT false;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS placed_company_id uuid REFERENCES public.companies(id);
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS placed_company_name text;

CREATE TABLE IF NOT EXISTS public.company_selections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  student_confirmed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(company_id, student_id)
);

ALTER TABLE public.company_selections ENABLE ROW LEVEL SECURITY;
GRANT ALL ON public.company_selections TO service_role;
GRANT ALL ON public.company_selections TO postgres;


-- ----------------------------------------------------------------------------
-- 4. Create public.company_domains (used for active company domain subscriptions)
-- Tracks the free and paid domain tracks selected by companies.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.company_domains (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  domain text NOT NULL,
  type text NOT NULL DEFAULT 'free',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(company_id, domain)
);

ALTER TABLE public.company_domains ENABLE ROW LEVEL SECURITY;
GRANT ALL ON public.company_domains TO service_role;
GRANT ALL ON public.company_domains TO postgres;
