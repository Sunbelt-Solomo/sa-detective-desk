import { Case } from '@/types/case';

export const mockCases: Case[] = [
  {
    id: '1',
    caseNumber: 'SASP-DB-2026-0001',
    title: 'Vinewood Hills Armed Robbery',
    description: 'Armed robbery at a high-end jewelry store in Vinewood Hills. Suspects fled in a black sedan heading eastbound on Route 68.',
    status: 'active',
    priority: 'high',
    leadDetective: 'Det. Marcus Chen',
    assignedOfficers: ['Ofc. Sarah Williams', 'Ofc. James Rodriguez'],
    createdAt: '2026-01-08T14:30:00Z',
    updatedAt: '2026-01-10T09:15:00Z',
    suspects: ['Unknown Male #1 - 6ft, medium build', 'Unknown Male #2 - 5\'10", stocky build'],
    victims: ['Vinewood Luxury Jewelers'],
    location: 'Vinewood Hills, Los Santos',
    evidence: [
      {
        id: 'e1',
        caseId: '1',
        type: 'physical',
        description: 'Shell casings - 9mm, recovered from scene',
        location: 'Evidence Locker B-12',
        collectedBy: 'CSI Thompson',
        collectedDate: '2026-01-08',
        chainOfCustody: ['CSI Thompson', 'Evidence Clerk Martinez']
      },
      {
        id: 'e2',
        caseId: '1',
        type: 'digital',
        description: 'CCTV footage from store cameras',
        location: 'Digital Evidence Server',
        collectedBy: 'Det. Chen',
        collectedDate: '2026-01-08',
        chainOfCustody: ['Det. Chen']
      }
    ],
    notes: [
      {
        id: 'n1',
        caseId: '1',
        author: 'Det. Marcus Chen',
        content: 'Witness interview scheduled for 01/11 at 1400 hours.',
        createdAt: '2026-01-09T16:00:00Z'
      }
    ]
  },
  {
    id: '2',
    caseNumber: 'SASP-DB-2026-0002',
    title: 'Del Perro Pier Homicide',
    description: 'Body discovered beneath Del Perro Pier. Victim identified as Michael Torres, 34. COD pending autopsy results.',
    status: 'open',
    priority: 'critical',
    leadDetective: 'Det. Angela Foster',
    assignedOfficers: ['Ofc. David Kim', 'Ofc. Rachel Green'],
    createdAt: '2026-01-10T06:45:00Z',
    updatedAt: '2026-01-10T18:30:00Z',
    suspects: [],
    victims: ['Michael Torres'],
    location: 'Del Perro Pier, Los Santos',
    evidence: [
      {
        id: 'e3',
        caseId: '2',
        type: 'forensic',
        description: 'Blood samples collected from scene',
        location: 'Forensics Lab',
        collectedBy: 'CSI Anderson',
        collectedDate: '2026-01-10',
        chainOfCustody: ['CSI Anderson', 'Lab Tech Williams']
      }
    ],
    notes: []
  },
  {
    id: '3',
    caseNumber: 'SASP-DB-2025-0847',
    title: 'Paleto Bay Drug Trafficking',
    description: 'Investigation into suspected drug trafficking operation based out of Paleto Bay marina. Multiple seizures documented.',
    status: 'closed',
    priority: 'high',
    leadDetective: 'Det. Robert Hayes',
    assignedOfficers: ['Ofc. Maria Santos', 'Ofc. Thomas Wright'],
    createdAt: '2025-11-15T10:00:00Z',
    updatedAt: '2026-01-05T14:00:00Z',
    closedAt: '2026-01-05T14:00:00Z',
    suspects: ['Carlos Mendez', 'Victor Reyes'],
    victims: [],
    location: 'Paleto Bay Marina',
    evidence: [
      {
        id: 'e4',
        caseId: '3',
        type: 'physical',
        description: 'Seized narcotics - 15kg cocaine',
        location: 'Secure Evidence Vault',
        collectedBy: 'Det. Hayes',
        collectedDate: '2025-12-20',
        chainOfCustody: ['Det. Hayes', 'Evidence Clerk Johnson']
      }
    ],
    notes: [
      {
        id: 'n2',
        caseId: '3',
        author: 'Det. Robert Hayes',
        content: 'Case closed. Both suspects convicted and sentenced.',
        createdAt: '2026-01-05T14:00:00Z'
      }
    ]
  },
  {
    id: '4',
    caseNumber: 'SASP-DB-2024-0312',
    title: 'Mirror Park Missing Persons',
    description: 'Investigation into the disappearance of Jennifer Walsh, 28. Last seen leaving work at a local coffee shop.',
    status: 'cold',
    priority: 'medium',
    leadDetective: 'Det. Angela Foster',
    assignedOfficers: ['Ofc. Kevin Moore'],
    createdAt: '2024-08-22T09:30:00Z',
    updatedAt: '2025-02-15T11:00:00Z',
    suspects: [],
    victims: ['Jennifer Walsh'],
    location: 'Mirror Park, Los Santos',
    evidence: [
      {
        id: 'e5',
        caseId: '4',
        type: 'document',
        description: 'Cell phone records - last ping location',
        location: 'Case File',
        collectedBy: 'Det. Foster',
        collectedDate: '2024-08-25',
        chainOfCustody: ['Det. Foster']
      }
    ],
    notes: []
  },
  {
    id: '5',
    caseNumber: 'SASP-DB-2026-0003',
    title: 'Sandy Shores Vehicle Theft Ring',
    description: 'Investigation into organized vehicle theft operation in Sandy Shores area. Multiple high-end vehicles reported stolen.',
    status: 'open',
    priority: 'medium',
    leadDetective: 'Det. Marcus Chen',
    assignedOfficers: ['Ofc. Lisa Park'],
    createdAt: '2026-01-09T11:00:00Z',
    updatedAt: '2026-01-10T16:45:00Z',
    suspects: ['Unknown - organized group suspected'],
    victims: ['Multiple vehicle owners'],
    location: 'Sandy Shores',
    evidence: [],
    notes: []
  }
];
