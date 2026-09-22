-- ========== ENUMS ==========
CREATE TYPE public.app_role AS ENUM ('admin','manager','sales_executive','marketing_executive');
CREATE TYPE public.lead_status AS ENUM ('new','contacted','qualified','interested','site_visit_planned','site_visit_done','negotiation','booking','closed_won','lost','not_interested','wrong_number','duplicate','future_requirement');
CREATE TYPE public.lead_source AS ENUM ('meta_ads','google_ads','website','whatsapp','organic','referral','property_portal','walk_in','calling','other');
CREATE TYPE public.property_type AS ENUM ('residential','commercial','plots','farmhouse','investment');
CREATE TYPE public.project_status AS ENUM ('upcoming','under_construction','ready_to_move','sold_out','on_hold');
CREATE TYPE public.followup_type AS ENUM ('call','whatsapp','email','meeting','site_visit','other');
CREATE TYPE public.followup_status AS ENUM ('pending','completed','missed','rescheduled');
CREATE TYPE public.visit_status AS ENUM ('planned','confirmed','completed','cancelled','rescheduled','no_show');
CREATE TYPE public.activity_type AS ENUM ('created','status_change','assignment','note','call_note','whatsapp_note','follow_up','site_visit','update','task');

-- ========== PROFILES ==========
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid UNIQUE,
  full_name text NOT NULL,
  email text NOT NULL UNIQUE,
  mobile text,
  -- display-only directory role; access control uses public.user_roles
  team_role public.app_role NOT NULL DEFAULT 'sales_executive',
  is_active boolean NOT NULL DEFAULT true,
  avatar_url text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- ========== ROLES ==========
CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;

CREATE OR REPLACE FUNCTION public.current_profile_id()
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT id FROM public.profiles WHERE user_id = auth.uid()
$$;

CREATE OR REPLACE FUNCTION public.can_view_all_leads()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = auth.uid()
      AND role IN ('admin','manager','marketing_executive')
  )
$$;

CREATE POLICY "Authenticated can read profiles" ON public.profiles FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users update own profile" ON public.profiles FOR UPDATE TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Admins manage profiles" ON public.profiles FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'manager'))
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'manager'));

CREATE POLICY "Users read own roles" ON public.user_roles FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.has_role(auth.uid(),'admin'));

-- ========== PROJECTS ==========
CREATE TABLE public.projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  developer text,
  location text,
  sector text,
  property_type public.property_type NOT NULL DEFAULT 'residential',
  configuration text,
  price_min numeric,
  price_max numeric,
  area text,
  possession text,
  rera_number text,
  status public.project_status NOT NULL DEFAULT 'under_construction',
  description text,
  image_url text,
  brochure_url text,
  website_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.projects TO authenticated;
GRANT ALL ON public.projects TO service_role;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authenticated read projects" ON public.projects FOR SELECT TO authenticated USING (true);
CREATE POLICY "Staff write projects" ON public.projects FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'manager') OR public.has_role(auth.uid(),'marketing_executive'))
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'manager') OR public.has_role(auth.uid(),'marketing_executive'));

-- ========== CAMPAIGNS ==========
CREATE TABLE public.campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  platform public.lead_source NOT NULL DEFAULT 'meta_ads',
  project_id uuid REFERENCES public.projects(id) ON DELETE SET NULL,
  budget numeric,
  spend numeric DEFAULT 0,
  start_date date,
  end_date date,
  is_active boolean NOT NULL DEFAULT true,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.campaigns TO authenticated;
GRANT ALL ON public.campaigns TO service_role;
ALTER TABLE public.campaigns ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authenticated read campaigns" ON public.campaigns FOR SELECT TO authenticated USING (true);
CREATE POLICY "Staff write campaigns" ON public.campaigns FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'manager') OR public.has_role(auth.uid(),'marketing_executive'))
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'manager') OR public.has_role(auth.uid(),'marketing_executive'));

-- ========== LEADS ==========
CREATE SEQUENCE public.lead_code_seq START 1001;
CREATE TABLE public.leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_code text NOT NULL UNIQUE DEFAULT ('VC-' || lpad(nextval('public.lead_code_seq')::text, 5, '0')),
  full_name text NOT NULL,
  mobile text NOT NULL,
  whatsapp text,
  email text,
  city text,
  project_id uuid REFERENCES public.projects(id) ON DELETE SET NULL,
  property_type public.property_type,
  configuration text,
  budget_min numeric,
  budget_max numeric,
  source public.lead_source NOT NULL DEFAULT 'other',
  campaign_id uuid REFERENCES public.campaigns(id) ON DELETE SET NULL,
  status public.lead_status NOT NULL DEFAULT 'new',
  owner_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  requirement_notes text,
  last_contacted_at timestamptz,
  next_follow_up_at timestamptz,
  -- integration-ready fields (Meta / Google / WhatsApp / website forms)
  external_ref text,
  raw_payload jsonb,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX leads_status_idx ON public.leads(status);
