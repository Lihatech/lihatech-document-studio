import type { EmployeeProfile } from '../lib/documentStudio';
import type { Letter } from '../types';
import { getOfferSalaryBreakdown } from './compensation';

export const isEmploymentOffer = (letter: Letter) => letter.letterType === 'Job Offer' || letter.letterType === 'Internship Offer';

export function emptyEmployeeProfile(): EmployeeProfile {
  return {
    employeeId: '', employeeName: '', personnelType: 'employee', designation: '', department: '',
    pan: '', dateOfJoining: '', bankAccName: '', location: '', pfAccountNumber: '', uan: '',
    daysInMonth: 30, effectiveWorkDays: 30, lop: 0, basicSalary: 0, hra: 0, allowances: 0, pf: 0, professionalTax: 0,
    probation: '3 months', noticePeriod: '15 days', workingDays: 'Monday to Saturday', workingHours: '10 AM to 5 PM',
  };
}

export function employeeProfileFromOffer(offer: Letter): EmployeeProfile {
  if (!isEmploymentOffer(offer)) throw new Error('Choose a job or internship offer.');
  const intern = offer.letterType === 'Internship Offer';
  const salary = intern ? null : getOfferSalaryBreakdown(offer);
  const stipend = offer.noStipend ? 0 : Number((offer.stipend || '').replace(/[^0-9]/g, ''));
  return {
    ...emptyEmployeeProfile(), sourceOfferId: offer.id,
    employeeName: offer.candidateName, personnelType: intern ? 'intern' : 'employee', studentId: offer.studentId,
    designation: offer.designation, department: offer.department, dateOfJoining: offer.startDate, endDate: offer.endDate,
    location: offer.location || '', address: offer.collegeName, stipend: offer.stipend, duration: offer.duration,
    mode: offer.mode, employmentType: offer.employmentType, dob: offer.dob, parentName: offer.parentName,
    aadhaar: offer.aadhaar, uan: offer.uanEsic || '', skillCategory: offer.skillCategory, reportingTo: offer.reportingTo,
    probation: offer.probation || '3 months', workingDays: offer.workingDays || 'Monday to Saturday', workingHours: offer.workingHours || '10 AM to 5 PM', noticePeriod: offer.noticePeriod || '15 days',
    reportingInstructions: offer.reportingInstructions, noStipend: offer.noStipend, addressTo: offer.addressTo,
    annualCTC: salary?.annualCTC, basicSalary: salary?.basicPay ?? stipend, hra: salary?.hra ?? 0,
    allowances: salary ? salary.specialAllowance + salary.otherAllowance : 0,
    specialAllowance: salary?.specialAllowance, otherAllowance: salary?.otherAllowance,
    employerPF: salary?.employerPF, employerESIC: salary?.employerESIC, otherBenefits: salary?.gratuityProvision,
    salaryAutoBasic: offer.salaryAutoBasic, salaryAutoHra: offer.salaryAutoHra, salaryAutoSpecial: offer.salaryAutoSpecial,
  };
}
