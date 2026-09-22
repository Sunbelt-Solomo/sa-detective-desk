
CREATE TABLE public.discord_notification_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  department_id uuid NOT NULL REFERENCES public.departments(id) ON DELETE CASCADE,
  guild_id text,
  channel_id text NOT NULL,
  role_id text,
  enabled boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (department_id)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.discord_notification_settings TO authenticated;
GRANT ALL ON public.discord_notification_settings TO service_role;

ALTER TABLE public.discord_notification_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can view notification settings"
ON public.discord_notification_settings FOR SELECT TO authenticated
USING (
  public.has_role(auth.uid(), 'system_admin')
  OR (public.has_role(auth.uid(), 'admin') AND public.user_can_access_department(auth.uid(), department_id))
);

CREATE POLICY "Admins can manage notification settings"
ON public.discord_notification_settings FOR INSERT TO authenticated
WITH CHECK (
  public.has_role(auth.uid(), 'system_admin')
  OR (public.has_role(auth.uid(), 'admin') AND public.user_can_access_department(auth.uid(), department_id))
);

CREATE POLICY "Admins can update notification settings"
ON public.discord_notification_settings FOR UPDATE TO authenticated
USING (
  public.has_role(auth.uid(), 'system_admin')
  OR (public.has_role(auth.uid(), 'admin') AND public.user_can_access_department(auth.uid(), department_id))
);

CREATE POLICY "Admins can delete notification settings"
ON public.discord_notification_settings FOR DELETE TO authenticated
USING (
  public.has_role(auth.uid(), 'system_admin')
  OR (public.has_role(auth.uid(), 'admin') AND public.user_can_access_department(auth.uid(), department_id))
);

CREATE TRIGGER update_discord_notification_settings_updated_at
BEFORE UPDATE ON public.discord_notification_settings
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
