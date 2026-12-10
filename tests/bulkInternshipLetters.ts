import assert from 'node:assert/strict';
import * as XLSX from 'xlsx';
import { internshipDate, parseInternshipRows } from '../src/utils/bulkInternshipLetters';
import type { EmployeeProfile } from '../src/lib/documentStudio';

const defaults={issueDate:'2026-12-09',authorizedSignatory:'Director',companyName:'Test Company',includeStamp:true};
const headers=['Candidate Name','Designation','Department','Start Date','End Date','Location','Stipend','No Stipend','Include Stamp','College Name / Address'];
const paid=['Asha, Test','Software Intern','Engineering','2027-01-05','2027-04-04','Remote','₹15,000 per month','No','No','College\nCity'];
const unpaid=['Unpaid Intern','Design Intern','Design','2027-01-05','2027-04-04','Remote','','Yes','',''];
const result=parseInternshipRows([headers,paid,unpaid],defaults);
assert.deepEqual(result.map(row=>row.errors),[[],[]]);
assert.equal(result[0].letter.candidateName,'Asha, Test');
assert.equal(result[0].letter.includeStamp,false);assert.equal(result[1].letter.includeStamp,true);
assert.equal(result[1].letter.noStipend,true);assert.equal(result[1].letter.stipend,'No-Stipend');
assert.equal(result[0].letter.duration,'90 days');
assert.notEqual(result[0].letter.id,result[1].letter.id);
assert.equal(internshipDate('2027-02-29'),'');assert.equal(internshipDate('2028-02-29'),'2028-02-29');
assert.equal(internshipDate('01/05/2027'),'');
const sheet=XLSX.utils.aoa_to_sheet([headers,paid,unpaid]);
const csv=XLSX.utils.sheet_to_csv(sheet);
const csvBook=XLSX.read(csv,{type:'string',raw:true});
const fromCsv=parseInternshipRows(XLSX.utils.sheet_to_json<unknown[]>(csvBook.Sheets[csvBook.SheetNames[0]],{header:1,defval:'',raw:true}),defaults);
assert.equal(fromCsv[0].letter.collegeName,'College\nCity');assert.equal(fromCsv[0].letter.candidateName,'Asha, Test');
const datedPaid=[...paid];datedPaid[3]=new Date('2027-01-05T00:00:00Z') as never;datedPaid[4]=new Date('2027-04-04T00:00:00Z') as never;
const book=XLSX.utils.book_new();XLSX.utils.book_append_sheet(book,XLSX.utils.aoa_to_sheet([headers,datedPaid]),'Interns');
const roundtrip=XLSX.read(XLSX.write(book,{type:'buffer',bookType:'xlsx'}),{type:'buffer',cellDates:false});
const fromExcel=parseInternshipRows(XLSX.utils.sheet_to_json<unknown[]>(roundtrip.Sheets.Interns,{header:1,defval:'',raw:true}),defaults);
assert.equal(fromExcel[0].letter.startDate,'2027-01-05');assert.equal(fromExcel[0].letter.endDate,'2027-04-04');assert.deepEqual(fromExcel[0].errors,[]);
const bad=[...paid];bad[3]='2027-02-29';bad[7]='Maybe';bad[8]='sometimes';
assert.ok(parseInternshipRows([headers,bad],defaults)[0].errors.length>=3);
const reversed=[...paid];reversed[4]='2027-01-01';assert.ok(parseInternshipRows([headers,reversed],defaults)[0].errors.some(error=>error.includes('before')));
const decimal=[...paid];decimal[6]='15000.50';assert.ok(parseInternshipRows([headers,decimal],defaults)[0].errors.some(error=>error.includes('whole monthly')));
const conflicting=[...paid];conflicting[7]='Yes';assert.ok(parseInternshipRows([headers,conflicting],defaults)[0].errors.some(error=>error.includes('Clear Stipend')));
assert.ok(parseInternshipRows([headers,paid,paid],defaults)[1].errors.some(error=>error.includes('Duplicate')));
assert.throws(()=>parseInternshipRows([headers,...Array(201).fill(paid)],defaults),/200/);
assert.throws(()=>parseInternshipRows([['Name','Name'],['A','B']],defaults),/duplicate column/);
assert.throws(()=>parseInternshipRows([headers],defaults),/header row/);
const profile={employeeId:'TL-101',employeeName:'Existing Intern',designation:'Software Intern',department:'Engineering',dateOfJoining:'2027-01-05',endDate:'2027-04-04',location:'Remote',stipend:'15000',personnelType:'intern'} as EmployeeProfile;
const existing=parseInternshipRows([['Employee ID'],['tl-101']],defaults,[profile]);
assert.deepEqual(existing[0].errors,[]);assert.equal(existing[0].letter.employeeId,'TL-101');
assert.equal(existing[0].letter.candidateName,'Existing Intern');
assert.ok(parseInternshipRows([['Employee ID'],['TL-404']],defaults,[profile])[0].errors.some(error=>error.includes('does not match')));
assert.ok(parseInternshipRows([['Employee ID','Candidate Name'],['TL-101','Wrong Person']],defaults,[profile])[0].errors.some(error=>error.includes('Candidate Name does not match')));
assert.ok(parseInternshipRows([['Employee ID'],['TL-101'],['tl-101']],defaults,[profile])[1].errors.some(error=>error.includes('Duplicate')));
assert.ok(parseInternshipRows([['Employee ID'],['TL-101']],defaults,[{...profile,personnelType:'employee',annualCTC:600000,stipend:'600000'}])[0].errors.some(error=>error.includes('Provide Stipend')),'Annual employee pay must not become a monthly internship stipend');
console.log('CSV/Excel import, typed Excel dates, paid/unpaid terms, stamp overrides, validation, limits, duplicates, and saved profile matching pass.');

