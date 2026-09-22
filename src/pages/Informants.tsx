import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { MainLayout } from '@/components/layout/MainLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { 
  Plus, 
  Search, 
  Star, 
  StarOff,
  Loader2,
  Eye,
  Edit,
  Phone,
  Shield
} from 'lucide-react';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { Link } from 'react-router-dom';

type InformantStatus = 'active' | 'inactive' | 'unreliable' | 'deceased';

interface Informant {
  id: string;
  code_name: string;
  real_name: string | null;
  description: string | null;
  contact_info: string | null;
  status: InformantStatus;
  reliability_rating: number | null;
  handler_id: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
  handler_name?: string;
  created_by_name?: string;
  case_count?: number;
}

const statusStyles: Record<InformantStatus, string> = {
  active: 'bg-success/20 text-success border-success/30',
  inactive: 'bg-muted text-muted-foreground border-border',
  unreliable: 'bg-warning/20 text-warning border-warning/30',
  deceased: 'bg-destructive/20 text-destructive border-destructive/30',
};

function ReliabilityStars({ rating }: { rating: number | null }) {
  if (rating === null) return <span className="text-muted-foreground text-xs">Not rated</span>;
  
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((star) => (
        star <= rating ? (
          <Star key={star} className="w-3.5 h-3.5 fill-primary text-primary" />
        ) : (
          <StarOff key={star} className="w-3.5 h-3.5 text-muted-foreground/50" />
        )
      ))}
    </div>
  );
}

