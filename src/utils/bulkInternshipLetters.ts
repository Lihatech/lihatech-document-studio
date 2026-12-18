import { SSF } from 'xlsx/xlsx.mjs';
import type { Letter } from '../types';
import type { EmployeeProfile } from '../lib/documentStudio';
import { getOfferSalaryBreakdown } from './compensation';
import { INTENT_DEFAULTS } from './letterOfIntent';

export const INTERNSHIP_HEADERS = ['Candidate Name', 'Designation', 'Department', 'Start Date', 'End Date', 'Duration', 'Location', 'Stipend', 'No Stipend', 'Employee ID', 'Student ID', 'College Name / Address', 'Address To', 'Mode', 'Probation', 'Notice Period', 'Reporting Instructions', 'Issue Date', 'Authorized Signatory', 'Include Stamp', 'Include Signature'];
export function letterImportHeaders(type: Letter['letterType']) {
  if (type === 'Internship Offer') return INTERNSHIP_HEADERS;
  const common=['Candidate Name','Employee ID','Designation','Department','Start Date'];
  const ending=['Issue Date','Authorized Signatory','Include Stamp','Include Signature'];
  if (type === 'Job Offer') return [...common,'Annual Salary','Basic Monthly','HRA Monthly','Special Allowance Monthly','Other Allowance Monthly','Employer PF Monthly','Employer ESIC Monthly','Other Benefits Monthly','Location','Employment Type','Address','Date of Birth','Parent Name','Aadhaar','UAN ESIC','Skill Category','Reporting To','Probation','Working Days','Working Hours','Notice Period',...ending];
  if (type === 'Letter of Intent') return ['Candidate Name','Employee ID','Designation','Greeting Name','Duration','Start Date','Location','Acceptance Deadline','Acceptance Time','Signatory Designation',...ending];
  return [...common,'End Date',...(type === 'Experience Certificate' ? ['Conduct Statement'] : []),...ending];
}
export interface InternshipImportRow { rowNumber: number; letter: Letter; errors: string[] }
const key = (value: unknown) => String(value ?? '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');

export function internshipDate(value: unknown): string {
  if (value === undefined || value === null || value === '') return '';
  if (typeof value === 'number') {
    const parsed = value >= 1 && value <= 2958465 ? SSF.parse_date_code(value) : null;
    return parsed ? internshipDate(`${parsed.y}-${String(parsed.m).padStart(2,'0')}-${String(parsed.d).padStart(2,'0')}`) : '';
  }
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? '' : value.toISOString().slice(0,10);
  const text = String(value).trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return '';
  const parsed = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0,10) === text ? text : '';
}

