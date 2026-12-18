import assert from 'node:assert/strict';
import { groupLetterHistory } from '../src/utils/letterHistory';
import { parseInternshipRows, letterImportHeaders } from '../src/utils/bulkInternshipLetters';
import type { Letter } from '../src/types';

const base = {letterType:'Internship Offer',designation:'Intern',department:'Engineering',issueDate:'2026-12-15',createdAt:'2026-12-15T10:00:00Z',startDate:'2027-01-01',companyName:'TechLiha',authorizedSignatory:'Director'} as const;
const letters:Letter[] = [
  {...base,id:'one',candidateName:'Asha',bulkGroupId:'batch-1',bulkGroupName:'Interns.xlsx'},
  {...base,id:'two',candidateName:'Ravi',bulkGroupId:'batch-1',bulkGroupName:'Interns.xlsx'},
  {...base,id:'three',candidateName:'Standalone'},
  {...base,id:'four',candidateName:'Another upload',bulkGroupId:'batch-2',bulkGroupName:'Interns.xlsx'},
];
assert.equal(groupLetterHistory(letters).length,3);
assert.equal(groupLetterHistory(letters,'Asha')[0].letters.length,2,'Searching a batch member must retain every member for Download all');
assert.equal(groupLetterHistory(letters,'Interns.xlsx').length,2,'Separate uploads of the same filename remain separate batches');
assert.equal(groupLetterHistory(letters.filter(letter=>letter.id!=='one'),'Ravi')[0].letters.length,1);
assert.equal(groupLetterHistory(letters,'Standalone')[0].batch,false);
const headers=['Candidate Name','Designation','Department','Start Date','Duration','Location','No Stipend','Include Signature','Include Stamp'];
const row=['Asha','Intern','Engineering','2027-01-01','3 months','Kolhapur','Yes','No','Yes'];
const defaults={...base,includeSignature:true};
const parsed=parseInternshipRows([headers,row],defaults)[0];
assert.deepEqual(parsed.errors,[]);
assert.equal(parsed.letter.includeSignature,false);
assert.equal(parsed.letter.includeStamp,true);
assert.equal(parseInternshipRows([headers,[...row.slice(0,7),'','No']],defaults)[0].letter.includeSignature,true);
assert.equal(parseInternshipRows([headers,[...row.slice(0,7),'invalid','No']],defaults)[0].errors.some(error=>error.includes('Include Signature')),true);
for(const type of ['Internship Offer','Job Offer','Letter of Intent','Experience Certificate','Relieving Letter'] as const)assert.ok(letterImportHeaders(type).includes('Include Signature'));
console.log('Batch grouping, complete downloads, legacy singles, and independent signature settings verified.');