CREATE INDEX leads_owner_idx ON public.leads(owner_id);
CREATE INDEX leads_created_idx ON public.leads(created_at DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.leads TO authenticated;
GRANT ALL ON public.leads TO service_role;
ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read leads" ON public.leads FOR SELECT TO authenticated
  USING (public.can_view_all_leads() OR owner_id = public.current_profile_id());
CREATE POLICY "Insert leads" ON public.leads FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Update leads" ON public.leads FOR UPDATE TO authenticated
  USING (public.can_view_all_leads() OR owner_id = public.current_profile_id());
CREATE POLICY "Delete leads" ON public.leads FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'manager'));

-- ========== LEAD ACTIVITIES ==========
CREATE TABLE public.lead_activities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id uuid NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
  type public.activity_type NOT NULL DEFAULT 'note',
  title text NOT NULL,
  body text,
  actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX lead_activities_lead_idx ON public.lead_activities(lead_id, created_at DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.lead_activities TO authenticated;
GRANT ALL ON public.lead_activities TO service_role;
ALTER TABLE public.lead_activities ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read activities" ON public.lead_activities FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.leads l WHERE l.id = lead_id AND (public.can_view_all_leads() OR l.owner_id = public.current_profile_id())));
CREATE POLICY "Insert activities" ON public.lead_activities FOR INSERT TO authenticated WITH CHECK (true);

-- ========== FOLLOW UPS ==========
CREATE TABLE public.follow_ups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id uuid NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
  due_at timestamptz NOT NULL,
  type public.followup_type NOT NULL DEFAULT 'call',
  status public.followup_status NOT NULL DEFAULT 'pending',
  notes text,
  outcome text,
  assigned_to uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX follow_ups_due_idx ON public.follow_ups(due_at);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.follow_ups TO authenticated;
GRANT ALL ON public.follow_ups TO service_role;
ALTER TABLE public.follow_ups ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read follow_ups" ON public.follow_ups FOR SELECT TO authenticated
  USING (public.can_view_all_leads() OR assigned_to = public.current_profile_id());
CREATE POLICY "Write follow_ups" ON public.follow_ups FOR ALL TO authenticated
  USING (public.can_view_all_leads() OR assigned_to = public.current_profile_id())
  WITH CHECK (true);

-- ========== SITE VISITS ==========
CREATE TABLE public.site_visits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id uuid NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
  project_id uuid REFERENCES public.projects(id) ON DELETE SET NULL,
  visit_at timestamptz NOT NULL,
  salesperson_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  pickup_required boolean NOT NULL DEFAULT false,
  pickup_address text,
  status public.visit_status NOT NULL DEFAULT 'planned',
  feedback text,
  next_action text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX site_visits_date_idx ON public.site_visits(visit_at);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.site_visits TO authenticated;
GRANT ALL ON public.site_visits TO service_role;
ALTER TABLE public.site_visits ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read site_visits" ON public.site_visits FOR SELECT TO authenticated
  USING (public.can_view_all_leads() OR salesperson_id = public.current_profile_id());
CREATE POLICY "Write site_visits" ON public.site_visits FOR ALL TO authenticated
  USING (public.can_view_all_leads() OR salesperson_id = public.current_profile_id())
  WITH CHECK (true);

-- ========== CUSTOMERS ==========
CREATE TABLE public.customers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id uuid REFERENCES public.leads(id) ON DELETE SET NULL,
  full_name text NOT NULL,
  mobile text,
  email text,
  city text,
  project_id uuid REFERENCES public.projects(id) ON DELETE SET NULL,
  unit_number text,
  booking_amount numeric,
  deal_value numeric,
  booking_date date,
  owner_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.customers TO authenticated;
GRANT ALL ON public.customers TO service_role;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read customers" ON public.customers FOR SELECT TO authenticated
  USING (public.can_view_all_leads() OR owner_id = public.current_profile_id());
CREATE POLICY "Write customers" ON public.customers FOR ALL TO authenticated
  USING (public.can_view_all_leads() OR owner_id = public.current_profile_id())
  WITH CHECK (true);

-- ========== updated_at trigger ==========
CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;
CREATE TRIGGER leads_touch BEFORE UPDATE ON public.leads FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER projects_touch BEFORE UPDATE ON public.projects FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- ========== NEW USER HANDLER ==========
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  existing public.profiles%ROWTYPE;
  assigned public.app_role;
BEGIN
  SELECT * INTO existing FROM public.profiles WHERE lower(email) = lower(NEW.email) LIMIT 1;

  IF NOT EXISTS (SELECT 1 FROM public.user_roles) THEN
    assigned := 'admin';
  ELSE
    assigned := COALESCE(existing.team_role, 'sales_executive');
  END IF;

  IF existing.id IS NOT NULL THEN
    UPDATE public.profiles
      SET user_id = NEW.id,
          full_name = COALESCE(NULLIF(NEW.raw_user_meta_data->>'full_name',''), existing.full_name),
          team_role = assigned
      WHERE id = existing.id;
  ELSE
    INSERT INTO public.profiles (user_id, full_name, email, team_role)
    VALUES (NEW.id, COALESCE(NULLIF(NEW.raw_user_meta_data->>'full_name',''), split_part(NEW.email,'@',1)), NEW.email, assigned);
  END IF;

  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, assigned)
  ON CONFLICT (user_id, role) DO NOTHING;

  RETURN NEW;
END; $$;

CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();