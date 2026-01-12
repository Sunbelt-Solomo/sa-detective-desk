import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { MainLayout } from '@/components/layout/MainLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  ArrowLeft,
  Shield,
  Star,
  StarOff,
  User,
  Phone,
  Calendar,
  FileText,
  Loader2,
  Edit,
  Link as LinkIcon,
  AlertTriangle,
  Briefcase,
} from 'lucide-react';
import { toast } from 'sonner';
import { format } from 'date-fns';

type InformantStatus = 'active' | 'inactive' | 'unreliable' | 'deceased';

const statusStyles: Record<InformantStatus, string> = {
  active: 'bg-success/20 text-success border-success/30',
  inactive: 'bg-muted text-muted-foreground border-border',
  unreliable: 'bg-warning/20 text-warning border-warning/30',
  deceased: 'bg-destructive/20 text-destructive border-destructive/30',
};

function ReliabilityStars({ rating }: { rating: number | null }) {
  if (rating === null) return <span className="text-muted-foreground text-sm">Not rated</span>;
  
  return (
    <div className="flex items-center gap-1">
      {[1, 2, 3, 4, 5].map((star) => (
        star <= rating ? (
          <Star key={star} className="w-5 h-5 fill-primary text-primary" />
        ) : (
          <StarOff key={star} className="w-5 h-5 text-muted-foreground/50" />
        )
      ))}
    </div>
  );
}

