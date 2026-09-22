import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { format } from 'date-fns';
import saspBadge from '@/assets/sasp-badge.png';

interface CustodyTransfer {
  id: string;
  transfer_date: string;
  from_officer_name: string | null;
  to_officer_name: string | null;
  reason: string | null;
  notes: string | null;
}

interface EvidenceItem {
  id: string;
  description: string;
  evidence_type: string;
  location: string;
  collected_date: string;
  collectedByName: string;
  currentCustodianName: string | null;
  image_url?: string | null;
  custodyTransfers?: CustodyTransfer[];
}

interface NoteItem {
  id: string;
  content: string;
  created_at: string;
  authorName: string;
}

interface ActivityItem {
  id: string;
  activity_type: string;
  description: string;
  created_at: string;
  user_name: string;
}

interface CaseData {
  case_number: string;
  title: string;
  status: string;
  priority: string;
  description: string | null;
  location: string | null;
  created_at: string;
  updated_at: string;
  closed_at: string | null;
  leadDetective: string;
  assignedOfficers: string[];
  evidence: EvidenceItem[];
  notes: NoteItem[];
  departmentName?: string | null;
  departmentLogoUrl?: string | null;
  suspects?: string[] | null;
  victims?: string[] | null;
  persons_of_interest?: string[] | null;
}

interface GenerateReportParams {
  caseData: CaseData;
  activities: ActivityItem[];
}