function AddInformantDialog() {
  const [open, setOpen] = useState(false);
  const [codeName, setCodeName] = useState('');
  const [realName, setRealName] = useState('');
  const [description, setDescription] = useState('');
  const [contactInfo, setContactInfo] = useState('');
  const [status, setStatus] = useState<InformantStatus>('active');
  const [reliabilityRating, setReliabilityRating] = useState<string>('');
  const [handlerId, setHandlerId] = useState<string>('');
  
  const { user, department, profile } = useAuth();
  const queryClient = useQueryClient();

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

  const createMutation = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error('Not authenticated');
      
      const { error } = await supabase.from('confidential_informants').insert({
        code_name: codeName,
        real_name: realName || null,
        description: description || null,
        contact_info: contactInfo || null,
        status,
        reliability_rating: reliabilityRating ? parseInt(reliabilityRating) : null,
        handler_id: handlerId || null,
        created_by: user.id,
        department_id: department?.id ?? profile?.department_id ?? null,
      });
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['informants'] });
      toast.success('Confidential informant added');
      setOpen(false);
      resetForm();
    },
    onError: (error) => {
      toast.error(`Failed to add informant: ${error.message}`);
    },
  });

  const resetForm = () => {
    setCodeName('');
    setRealName('');
    setDescription('');
    setContactInfo('');
    setStatus('active');
    setReliabilityRating('');
    setHandlerId('');
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="gap-2">
          <Plus className="w-4 h-4" />
          Add Informant
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-primary" />
            Register Confidential Informant
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={(e) => { e.preventDefault(); createMutation.mutate(); }} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="codeName">Code Name *</Label>
              <Input
                id="codeName"
                value={codeName}
                onChange={(e) => setCodeName(e.target.value)}
                placeholder="e.g., RAVEN"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="realName">Real Name (Confidential)</Label>
              <Input
                id="realName"
                value={realName}
                onChange={(e) => setRealName(e.target.value)}
                placeholder="Optional"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Description / Notes</Label>
            <Textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Background information, specialties, areas of operation..."
              rows={3}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="contactInfo">Contact Information</Label>
            <Input
              id="contactInfo"
              value={contactInfo}
              onChange={(e) => setContactInfo(e.target.value)}
              placeholder="Phone, drop location, etc."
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
              <Label>Reliability Rating</Label>
              <Select value={reliabilityRating} onValueChange={setReliabilityRating}>
                <SelectTrigger>
                  <SelectValue placeholder="Select rating" />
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
            <Label>Assigned Handler</Label>
            <Select value={handlerId} onValueChange={setHandlerId}>
              <SelectTrigger>
                <SelectValue placeholder="Select handler (optional)" />
              </SelectTrigger>
              <SelectContent>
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
            <Button type="submit" disabled={createMutation.isPending || !codeName}>
              {createMutation.isPending && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
              Register Informant
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function InformantsPage() {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const { role, profile, department } = useAuth();
  const activeDeptId = department?.id ?? null;

  const { data: informants, isLoading } = useQuery({
    queryKey: ['informants', activeDeptId, role],
    queryFn: async () => {
      let query = supabase
        .from('confidential_informants')
        .select('*')
        .order('created_at', { ascending: false });

      // Filter to the currently selected department
      if (activeDeptId) {
        query = query.eq('department_id', activeDeptId);
      }
      
      
      const { data: informantsData, error } = await query;
      
      if (error) throw error;

      // Get handler and creator profiles
      const userIds = [
        ...informantsData.map(i => i.handler_id).filter(Boolean),
        ...informantsData.map(i => i.created_by),
      ] as string[];

      const { data: profiles } = await supabase
        .from('profiles')
        .select('user_id, full_name')
        .in('user_id', userIds.length > 0 ? userIds : ['']);

      const profileMap = new Map(profiles?.map(p => [p.user_id, p.full_name]) || []);

      // Get case counts
      const { data: caseCounts } = await supabase
        .from('case_informants')
        .select('informant_id');

      const caseCountMap = new Map<string, number>();
      caseCounts?.forEach(c => {
        caseCountMap.set(c.informant_id, (caseCountMap.get(c.informant_id) || 0) + 1);
      });

      return informantsData.map(i => ({
        ...i,
        handler_name: i.handler_id ? profileMap.get(i.handler_id) : null,
        created_by_name: profileMap.get(i.created_by) || 'Unknown',
        case_count: caseCountMap.get(i.id) || 0,
      })) as Informant[];
    },
  });

  const filteredInformants = informants?.filter(i => {
    const matchesSearch = 
      i.code_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      i.real_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      i.description?.toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesStatus = statusFilter === 'all' || i.status === statusFilter;
    
    return matchesSearch && matchesStatus;
  });

  return (
    <MainLayout>
      <div className="mb-6">
        <div className="flex items-center gap-3 mb-2">
          <div className="p-2 rounded-lg bg-primary/10">
            <Shield className="w-6 h-6 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-foreground">Confidential Informants</h1>
            <p className="text-sm text-muted-foreground">Manage CI database and case associations</p>
          </div>
        </div>
      </div>

      {/* Filters and Actions */}
      <div className="glass-panel p-4 mb-6">
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search by code name, real name, or description..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-40">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="inactive">Inactive</SelectItem>
              <SelectItem value="unreliable">Unreliable</SelectItem>
              <SelectItem value="deceased">Deceased</SelectItem>
            </SelectContent>
          </Select>
          <AddInformantDialog />
        </div>
      </div>

      {/* Informants Table */}
      <div className="glass-panel overflow-hidden">
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
          </div>
        ) : filteredInformants && filteredInformants.length > 0 ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Code Name</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Reliability</TableHead>
                <TableHead>Handler</TableHead>
                <TableHead>Cases</TableHead>
                <TableHead>Registered</TableHead>
                <TableHead className="w-20">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredInformants.map((informant) => (
                <TableRow key={informant.id}>
                  <TableCell>
                    <div>
                      <p className="font-medium text-foreground">{informant.code_name}</p>
                      {informant.real_name && (
                        <p className="text-xs text-muted-foreground">{informant.real_name}</p>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className={statusStyles[informant.status]}>
                      {informant.status}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <ReliabilityStars rating={informant.reliability_rating} />
                  </TableCell>
                  <TableCell>
                    <span className="text-sm text-muted-foreground">
                      {informant.handler_name || 'Unassigned'}
                    </span>
                  </TableCell>
                  <TableCell>
                    <span className="text-sm">{informant.case_count}</span>
                  </TableCell>
                  <TableCell>
                    <span className="text-sm text-muted-foreground">
                      {format(new Date(informant.created_at), 'MMM d, yyyy')}
                    </span>
                  </TableCell>
                  <TableCell>
                    <Link to={`/informants/${informant.id}`}>
                      <Button variant="ghost" size="icon" className="h-8 w-8">
                        <Eye className="w-4 h-4" />
                      </Button>
                    </Link>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <div className="text-center py-12">
            <Shield className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-muted-foreground">No confidential informants found</p>
            <p className="text-sm text-muted-foreground">Add your first CI to get started</p>
          </div>
        )}
      </div>
    </MainLayout>
  );
}
