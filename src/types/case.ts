export type CaseStatus = 'open' | 'closed' | 'cold' | 'active';
export type CasePriority = 'low' | 'medium' | 'high' | 'critical';
export type EvidenceType = 'physical' | 'digital' | 'document' | 'testimony' | 'forensic';

export interface Evidence {
  id: string;
  caseId: string;
  type: EvidenceType;
  description: string;
  location: string;
  collectedBy: string;
  collectedDate: string;
  chainOfCustody: string[];
}

export interface CaseNote {
  id: string;
  caseId: string;
  author: string;
  content: string;
  createdAt: string;
}

export interface Case {
  id: string;
  caseNumber: string;
  title: string;
  description: string;
  status: CaseStatus;
  priority: CasePriority;
  leadDetective: string;
  assignedOfficers: string[];
  createdAt: string;
  updatedAt: string;
  closedAt?: string;
  suspects: string[];
  victims: string[];
  location: string;
  evidence: Evidence[];
  notes: CaseNote[];
}
