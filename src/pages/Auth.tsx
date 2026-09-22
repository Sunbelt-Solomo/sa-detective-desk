import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Shield, Loader2 } from 'lucide-react';
import viceValleyLogoAsset from '@/assets/vice-valley-logo.png.asset.json';
const saspBadge = viceValleyLogoAsset.url;
import { toast } from 'sonner';

const Auth = () => {
  const navigate = useNavigate();
  const { user, loading, isAuthorized, isPending } = useAuth();
  const [redirecting, setRedirecting] = useState(false);

  useEffect(() => {
    if (loading) return;
    if (user) {
      if (isAuthorized) navigate('/', { replace: true });
      else if (isPending) navigate('/pending', { replace: true });
    }
  }, [user, loading, isAuthorized, isPending, navigate]);

  const handleDiscordLogin = async () => {
    setRedirecting(true);
    const { data, error } = await supabase.functions.invoke('discord-auth', {
      body: {
        action: 'authorize_url',
        redirect_uri: `${window.location.origin}/auth/discord/callback`,
      },
    });
    if (error || !data?.url) {
      toast.error('Could not start Discord sign-in. Please try again.');
      setRedirecting(false);
      return;
    }
    window.location.href = data.url;
  };

  if (loading || user) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex">
      {/* Left Panel - Branding */}
      <div className="hidden lg:flex lg:w-1/2 bg-sidebar border-r border-sidebar-border flex-col items-center justify-center p-12">
        <img
          src={saspBadge}
          alt="Vice Valley Roleplay"
          className="w-48 h-48 object-contain mb-8"
        />
        <h1 className="text-2xl font-bold text-foreground text-center mb-2">
          Vice Valley Roleplay
        </h1>
        <p className="text-lg text-primary font-medium mb-4">Case Management System</p>
        <p className="text-sm text-muted-foreground text-center max-w-sm">
          Multi-Department Law Enforcement Platform — Authorized Personnel Only
        </p>
        <div className="mt-12 flex items-center gap-2 text-xs text-muted-foreground">
          <Shield className="w-4 h-4" />
          <span>CLASSIFIED SYSTEM ACCESS</span>
        </div>
      </div>

      {/* Right Panel - Discord Sign In */}
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="w-full max-w-md">
          <div className="lg:hidden flex flex-col items-center mb-8">
            <img
              src={saspBadge}
              alt="State Case Management"
              className="w-24 h-24 object-contain mb-4"
            />
            <h1 className="text-xl font-bold text-foreground">Vice Valley Roleplay</h1>
          </div>

          <div className="glass-panel p-8">
            <h2 className="text-xl font-bold text-foreground mb-2">Personnel Login</h2>
            <p className="text-sm text-muted-foreground mb-6">
              Sign in with Discord. Your department, rank and access level are taken from your
              Discord roles.
            </p>

            <Button
              onClick={handleDiscordLogin}
              disabled={redirecting}
              className="w-full h-12 gap-2 bg-[#5865F2] text-white hover:bg-[#4752C4]"
            >
              {redirecting ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <svg viewBox="0 0 127 96" className="w-5 h-5 fill-current" aria-hidden="true">
                  <path d="M107.7 8.07A105.15 105.15 0 0 0 81.47 0a72.06 72.06 0 0 0-3.36 6.83 97.68 97.68 0 0 0-29.11 0A72.37 72.37 0 0 0 45.64 0a105.89 105.89 0 0 0-26.25 8.09C2.79 32.65-1.71 56.6.54 80.21a105.73 105.73 0 0 0 32.17 16.15 77.7 77.7 0 0 0 6.89-11.11 68.42 68.42 0 0 1-10.85-5.18c.91-.66 1.8-1.34 2.66-2a75.57 75.57 0 0 0 64.32 0c.87.71 1.76 1.39 2.66 2a68.68 68.68 0 0 1-10.87 5.19 77 77 0 0 0 6.89 11.1 105.25 105.25 0 0 0 32.19-16.14c2.64-27.38-4.51-51.11-18.9-72.14ZM42.45 65.69C36.18 65.69 31 60 31 53s5-12.74 11.43-12.74S54 46 53.89 53s-5.05 12.69-11.44 12.69Zm42.24 0C78.41 65.69 73.25 60 73.25 53s5-12.74 11.44-12.74S96.23 46 96.12 53s-5.04 12.69-11.43 12.69Z" />
                </svg>
              )}
              Continue with Discord
            </Button>

            <p className="text-xs text-muted-foreground mt-6 text-center">
              No roles in a linked Discord server? Your account will wait for admin approval.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Auth;
