import { useState, useRef, useCallback } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { logCaseActivity } from '@/lib/activityLogger';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { toast } from 'sonner';
import { Plus, Loader2, Upload, X, Image as ImageIcon } from 'lucide-react';
import { Database } from '@/integrations/supabase/types';

type EvidenceType = Database['public']['Enums']['evidence_type'];

const evidenceSchema = z.object({
  description: z.string().trim().min(1, 'Description is required').max(1000),
  evidence_type: z.enum(['physical', 'digital', 'document', 'testimony', 'forensic']),
  location: z.string().trim().min(1, 'Location is required').max(500),
});

interface AddEvidenceFormProps {
  caseId: string;
}

export function AddEvidenceForm({ caseId }: AddEvidenceFormProps) {
  const [open, setOpen] = useState(false);
  const [description, setDescription] = useState('');
  const [evidenceType, setEvidenceType] = useState<EvidenceType>('physical');
  const [location, setLocation] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dropZoneRef = useRef<HTMLDivElement>(null);
  
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const handleImageSelect = useCallback((file: File) => {
    if (!file.type.startsWith('image/')) {
      toast.error('Please select an image file');
      return;
    }
    if (file.size > 10 * 1024 * 1024) { // 10MB limit
      toast.error('Image must be less than 10MB');
      return;
    }
    setImageFile(file);
    const reader = new FileReader();
    reader.onload = (e) => setImagePreview(e.target?.result as string);
    reader.readAsDataURL(file);
  }, []);

  const handlePaste = useCallback((e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;

    for (const item of items) {
      if (item.type.startsWith('image/')) {
        e.preventDefault();
        const file = item.getAsFile();
        if (file) handleImageSelect(file);
        break;
      }
    }
  }, [handleImageSelect]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    
    const file = e.dataTransfer?.files[0];
    if (file && file.type.startsWith('image/')) {
      handleImageSelect(file);
    }
  }, [handleImageSelect]);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const clearImage = () => {
    setImageFile(null);
    setImagePreview(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const uploadImage = async (file: File): Promise<string | null> => {
    const fileExt = file.name.split('.').pop() || 'jpg';
    const fileName = `${caseId}/${crypto.randomUUID()}.${fileExt}`;

    const { error: uploadError } = await supabase.storage
      .from('evidence-images')
      .upload(fileName, file);

    if (uploadError) {
      throw new Error(`Failed to upload image: ${uploadError.message}`);
    }

    const { data: { publicUrl } } = supabase.storage
      .from('evidence-images')
      .getPublicUrl(fileName);

    return publicUrl;
  };

  const addEvidenceMutation = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error('Not authenticated');

      const result = evidenceSchema.safeParse({ description, evidence_type: evidenceType, location });
      if (!result.success) {
        const fieldErrors: Record<string, string> = {};
        result.error.errors.forEach((err) => {
          if (err.path[0]) fieldErrors[err.path[0].toString()] = err.message;
        });
        setErrors(fieldErrors);
        throw new Error('Validation failed');
      }

      setIsUploading(true);
      let imageUrl: string | null = null;

      if (imageFile) {
        imageUrl = await uploadImage(imageFile);
      }

      const { error } = await supabase.from('evidence').insert({
        case_id: caseId,
        description: result.data.description,
        evidence_type: result.data.evidence_type,
        location: result.data.location,
        collected_by: user.id,
        current_custodian_id: user.id, // Set initial custodian to collector
        image_url: imageUrl,
      });

      if (error) throw error;

      // Log activity
      await logCaseActivity({
        caseId,
        userId: user.id,
        activityType: 'evidence_added',
        description: `Added ${result.data.evidence_type} evidence: ${result.data.description.substring(0, 50)}${result.data.description.length > 50 ? '...' : ''}`,
        metadata: { 
          evidence_type: result.data.evidence_type,
          location: result.data.location,
          has_image: !!imageUrl,
        },
      });
    },
    onSuccess: () => {
      toast.success('Evidence logged successfully');
      queryClient.invalidateQueries({ queryKey: ['case', caseId] });
      setDescription('');
      setLocation('');
      setEvidenceType('physical');
      setErrors({});
      clearImage();
      setOpen(false);
    },
    onError: (error) => {
      if (error.message !== 'Validation failed') {
        toast.error('Failed to log evidence', { description: error.message });
      }
    },
    onSettled: () => {
      setIsUploading(false);
    },
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <Plus className="w-4 h-4 mr-2" />
          Add Evidence
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg" onPaste={handlePaste}>
        <DialogHeader>
          <DialogTitle>Log New Evidence</DialogTitle>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            addEvidenceMutation.mutate();
          }}
          className="space-y-4"
        >
          <div className="space-y-2">
            <Label htmlFor="evidence-type">Evidence Type</Label>
            <Select value={evidenceType} onValueChange={(v: EvidenceType) => setEvidenceType(v)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="physical">Physical</SelectItem>
                <SelectItem value="digital">Digital</SelectItem>
                <SelectItem value="document">Document</SelectItem>
                <SelectItem value="testimony">Testimony</SelectItem>
                <SelectItem value="forensic">Forensic</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="evidence-description">Description *</Label>
            <Textarea
              id="evidence-description"
              placeholder="Describe the evidence..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              className={errors.description ? 'border-destructive' : ''}
            />
            {errors.description && <p className="text-sm text-destructive">{errors.description}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="evidence-location">Collection Location *</Label>
            <Input
              id="evidence-location"
              placeholder="Where was this evidence collected?"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className={errors.location ? 'border-destructive' : ''}
            />
            {errors.location && <p className="text-sm text-destructive">{errors.location}</p>}
          </div>

          {/* Image Upload Section */}
          <div className="space-y-2">
            <Label>Image Attachment (Optional)</Label>
            
            {imagePreview ? (
              <div className="relative">
                <img 
                  src={imagePreview} 
                  alt="Evidence preview" 
                  className="w-full max-h-48 object-contain rounded-lg border border-border bg-muted"
                />
                <Button
                  type="button"
                  variant="destructive"
                  size="icon"
                  className="absolute top-2 right-2 h-8 w-8"
                  onClick={clearImage}
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
            ) : (
              <div
                ref={dropZoneRef}
                tabIndex={0}
                onDrop={handleDrop}
                onDragOver={handleDragOver}
                onPaste={handlePaste}
                className="border-2 border-dashed border-border rounded-lg p-6 text-center hover:border-primary/50 hover:bg-muted/50 focus:outline-none focus:ring-2 focus:ring-ring focus:border-primary transition-colors"
              >
                <ImageIcon className="w-8 h-8 mx-auto mb-2 text-muted-foreground" />
                <p className="text-sm text-muted-foreground mb-2">
                  Click here and paste (Ctrl+V), or drag & drop
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={(e) => {
                    e.stopPropagation();
                    fileInputRef.current?.click();
                  }}
                >
                  <Upload className="w-4 h-4 mr-2" />
                  Browse Files
                </Button>
                <p className="text-xs text-muted-foreground mt-2">
                  PNG, JPG, GIF up to 10MB
                </p>
              </div>
            )}
            
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleImageSelect(file);
              }}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={addEvidenceMutation.isPending || isUploading}>
              {(addEvidenceMutation.isPending || isUploading) && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Log Evidence
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