function LinkToCaseDialog({ informantId }: { informantId: string }) {
  const [open, setOpen] = useState(false);
  const [caseId, setCaseId] = useState('');
  const [contribution, setContribution] = useState('');
  
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const { data: cases } = useQuery({
    queryKey: ['available-cases-for-informant', informantId],
    queryFn: async () => {
      // Get already linked cases
      const { data: linkedCases } = await supabase
        .from('case_informants')
        .select('case_id')
        .eq('informant_id', informantId);
      
      const linkedIds = linkedCases?.map(c => c.case_id) || [];
      
      // Get all cases not already linked
      let query = supabase
        .from('cases')
        .select('id, case_number, title')
        .order('created_at', { ascending: false });
      
      if (linkedIds.length > 0) {
        query = query.not('id', 'in', `(${linkedIds.join(',')})`);
      }
      
      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
    enabled: open,
  });

  const linkMutation = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error('Not authenticated');
      
      const { error } = await supabase.from('case_informants').insert({
        case_id: caseId,
        informant_id: informantId,
        contribution: contribution || null,
        added_by: user.id,
      });
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['informant', informantId] });
      toast.success('Informant linked to case');
      setOpen(false);
      setCaseId('');
      setContribution('');
    },
    onError: (error) => {
      toast.error(`Failed to link: ${error.message}`);
    },
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2">
          <LinkIcon className="w-4 h-4" />
          Link to Case
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Link Informant to Case</DialogTitle>
        </DialogHeader>
        <form onSubmit={(e) => { e.preventDefault(); linkMutation.mutate(); }} className="space-y-4">
          <div className="space-y-2">
            <Label>Select Case</Label>
            <Select value={caseId} onValueChange={setCaseId}>
              <SelectTrigger>
                <SelectValue placeholder="Choose a case..." />
              </SelectTrigger>
              <SelectContent>
                {cases?.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.case_number} - {c.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="contribution">Contribution Details</Label>
            <Textarea
              id="contribution"
              value={contribution}
              onChange={(e) => setContribution(e.target.value)}
              placeholder="Describe how this informant assisted the case..."
              rows={3}
            />
          </div>

          <div className="flex justify-end gap-3">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={linkMutation.isPending || !caseId}>
              {linkMutation.isPending && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
              Link to Case
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function EditInformantDialog({ informant, onSuccess }: { informant: any; onSuccess: () => void }) {
  const [open, setOpen] = useState(false);
  const [codeName, setCodeName] = useState(informant.code_name);
  const [realName, setRealName] = useState(informant.real_name || '');
  const [description, setDescription] = useState(informant.description || '');
  const [contactInfo, setContactInfo] = useState(informant.contact_info || '');
  const [status, setStatus] = useState<InformantStatus>(informant.status);
  const [reliabilityRating, setReliabilityRating] = useState<string>(
    informant.reliability_rating?.toString() || ''
  );
  const [handlerId, setHandlerId] = useState<string>(informant.handler_id || '');

  const { data: officers } = useQuery({
    queryKey: ['officers'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('user_id, full_name, rank')
        .order('full_name');
      if (error) throw error;
      return data;
    },
  });

  const updateMutation = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from('confidential_informants')
        .update({
          code_name: codeName,
          real_name: realName || null,
          description: description || null,
          contact_info: contactInfo || null,
          status,
          reliability_rating: reliabilityRating ? parseInt(reliabilityRating) : null,
          handler_id: handlerId || null,
        })
        .eq('id', informant.id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Informant updated');
      setOpen(false);
      onSuccess();
    },
    onError: (error) => {
      toast.error(`Failed to update: ${error.message}`);
    },
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2">
          <Edit className="w-4 h-4" />
          Edit
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Edit Informant</DialogTitle>
        </DialogHeader>
        <form onSubmit={(e) => { e.preventDefault(); updateMutation.mutate(); }} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="edit-codeName">Code Name *</Label>
              <Input
                id="edit-codeName"
                value={codeName}
                onChange={(e) => setCodeName(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-realName">Real Name</Label>
              <Input
                id="edit-realName"
                value={realName}
                onChange={(e) => setRealName(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="edit-description">Description</Label>
            <Textarea
              id="edit-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="edit-contactInfo">Contact Information</Label>
            <Input
              id="edit-contactInfo"
              value={contactInfo}
              onChange={(e) => setContactInfo(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Status</Label>
              <Select value={status} onValueChange={(v) => setStatus(v as InformantStatus)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="inactive">Inactive</SelectItem>
                  <SelectItem value="unreliable">Unreliable</SelectItem>
                  <SelectItem value="deceased">Deceased</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Reliability</Label>
              <Select value={reliabilityRating} onValueChange={setReliabilityRating}>
                <SelectTrigger>
                  <SelectValue placeholder="Select" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">1 - Very Unreliable</SelectItem>
                  <SelectItem value="2">2 - Somewhat Unreliable</SelectItem>
                  <SelectItem value="3">3 - Neutral</SelectItem>
                  <SelectItem value="4">4 - Reliable</SelectItem>
                  <SelectItem value="5">5 - Highly Reliable</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Handler</Label>
            <Select value={handlerId} onValueChange={setHandlerId}>
              <SelectTrigger>
                <SelectValue placeholder="Select handler" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">Unassigned</SelectItem>
                {officers?.map((officer) => (
                  <SelectItem key={officer.user_id} value={officer.user_id}>
                    {officer.full_name} ({officer.rank})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex justify-end gap-3 pt-4">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={updateMutation.isPending || !codeName}>
              {updateMutation.isPending && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
              Save Changes
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function InformantDetailPage() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();

  const { data: informant, isLoading } = useQuery({
    queryKey: ['informant', id],
    queryFn: async () => {
      if (!id) throw new Error('No informant ID');

      const { data, error } = await supabase
        .from('confidential_informants')
        .select('*')
        .eq('id', id)
        .single();
      
      if (error) throw error;

      // Get handler and creator names
      const userIds = [data.handler_id, data.created_by].filter(Boolean) as string[];
      const { data: profiles } = await supabase
        .from('profiles')
        .select('user_id, full_name')
        .in('user_id', userIds);
      
      const profileMap = new Map(profiles?.map(p => [p.user_id, p.full_name]) || []);

      // Get linked cases
      const { data: caseLinks } = await supabase
        .from('case_informants')
        .select('*, cases(id, case_number, title, status)')
        .eq('informant_id', id);

      return {
        ...data,
        handler_name: data.handler_id ? profileMap.get(data.handler_id) : null,
        created_by_name: profileMap.get(data.created_by) || 'Unknown',
        linked_cases: caseLinks || [],
      };
    },
    enabled: !!id,
  });

  const unlinkMutation = useMutation({
    mutationFn: async (caseInformantId: string) => {
      const { error } = await supabase
        .from('case_informants')
        .delete()
        .eq('id', caseInformantId);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['informant', id] });
      toast.success('Case unlinked');
    },
    onError: (error) => {
      toast.error(`Failed to unlink: ${error.message}`);
    },
  });

  if (isLoading) {
    return (
      <MainLayout>
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      </MainLayout>
    );
  }

  if (!informant) {
    return (
      <MainLayout>
        <div className="text-center py-12">
          <AlertTriangle className="w-12 h-12 text-warning mx-auto mb-4" />
          <h1 className="text-xl font-bold text-foreground mb-2">Informant Not Found</h1>
          <p className="text-muted-foreground mb-4">The requested CI record could not be located.</p>
          <Link to="/informants" className="text-primary hover:underline">
            Return to CI Database
          </Link>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      {/* Back Button */}
      <Link 
        to="/informants" 
        className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-6 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to CI Database
      </Link>

      {/* Header */}
      <div className="glass-panel p-6 mb-6">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-6">
          <div className="flex items-start gap-4">
            <div className="p-3 rounded-xl bg-primary/10">
              <Shield className="w-8 h-8 text-primary" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-foreground">{informant.code_name}</h1>
              {informant.real_name && (
                <p className="text-sm text-muted-foreground mt-1">
                  Real Name: <span className="text-warning">{informant.real_name}</span>
                </p>
              )}
              <div className="flex items-center gap-2 mt-2">
                <Badge variant="outline" className={statusStyles[informant.status as InformantStatus]}>
                  {informant.status}
                </Badge>
              </div>
            </div>
          </div>
          <div className="flex gap-2">
            <EditInformantDialog 
              informant={informant} 
              onSuccess={() => queryClient.invalidateQueries({ queryKey: ['informant', id] })} 
            />
            <LinkToCaseDialog informantId={id!} />
          </div>
        </div>

        {/* Info Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="flex items-start gap-2">
            <Star className="w-4 h-4 text-primary mt-0.5" />
            <div>
              <p className="text-xs text-muted-foreground">Reliability</p>
              <ReliabilityStars rating={informant.reliability_rating} />
            </div>
          </div>
          <div className="flex items-start gap-2">
            <User className="w-4 h-4 text-primary mt-0.5" />
            <div>
              <p className="text-xs text-muted-foreground">Handler</p>
              <p className="text-sm font-medium">{informant.handler_name || 'Unassigned'}</p>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <Phone className="w-4 h-4 text-primary mt-0.5" />
            <div>
              <p className="text-xs text-muted-foreground">Contact</p>
              <p className="text-sm font-medium">{informant.contact_info || 'Not provided'}</p>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <Calendar className="w-4 h-4 text-primary mt-0.5" />
            <div>
              <p className="text-xs text-muted-foreground">Registered</p>
              <p className="text-sm font-medium">{format(new Date(informant.created_at), 'MMM d, yyyy')}</p>
            </div>
          </div>
        </div>

        {/* Description */}
        {informant.description && (
          <div className="mt-6 pt-6 border-t border-border">
            <div className="flex items-center gap-2 mb-2">
              <FileText className="w-4 h-4 text-primary" />
              <p className="text-sm font-medium">Notes</p>
            </div>
            <p className="text-sm text-muted-foreground">{informant.description}</p>
          </div>
        )}
      </div>

      {/* Linked Cases */}
      <div className="glass-panel p-6">
        <div className="flex items-center gap-2 mb-4">
          <Briefcase className="w-5 h-5 text-primary" />
          <h2 className="text-lg font-semibold">Linked Cases</h2>
          <span className="text-sm text-muted-foreground">({informant.linked_cases?.length || 0})</span>
        </div>

        {informant.linked_cases && informant.linked_cases.length > 0 ? (
          <div className="space-y-3">
            {informant.linked_cases.map((link: any) => (
              <div key={link.id} className="p-4 bg-muted rounded-lg border border-border">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <Link 
                      to={`/cases/${link.cases.id}`}
                      className="text-sm font-medium text-foreground hover:text-primary transition-colors"
                    >
                      {link.cases.case_number} - {link.cases.title}
                    </Link>
                    {link.contribution && (
                      <p className="text-sm text-muted-foreground mt-1">{link.contribution}</p>
                    )}
                    <p className="text-xs text-muted-foreground mt-2">
                      Linked {format(new Date(link.added_at), 'MMM d, yyyy')}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => unlinkMutation.mutate(link.id)}
                    disabled={unlinkMutation.isPending}
                    className="text-muted-foreground hover:text-destructive"
                  >
                    Unlink
                  </Button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-8">
            <Briefcase className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
            <p className="text-muted-foreground">No cases linked to this informant</p>
            <p className="text-sm text-muted-foreground">Use "Link to Case" to associate this CI with cases</p>
          </div>
        )}
      </div>
    </MainLayout>
  );
}
