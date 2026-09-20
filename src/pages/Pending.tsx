import { Navigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Shield, Clock, LogOut, Loader2 } from 'lucide-react';
import saspBadge from '@/assets/sasp-badge.png';

const Pending = () => {
  const { user, isPending, loading, signOut, profile } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  // If not logged in, redirect to auth
  if (!user) {
    return <Navigate to="/auth" replace />;
  }

  // If already authorized, redirect to dashboard
  if (!isPending) {
    return <Navigate to="/" replace />;
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-8">
      <div className="max-w-md w-full text-center">
        <img 
          src={saspBadge} 
          alt="AG Office - Case Commander" 
          className="w-32 h-32 object-contain mx-auto mb-6 opacity-50"
        />
        
        <div className="glass-panel p-8">
          <div className="w-16 h-16 rounded-full bg-warning/20 flex items-center justify-center mx-auto mb-6">
            <Clock className="w-8 h-8 text-warning" />
          </div>
          
          <h1 className="text-2xl font-bold text-foreground mb-2">
            Access Pending Approval
          </h1>
          
          <p className="text-muted-foreground mb-6">
            Your account has been created, but you need to be approved by an administrator 
            before you can access case files.
          </p>

          {profile && (
            <div className="bg-muted rounded-lg p-4 mb-6 text-left">
              <p className="text-sm text-muted-foreground mb-1">Registered as:</p>
              <p className="font-medium text-foreground">{profile.full_name}</p>
              <p className="text-sm text-muted-foreground">{profile.rank} • {profile.badge_number}</p>
            </div>
          )}

          <div className="space-y-3">
            <Button
              onClick={() => window.location.reload()}
              className="w-full bg-secondary text-secondary-foreground hover:bg-secondary/80"
            >
              Check Status
            </Button>
            
            <Button
              onClick={() => signOut()}
              variant="ghost"
              className="w-full text-muted-foreground hover:text-foreground"
            >
              <LogOut className="w-4 h-4 mr-2" />
              Sign Out
            </Button>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-center gap-2 text-xs text-muted-foreground">
          <Shield className="w-4 h-4" />
          <span>Contact your supervisor for access approval</span>
        </div>
      </div>
    </div>
  );
};

export default Pending;
