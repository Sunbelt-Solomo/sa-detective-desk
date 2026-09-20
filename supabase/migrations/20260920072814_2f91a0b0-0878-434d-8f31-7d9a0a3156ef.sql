CREATE TABLE public.discord_role_mappings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  department_id uuid NOT NULL REFERENCES public.departments(id) ON DELETE CASCADE,
  guild_id text NOT NULL,
  guild_name text,
  discord_role_id text NOT NULL,
  discord_role_name text,
  rank_name text,
  app_role public.app_role,
  priority integer NOT NULL DEFAULT 0,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE (guild_id, discord_role_id)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.discord_role_mappings TO authenticated;
GRANT ALL ON public.discord_role_mappings TO service_role;

ALTER TABLE public.discord_role_mappings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated can view discord role mappings"
ON public.discord_role_mappings FOR SELECT TO authenticated USING (true);

CREATE POLICY "System admins can manage discord role mappings"
ON public.discord_role_mappings FOR ALL TO authenticated
USING (public.has_role(auth.uid(), 'system_admin'))
WITH CHECK (public.has_role(auth.uid(), 'system_admin'));

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS discord_id text;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS discord_username text;
CREATE UNIQUE INDEX IF NOT EXISTS profiles_discord_id_key ON public.profiles (discord_id) WHERE discord_id IS NOT NULL;