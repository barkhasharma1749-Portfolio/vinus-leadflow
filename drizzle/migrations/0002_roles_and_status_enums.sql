ALTER TYPE public.app_role RENAME VALUE 'manager' TO 'sales_manager';
ALTER TYPE public.app_role RENAME VALUE 'marketing_executive' TO 'marketing';
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'director';
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'hr';
ALTER TYPE public.followup_status ADD VALUE IF NOT EXISTS 'cancelled';
ALTER TYPE public.project_status ADD VALUE IF NOT EXISTS 'active';
ALTER TYPE public.project_status ADD VALUE IF NOT EXISTS 'inactive';
ALTER TYPE public.activity_type ADD VALUE IF NOT EXISTS 'edited';