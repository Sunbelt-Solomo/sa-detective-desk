import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';

const DiscordCallback = () => {
  const navigate = useNavigate();
  const ran = useRef(false);

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;

    const run = async () => {
      const params = new URLSearchParams(window.location.search);
      const code = params.get('code');
      if (!code) {
        toast.error('Discord sign-in was cancelled.');
        navigate('/auth', { replace: true });
        return;
      }

      const { data, error } = await supabase.functions.invoke('discord-auth', {
        body: {
          action: 'callback',
          code,
          redirect_uri: `${window.location.origin}/auth/discord/callback`,
        },
      });

      if (error || !data?.access_token) {
        toast.error(data?.error || 'Discord sign-in failed.');
        navigate('/auth', { replace: true });
        return;
      }

      await supabase.auth.setSession({
        access_token: data.access_token,
        refresh_token: data.refresh_token,
      });

      if (!data.granted) {
        toast.info('No access roles found in Discord. Awaiting approval.');
        navigate('/pending', { replace: true });
      } else {
        toast.success('Signed in via Discord');
        navigate('/', { replace: true });
      }
    };

    run();
  }, [navigate]);

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center gap-4">
      <Loader2 className="w-8 h-8 animate-spin text-primary" />
      <p className="text-sm text-muted-foreground">Verifying your Discord roles...</p>
    </div>
  );
};

export default DiscordCallback;
