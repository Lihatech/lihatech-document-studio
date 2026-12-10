import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import PersonProfileFields from '../src/components/PersonProfileFields';
import { emptyEmployeeProfile, employeeProfileFromOffer } from '../src/utils/offerProfile';
import type { Letter } from '../src/types';

const render = (profile: ReturnType<typeof emptyEmployeeProfile>) => renderToStaticMarkup(
  <PersonProfileFields profile={profile} onChange={() => {}} onPayChange={() => {}} disabled={false}/>
);
const employee = render({ ...emptyEmployeeProfile(), endDate: '2027-01-01', duration: '3 months', mode: 'Online', dateOfJoining: '01/01/2026' });
for (const label of ['Employment details', 'Employment type', 'Probation period', 'Salary &amp; payroll']) assert.ok(employee.includes(label), label);
for (const label of ['Internship end date', 'Internship duration', 'Internship mode', 'Skill category']) assert.ok(!employee.includes(label), label);
assert.ok(employee.includes('value="01/01/2026"'), 'Legacy joining dates stay visible');
const offer = { id: 'offer-one', letterType: 'Internship Offer', candidateName: 'Example Person', designation: 'AI/ML Intern', startDate: '2026-12-21', endDate: '2027-03-20', duration: '3 months', stipend: '0', noStipend: true, mode: 'Online' } as Letter;
const profile = employeeProfileFromOffer(offer);
const intern = render(profile);
for (const label of ['Internship end date', 'Internship duration', 'Internship mode', 'Skill category', 'Monthly stipend']) assert.ok(intern.includes(label), label);
assert.ok(!intern.includes('Probation period'));
assert.ok(intern.includes('value="2027-03-20"'));
assert.ok(intern.includes('value="Example Person"'));
assert.equal(profile.sourceOfferId, offer.id);
assert.equal(profile.employeeId, '');
console.log('Employee fields, internship fields, offer prefill and legacy joining dates verified.');
