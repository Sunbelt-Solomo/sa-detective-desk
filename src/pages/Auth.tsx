import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Shield, Loader2, Eye, EyeOff } from 'lucide-react';
import saspBadge from '@/assets/sasp-badge.png';
import { toast } from 'sonner';

const Auth = () => {
  const navigate = useNavigate();
  const { user, loading, isAuthorized, isPending, signIn, signUp } = useAuth();
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [selectedDepartment, setSelectedDepartment] = useState('');
  
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Fetch available departments
  const { data: departments } = useQuery({
    queryKey: ['departments'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('departments')
        .select('*')
        .order('name');
      if (error) throw error;
      return data;
    },
  });

  // Handle navigation based on auth state
  useEffect(() => {
    if (loading) return;
    
    if (user) {
      if (isAuthorized) {
        navigate('/', { replace: true });
      } else if (isPending) {
        navigate('/pending', { replace: true });
      }
    }
  }, [user, loading, isAuthorized, isPending, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      if (isLogin) {
        const { error } = await signIn(email, password);
        if (error) {
          toast.error(error.message);
        } else {
          toast.success('Welcome back, Detective');
        }
      } else {
        if (!fullName.trim()) {
          toast.error('Full name is required');
          setSubmitting(false);
          return;
        }
        if (!selectedDepartment) {
          toast.error('Please select a department');
          setSubmitting(false);
          return;
        }
        const { error } = await signUp(email, password, fullName, 'Pending', selectedDepartment);
        if (error) {
          toast.error(error.message);
        } else {
          toast.success('Account created. Please wait for admin approval.');
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  // Show loader while checking auth state
  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  // If already logged in, show loader while navigating
  if (user) {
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
          alt="State Case Management" 
          className="w-48 h-48 object-contain mb-8"
        />
        <h1 className="text-2xl font-bold text-foreground text-center mb-2">
          San Andreas State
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

      {/* Right Panel - Auth Form */}
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="w-full max-w-md">
          {/* Mobile Logo */}
          <div className="lg:hidden flex flex-col items-center mb-8">
            <img 
              src={saspBadge} 
              alt="State Case Management" 
              className="w-24 h-24 object-contain mb-4"
            />
            <h1 className="text-xl font-bold text-foreground">State Case Management</h1>
          </div>

          <div className="glass-panel p-8">
            <h2 className="text-xl font-bold text-foreground mb-2">
              {isLogin ? 'Personnel Login' : 'Request Access'}
            </h2>
            <p className="text-sm text-muted-foreground mb-6">
              {isLogin 
                ? 'Enter your credentials to access case files' 
                : 'Create an account to join your department'}
            </p>

            <form onSubmit={handleSubmit} className="space-y-4">
              {!isLogin && (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="fullName">Full Name</Label>
                    <Input
                      id="fullName"
                      type="text"
                      placeholder="Det. John Smith"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="bg-muted border-border"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="department">Department</Label>
                    <Select value={selectedDepartment} onValueChange={setSelectedDepartment}>
                      <SelectTrigger className="bg-muted border-border">
                        <SelectValue placeholder="Select your department..." />
                      </SelectTrigger>
                      <SelectContent>
                        {departments?.map((dept) => (
                          <SelectItem key={dept.id} value={dept.id}>
                            {dept.name}
                            {dept.division && ` - ${dept.division}`}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </>
              )}

              <div className="space-y-2">
                <Label htmlFor="email">Department Email</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="detective@state.gov"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="bg-muted border-border"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="bg-muted border-border pr-10"
                    required
                    minLength={6}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <Button
                type="submit"
                className="w-full bg-primary text-primary-foreground hover:opacity-90"
                disabled={submitting || loading}
              >
                {submitting ? (
                  <Loader2 className="w-4 h-4 animate-spin mr-2" />
                ) : null}
                {isLogin ? 'Access System' : 'Request Access'}
              </Button>
            </form>

            <div className="mt-6 text-center">
              <button
                type="button"
                onClick={() => setIsLogin(!isLogin)}
                className="text-sm text-primary hover:underline"
              >
                {isLogin ? "Don't have access? Request credentials" : 'Already have access? Login'}
              </button>
            </div>
          </div>

          <p className="mt-6 text-center text-xs text-muted-foreground">
            Unauthorized access is a violation of State Penal Code § 484
          </p>
        </div>
      </div>
    </div>
  );
};

export default Auth;