for (const type of ['Job Offer','Letter of Intent','Experience Certificate','Relieving Letter'] as const) {
  const header=['Candidate Name','Designation','Department','Start Date','End Date','Location','Annual Salary','Proposed Compensation','Intent Terms','Conduct Statement'];
  const row=['Test Person','Engineer','Engineering','2027-01-05','2027-04-04','Remote','600000','600000 per annum','Subject to verification','Excellent conduct'];
  const parsed=parseInternshipRows([header,row],defaults,[],type)[0];
  assert.deepEqual(parsed.errors,[],type);
  assert.equal(parsed.letter.letterType,type);
  if(type==='Job Offer') {
    assert.equal(parsed.letter.customBasicMonthly,25000);assert.equal(parsed.letter.customHraMonthly,10000);assert.equal(parsed.letter.customSpecialMonthly,15000);
    const overridden=parseInternshipRows([[...header,'Basic Monthly'],[...row,30000]],defaults,[],type)[0];
    assert.deepEqual(overridden.errors,[]);assert.equal(overridden.letter.customHraMonthly,12000);assert.equal(overridden.letter.customSpecialMonthly,8000);
    assert.ok(parseInternshipRows([[...header,'Basic Monthly'],[...row,60000]],defaults,[],type)[0].errors.some(error=>error.includes('Salary components')));
  }
  if(type==='Letter of Intent') {
    assert.equal(parsed.letter.intentTerms,undefined,'Custom prose must not override the approved template');
    assert.equal(parsed.letter.intentAcceptanceDate,defaults.issueDate);assert.equal(parsed.letter.intentAcceptanceTime,'18:00');
    const details=parseInternshipRows([['Candidate Name','Designation','Acceptance Deadline','Acceptance Time'],['Intent Candidate','Software Engineer Intern','2026-12-10',.75]],{...defaults,location:'Kolhapur'},[],type)[0];
    assert.deepEqual(details.errors,[]);assert.equal(details.letter.startDate,'');assert.equal(details.letter.intentAcceptanceTime,'18:00');
    assert.equal(details.letter.duration,'3 Months - 6 months');
  }
  if(type==='Experience Certificate') assert.equal(parsed.letter.conductStatement,'Excellent conduct');
  if(type==='Experience Certificate'||type==='Relieving Letter') {
    const missing=[...row];missing[4]='';assert.ok(parseInternshipRows([header,missing],defaults,[],type)[0].errors.some(error=>error==='End Date is required.'));
  }
}
console.log('All letter types, annual salary defaults/overrides, over-allocation rejection, intent terms and required service dates pass.');
