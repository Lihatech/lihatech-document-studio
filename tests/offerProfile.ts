import assert from 'node:assert/strict';
import { employeeProfileFromOffer, emptyEmployeeProfile } from '../src/utils/offerProfile';
import type { Letter } from '../src/types';

const offer: Letter = {
  id:'offer-job', letterType:'Job Offer', candidateName:'Accepted Person', designation:'Engineer', department:'Engineering',
  startDate:'2027-01-05', issueDate:'2026-12-09', createdAt:'2026-12-09T00:00:00Z', companyName:'Company', authorizedSignatory:'Director',
  stipend:'600000', customSalaryEnabled:true, salaryAutoBasic:true, salaryAutoHra:true, salaryAutoSpecial:true,
  customBasicMonthly:25000, customHraMonthly:10000, customSpecialMonthly:15000,
  location:'Remote', collegeName:'Address', dob:'2000-01-01', uanEsic:'123', probation:'3 months',
};
const profile = employeeProfileFromOffer(offer);
assert.equal(profile.employeeId,'','Importing an offer must not allocate an ID');
assert.equal(profile.sourceOfferId,offer.id);
assert.equal(profile.employeeName,offer.candidateName); assert.equal(profile.dateOfJoining,offer.startDate);
assert.equal(profile.basicSalary,25000); assert.equal(profile.hra,10000); assert.equal(profile.allowances,15000); assert.equal(profile.annualCTC,600000);
assert.equal(profile.personnelType,'employee'); assert.equal(profile.address,'Address'); assert.equal(profile.uan,'123');
assert.equal(profile.probation,'3 months');assert.equal(profile.dob,'2000-01-01');
const intern=employeeProfileFromOffer({...offer,id:'intern',letterType:'Internship Offer',stipend:'₹15,000 per month',endDate:'2027-04-04'});
assert.equal(intern.personnelType,'intern');assert.equal(intern.basicSalary,15000);assert.equal(intern.hra,0);assert.equal(intern.annualCTC,undefined);
assert.equal(intern.endDate,'2027-04-04');
const unpaid=employeeProfileFromOffer({...offer,letterType:'Internship Offer',noStipend:true,stipend:'No-Stipend'});
assert.equal(unpaid.basicSalary,0);assert.equal(unpaid.noStipend,true);
assert.throws(()=>employeeProfileFromOffer({...offer,letterType:'Letter of Intent'}),/job or internship/);
assert.equal(emptyEmployeeProfile().sourceOfferId,undefined,'Manual profiles have no offer provenance');
assert.equal(offer.designation,'Engineer','Mapping does not mutate the saved offer');
console.log('Offer-to-profile mapping preserves personal/pay data, paid/unpaid internship terms, source provenance and deferred ID assignment.');