// Helper to load image as base64
async function loadImageAsBase64(url: string): Promise<string | null> {
  try {
    const response = await fetch(url);
    const blob = await response.blob();
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export async function generateCaseReport({ caseData, activities }: GenerateReportParams): Promise<void> {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  let yPos = 20;

  // Helper function to add new page if needed
  const checkPageBreak = (requiredSpace: number) => {
    if (yPos + requiredSpace > pageHeight - 20) {
      doc.addPage();
      yPos = 20;
    }
  };

  // Header with logo
  try {
    const logoData = await loadImageAsBase64(caseData.departmentLogoUrl || saspBadge);
    if (logoData) {
      const fmt = logoData.startsWith('data:image/jpeg') || logoData.startsWith('data:image/jpg') ? 'JPEG' : 'PNG';
      doc.addImage(logoData, fmt, pageWidth / 2 - 15, yPos - 5, 30, 30);
      yPos += 28;
    }
  } catch {
    // Continue without logo if it fails
  }

  doc.setFontSize(10);
  doc.setTextColor(100);
  doc.text('CONFIDENTIAL - LAW ENFORCEMENT SENSITIVE', pageWidth / 2, yPos, { align: 'center' });
  yPos += 8;

  doc.setFontSize(18);
  doc.setTextColor(0);
  doc.setFont('helvetica', 'bold');
  doc.text(caseData.departmentName || 'San Andreas', pageWidth / 2, yPos, { align: 'center' });
  yPos += 7;

  doc.setFontSize(14);
  doc.text('Case Report', pageWidth / 2, yPos, { align: 'center' });
  yPos += 8;

  doc.setFontSize(12);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(60);
  doc.text(caseData.case_number, pageWidth / 2, yPos, { align: 'center' });
  yPos += 15;

  // Case Title
  doc.setFontSize(16);
  doc.setTextColor(0);
  doc.setFont('helvetica', 'bold');
  doc.text(caseData.title, 14, yPos);
  yPos += 10;

  // Status and Priority badges
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  const statusText = `Status: ${caseData.status.toUpperCase()}`;
  const priorityText = `Priority: ${caseData.priority.toUpperCase()}`;
  doc.text(`${statusText}  |  ${priorityText}`, 14, yPos);
  yPos += 12;

  // Case Details Section
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('Case Details', 14, yPos);
  yPos += 6;

  doc.setDrawColor(200);
  doc.line(14, yPos, pageWidth - 14, yPos);
  yPos += 6;

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');

  const details = [
    ['Department:', caseData.departmentName || 'Not specified'],
    ['Lead Detective:', caseData.leadDetective],
    ['Location:', caseData.location || 'Not specified'],
    ['Opened:', format(new Date(caseData.created_at), 'MMMM d, yyyy HH:mm')],
    ['Last Updated:', format(new Date(caseData.updated_at), 'MMMM d, yyyy HH:mm')],
  ];

  if (caseData.closed_at) {
    details.push(['Closed:', format(new Date(caseData.closed_at), 'MMMM d, yyyy HH:mm')]);
  }

  if (caseData.assignedOfficers.length > 0) {
    details.push(['Assigned Officers:', caseData.assignedOfficers.join(', ')]);
  }

  if (caseData.suspects && caseData.suspects.length > 0) {
    details.push(['Suspects:', caseData.suspects.join(', ')]);
  }

  if (caseData.victims && caseData.victims.length > 0) {
    details.push(['Victims:', caseData.victims.join(', ')]);
  }

  if (caseData.persons_of_interest && caseData.persons_of_interest.length > 0) {
    details.push(['Persons of Interest:', caseData.persons_of_interest.join(', ')]);
  }


  details.forEach(([label, value]) => {
    doc.setFont('helvetica', 'bold');
    doc.text(label, 14, yPos);
    doc.setFont('helvetica', 'normal');
    doc.text(value, 55, yPos);
    yPos += 6;
  });
  yPos += 6;

  // Description
  if (caseData.description) {
    checkPageBreak(30);
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.text('Description', 14, yPos);
    yPos += 6;
    doc.line(14, yPos, pageWidth - 14, yPos);
    yPos += 6;

    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    const descLines = doc.splitTextToSize(caseData.description, pageWidth - 28);
    doc.text(descLines, 14, yPos);
    yPos += descLines.length * 5 + 10;
  }

  // Notes Section (moved before evidence)
  if (caseData.notes.length > 0) {
    checkPageBreak(40);
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.text(`Case Notes (${caseData.notes.length} entries)`, 14, yPos);
    yPos += 6;
    doc.line(14, yPos, pageWidth - 14, yPos);
    yPos += 4;

    autoTable(doc, {
      startY: yPos,
      head: [['Date', 'Author', 'Note']],
      body: caseData.notes.map(n => [
        format(new Date(n.created_at), 'MMM d, yyyy HH:mm'),
        n.authorName,
        n.content,
      ]),
      styles: { fontSize: 8, cellPadding: 2 },
      headStyles: { fillColor: [60, 60, 60] },
      margin: { left: 14, right: 14 },
      columnStyles: {
        2: { cellWidth: 100 },
      },
    });

    yPos = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;
  }

  // Activity Timeline Section (moved before evidence)
  if (activities.length > 0) {
    checkPageBreak(40);
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.text(`Activity Timeline (${activities.length} events)`, 14, yPos);
    yPos += 6;
    doc.line(14, yPos, pageWidth - 14, yPos);
    yPos += 4;

    autoTable(doc, {
      startY: yPos,
      head: [['Date', 'Activity', 'By']],
      body: activities.map(a => [
        format(new Date(a.created_at), 'MMM d, yyyy HH:mm'),
        a.description,
        a.user_name,
      ]),
      styles: { fontSize: 8, cellPadding: 2 },
      headStyles: { fillColor: [60, 60, 60] },
      margin: { left: 14, right: 14 },
      columnStyles: {
        1: { cellWidth: 100 },
      },
    });

    yPos = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;
  }

  // Evidence Section (last, with full details and images)
  if (caseData.evidence.length > 0) {
    checkPageBreak(40);
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.text(`Evidence Log (${caseData.evidence.length} items)`, 14, yPos);
    yPos += 6;
    doc.line(14, yPos, pageWidth - 14, yPos);
    yPos += 8;

    for (let i = 0; i < caseData.evidence.length; i++) {
      const evidence = caseData.evidence[i];
      
      // Calculate space needed for this evidence item
      const descLines = doc.splitTextToSize(evidence.description, pageWidth - 28);
      const textHeight = 40 + (descLines.length * 5);
      const imageHeight = evidence.image_url ? 80 : 0;
      const totalHeight = textHeight + imageHeight;
      
      checkPageBreak(totalHeight);

      // Evidence header with type badge
      doc.setFillColor(240, 240, 240);
      doc.roundedRect(14, yPos - 4, pageWidth - 28, 20, 2, 2, 'F');
      
      doc.setFontSize(11);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(0);
      doc.text(`Evidence #${i + 1}: ${evidence.evidence_type.toUpperCase()}`, 18, yPos + 4);
      
      doc.setFontSize(9);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(80);
      doc.text(`Collected: ${evidence.collected_date} | Location: ${evidence.location}`, 18, yPos + 11);
      yPos += 20;

      // Collected by
      doc.setFontSize(9);
      doc.setTextColor(100);
      doc.text(`Collected by: ${evidence.collectedByName}`, 14, yPos);
      yPos += 8;

      // Full description
      doc.setFontSize(10);
      doc.setTextColor(0);
      doc.setFont('helvetica', 'normal');
      doc.text(descLines, 14, yPos);
      yPos += descLines.length * 5 + 6;

      // Image (if available)
      if (evidence.image_url) {
        const imageData = await loadImageAsBase64(evidence.image_url);
        if (imageData) {
          checkPageBreak(75);
          try {
            // Add border around image area
            doc.setDrawColor(200);
            doc.setLineWidth(0.5);
            doc.roundedRect(14, yPos, 70, 65, 2, 2, 'S');
            
            // Add image
            doc.addImage(imageData, 'JPEG', 15, yPos + 1, 68, 63);
            
            doc.setFontSize(8);
            doc.setTextColor(120);
            doc.text('Evidence Photo', 14, yPos + 70);
            yPos += 78;
          } catch (imgError) {
            doc.setFontSize(8);
            doc.setTextColor(120);
            doc.text('[Image could not be loaded]', 14, yPos);
            yPos += 8;
          }
        }
      }

      // Chain of Custody section for this evidence
      if (evidence.custodyTransfers && evidence.custodyTransfers.length > 0) {
        checkPageBreak(30);
        
        doc.setFontSize(9);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(60);
        doc.text('Chain of Custody:', 14, yPos);
        yPos += 5;

        autoTable(doc, {
          startY: yPos,
          head: [['Date', 'From', 'To', 'Reason', 'Notes']],
          body: evidence.custodyTransfers.map(t => [
            format(new Date(t.transfer_date), 'MMM d, yyyy HH:mm'),
            t.from_officer_name || 'N/A',
            t.to_officer_name || 'N/A',
            t.reason || '-',
            t.notes || '-',
          ]),
          styles: { fontSize: 7, cellPadding: 1.5 },
          headStyles: { fillColor: [100, 100, 100] },
          margin: { left: 14, right: 14 },
          columnStyles: {
            0: { cellWidth: 30 },
            1: { cellWidth: 35 },
            2: { cellWidth: 35 },
            3: { cellWidth: 40 },
            4: { cellWidth: 40 },
          },
        });

        yPos = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6;
      } else {
        // Show current custodian if no transfers
        if (evidence.currentCustodianName) {
          doc.setFontSize(9);
          doc.setTextColor(100);
          doc.text(`Current Custodian: ${evidence.currentCustodianName}`, 14, yPos);
          yPos += 6;
        }
      }

      yPos += 8;
    }
  }

  // Footer on each page
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(120);
    doc.text(
      `Generated on ${format(new Date(), 'MMMM d, yyyy HH:mm')} | Page ${i} of ${pageCount}`,
      pageWidth / 2,
      pageHeight - 10,
      { align: 'center' }
    );
  }

  // Save the PDF
  doc.save(`${caseData.case_number}-report.pdf`);
}