export function parseInternshipRows(table: unknown[][], defaults: Partial<Letter>, employees: EmployeeProfile[] = [], type: Letter['letterType'] = 'Internship Offer'): InternshipImportRow[] {
  if (table.length < 2) throw new Error('The sheet needs a header row and at least one person.');
  const headers = table[0].map(key);
  const namedHeaders=headers.filter(Boolean);
  if (new Set(namedHeaders).size !== namedHeaders.length) throw new Error('The sheet has duplicate column headers. Use each template header once.');
  if (!headers.some(header => ['candidatename','name','employeeid'].includes(header))) throw new Error('Use the template headers, including Candidate Name or Employee ID.');
  const rows = table.slice(1).map((cells,index) => ({cells,rowNumber:index+2})).filter(row => row.cells.some(cell => String(cell ?? '').trim()));
  if (!rows.length) throw new Error('The sheet contains no people.');
  if (rows.length > 200) throw new Error('Import up to 200 people at a time.');
  const seen = new Set<string>();
  return rows.map(({cells,rowNumber}) => {
    const errors: string[] = [];
    const cell = (...names: string[]): unknown => {
      for (const name of names) { const index=headers.indexOf(key(name)); if (index >= 0 && cells[index] !== undefined && cells[index] !== '') return cells[index]; }
      return '';
    };
    const text = (...names: string[]) => String(cell(...names)).trim();
    const bool = (name: string, fallback: boolean) => {
      const value=text(name).toLowerCase();
      if (!value) return fallback;
      if (['yes','true','1'].includes(value)) return true;
      if (['no','false','0'].includes(value)) return false;
      errors.push(`${name} must be Yes or No.`); return fallback;
    };
    const employeeId = text('Employee ID');
    const profile = employees.find(person => person.employeeId.toLowerCase() === employeeId.toLowerCase());
    if (employeeId && !profile) errors.push('Employee ID does not match a saved People profile.');
    const candidateName=text('Candidate Name','Name') || profile?.employeeName || '';
    if (profile && candidateName.toLowerCase() !== profile.employeeName.trim().toLowerCase()) errors.push('Candidate Name does not match the selected Employee ID.');
    const startDate=internshipDate(cell('Start Date') || profile?.dateOfJoining || defaults.startDate);
    const rawEnd=cell('End Date') || profile?.endDate || defaults.endDate;
    const endDate=internshipDate(rawEnd);
    const rawIssue=cell('Issue Date') || defaults.issueDate;
    const issueDate=internshipDate(rawIssue);
    const noStipend=bool('No Stipend', profile?.noStipend ?? defaults.noStipend ?? false);
    if (noStipend && /[1-9]/.test(text('Stipend'))) errors.push('Clear Stipend when No Stipend is Yes.');
    const profileStipend=profile?.personnelType === 'intern' ? profile.stipend || (profile.basicSalary ? String(profile.basicSalary) : '') : '';
    const stipend=noStipend ? 'No-Stipend' : text('Stipend') || profileStipend || defaults.stipend || '';
    const addressTo=text('Address To').toLowerCase() || profile?.addressTo || defaults.addressTo || 'candidate';
    if (!['college','candidate'].includes(addressTo)) errors.push('Address To must be candidate or college.');
    const letter: Letter = {
      id:crypto.randomUUID(), letterType:type, personnelType:type === 'Internship Offer' ? 'intern' : profile?.personnelType || 'employee',
      employeeId:profile?.employeeId, studentId:text('Student ID') || profile?.studentId || undefined,
      candidateName, designation:text('Designation','Role') || profile?.designation || defaults.designation || '',
      department:text('Department') || profile?.department || defaults.department || '',
      startDate,endDate,issueDate,createdAt:new Date().toISOString(),companyName:defaults.companyName || '',
      duration:text('Duration') || profile?.duration || defaults.duration || '',
      location:text('Location') || profile?.location || defaults.location || '',
      collegeName:text('College Name / Address','College Name','Address') || profile?.address || '',
      addressTo:addressTo === 'college' ? 'college' : 'candidate',
      mode:text('Mode') || profile?.mode || defaults.mode || 'Hybrid',
      probation:text('Probation') || profile?.probation || defaults.probation || '',
      noticePeriod:text('Notice Period') || profile?.noticePeriod || defaults.noticePeriod || '',
      reportingInstructions:text('Reporting Instructions') || profile?.reportingInstructions || defaults.reportingInstructions || '',
      stipend,noStipend,authorizedSignatory:text('Authorized Signatory') || defaults.authorizedSignatory || '',
      includeStamp:bool('Include Stamp',defaults.includeStamp ?? true),
      includeSignature:bool('Include Signature',defaults.includeSignature ?? true),
    };
    if (!candidateName) errors.push('Candidate Name is required.');
    if (!letter.designation.trim()) errors.push('Designation is required.');
    if (type !== 'Letter of Intent' && !letter.department.trim()) errors.push('Department is required.');
    if (!startDate && (type !== 'Letter of Intent' || cell('Start Date'))) errors.push('Start Date must be a valid YYYY-MM-DD date or Excel date.');
    if (rawEnd && !endDate) errors.push('End Date is invalid.');
    if (endDate && startDate && endDate < startDate) errors.push('End Date is before Start Date.');
    if (!issueDate) errors.push('Issue Date is invalid.');
    if (type === 'Internship Offer' && !letter.duration && !endDate) errors.push('Provide Duration or End Date.');
    if (!letter.duration && startDate && endDate) letter.duration=`${Math.round((Date.parse(endDate)-Date.parse(startDate))/86400000)+1} days`;
    if (['Internship Offer','Job Offer','Letter of Intent'].includes(type) && !letter.location?.trim()) errors.push('Location is required.');
    if (type === 'Internship Offer') {
      if (!noStipend && !stipend.trim()) errors.push('Provide Stipend or set No Stipend to Yes.');
      else if (!noStipend && (!/^(?:₹\s*|INR\s*|Rs\.?\s*)?[\d,]+(?:\s*(?:\/\s*month|per\s+month|monthly))?$/i.test(stipend.trim()) || !Number.isSafeInteger(Number(stipend.replace(/[^0-9]/g,''))) || Number(stipend.replace(/[^0-9]/g,''))<=0)) errors.push('Stipend must be a positive whole monthly amount, for example 15000 per month.');
    } else {
      letter.noStipend=undefined;
      letter.stipend=undefined;
      if (['Experience Certificate','Relieving Letter'].includes(type) && !endDate) errors.push('End Date is required.');
      if (type === 'Experience Certificate') letter.conductStatement=text('Conduct Statement') || defaults.conductStatement;
      if (type === 'Letter of Intent') {
        letter.duration=text('Duration') || defaults.duration || INTENT_DEFAULTS.duration;
        letter.location=text('Location') || defaults.location || INTENT_DEFAULTS.location;
        letter.intentGreetingName=text('Greeting Name');
        letter.intentAcceptanceDate=internshipDate(cell('Acceptance Deadline') || defaults.intentAcceptanceDate || issueDate);
        const rawTime=cell('Acceptance Time');
        // Excel stores time-only cells as fractions of a day.
        const minutes=typeof rawTime==='number' && rawTime>=0 && rawTime<1 ? Math.round(rawTime*1440) : null;
        letter.intentAcceptanceTime=minutes===null ? text('Acceptance Time') || defaults.intentAcceptanceTime || INTENT_DEFAULTS.acceptanceTime : `${String(Math.floor(minutes/60)).padStart(2,'0')}:${String(minutes%60).padStart(2,'0')}`;
        letter.intentSignatoryDesignation=text('Signatory Designation') || defaults.intentSignatoryDesignation || INTENT_DEFAULTS.signatoryDesignation;
        if (!letter.intentAcceptanceDate || letter.intentAcceptanceDate<issueDate) errors.push('Acceptance Deadline must be a valid date on or after Issue Date.');
        if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(letter.intentAcceptanceTime)) errors.push('Acceptance Time must be HH:MM in 24-hour IST, for example 18:00.');
      }
      if (type === 'Job Offer') {
        const money=(name:string, fallback=0) => {
          const raw=text(name);
          if (!raw) return fallback;
          const value=Number(raw.replace(/,/g,''));
          if (!/^[\d,]+(?:\.\d{1,2})?$/.test(raw) || !Number.isFinite(value) || value<0) { errors.push(`${name} must be a non-negative amount.`);return 0; }
          return value;
        };
        const annual=money('Annual Salary',profile?.annualCTC || Number((defaults.stipend || '').replace(/[^0-9]/g,'')));
        if (!Number.isSafeInteger(annual) || annual<=0) errors.push('Annual Salary must be a positive whole annual amount.');
        letter.stipend=String(annual);
        letter.customSalaryEnabled=true;
        letter.salaryAutoBasic=!text('Basic Monthly');letter.salaryAutoHra=!text('HRA Monthly');letter.salaryAutoSpecial=!text('Special Allowance Monthly');
        letter.customBasicMonthly=text('Basic Monthly') ? money('Basic Monthly') : undefined;
        letter.customHraMonthly=text('HRA Monthly') ? money('HRA Monthly') : undefined;
        letter.customSpecialMonthly=text('Special Allowance Monthly') ? money('Special Allowance Monthly') : undefined;
        letter.customOtherMonthly=money('Other Allowance Monthly');letter.customEmployerPFMonthly=money('Employer PF Monthly');letter.customEmployerESICMonthly=money('Employer ESIC Monthly');letter.customOtherBenefitsMonthly=money('Other Benefits Monthly');
        const salary=getOfferSalaryBreakdown(letter);
        if (!salary.valid) errors.push('Salary components must be non-negative and total the monthly CTC (annual salary ÷ 12, rounded).');
        letter.customBasicMonthly=salary.basicPay;letter.customHraMonthly=salary.hra;letter.customSpecialMonthly=salary.specialAllowance;
        letter.employmentType=text('Employment Type') || defaults.employmentType || 'Full-time';
        letter.dob=internshipDate(cell('Date of Birth')) || undefined;
        if (cell('Date of Birth') && !letter.dob) errors.push('Date of Birth is invalid.');
        letter.parentName=text('Parent Name') || defaults.parentName;
        letter.aadhaar=text('Aadhaar') || defaults.aadhaar;letter.uanEsic=text('UAN ESIC') || defaults.uanEsic;
        letter.skillCategory=text('Skill Category') || defaults.skillCategory;letter.reportingTo=text('Reporting To') || defaults.reportingTo;
        letter.workingDays=text('Working Days') || defaults.workingDays;letter.workingHours=text('Working Hours') || defaults.workingHours;
      }
    }
    if (!letter.authorizedSignatory.trim()) errors.push('Authorized Signatory is required.');
    if (letter.studentId && !/^LT-STU-[0-9]+$/.test(letter.studentId)) errors.push('Student ID is invalid.');
    if (addressTo === 'college' && !letter.collegeName) errors.push('College Name / Address is required for college letters.');
    const identity=(profile?.employeeId || employeeId).toLowerCase() || letter.studentId || JSON.stringify([candidateName.toLowerCase(),letter.designation.toLowerCase(),startDate,endDate,letter.collegeName]);
    if (seen.has(identity)) errors.push('Duplicate person/letter in this file.');
    seen.add(identity);
    return {rowNumber,letter,errors};
  });
}
