import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { createServer } from 'node:http';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import XLSX from 'xlsx';
import JSZip from 'jszip';

// Isolated UI: saves are captured in memory; no authentication or live data is used.
const source = `
const initialFixture=${JSON.stringify(process.argv.includes('--intent-only') ? 'intent' : process.argv.includes('--people-only') ? 'people' : 'letter')};
import React, {useState} from 'react';
import {createRoot} from 'react-dom/client';
import LetterBuilder from './src/pages/LetterBuilder';
import PayslipBuilder from './src/pages/PayslipBuilder';
import CertificateBuilder from './src/pages/CertificateBuilder';
import BulkInternshipLetters from './src/pages/BulkInternshipLetters';
import OldLetters from './src/pages/OldLetters';
import {LETTER_TYPES,letterTypeFromPath} from './src/utils/letterTypes';
const settings = { name:'Test Company',address:'Test office',email:'test@example.com',website:'example.com',directorName:'Test Director',directorDesignation:'Director',logoUrl:'',signatureUrl:'',stampUrl:'',certificatePartners:[],certificateCategories:[] };
const profile = { employeeId:'TL-101',employeeName:'Alex Test',personnelType:'employee',designation:'Software Engineer',department:'Engineering',pan:'',dateOfJoining:'2027-01-05',endDate:'2027-06-05',bankAccName:'Test Bank',location:'Remote',pfAccountNumber:'',uan:'',daysInMonth:30,effectiveWorkDays:30,lop:0,basicSalary:25000,hra:10000,allowances:15000,pf:0,professionalTax:0,annualCTC:600000,stipend:'600000',salaryAutoBasic:true,salaryAutoHra:true,salaryAutoSpecial:true };
const jobOffer={id:'new-job-offer',referenceNo:'TL-LET-2026-0101',letterType:'Job Offer',candidateName:'Accepted Candidate',designation:'Software Engineer',department:'Engineering',startDate:'2027-01-05',location:'Remote',stipend:'600000',customSalaryEnabled:true,customBasicMonthly:25000,customHraMonthly:10000,customSpecialMonthly:15000,salaryAutoBasic:true,salaryAutoHra:true,salaryAutoSpecial:true,collegeName:'Candidate address',probation:'3 months',issueDate:'2026-12-09',createdAt:'2026-12-09T00:00:00Z'};
const offers=[jobOffer,{...jobOffer,id:'new-intern-offer',referenceNo:'TL-LET-2026-0102',candidateName:'Accepted Intern',letterType:'Internship Offer',stipend:'15000 per month',endDate:'2027-04-04',duration:'3 months'}, {...jobOffer,id:'unpaid-intern-offer',candidateName:'Unpaid Candidate',letterType:'Internship Offer',noStipend:true,stipend:'No-Stipend'}, {...jobOffer,id:'intent-not-offer',letterType:'Letter of Intent'}, {...jobOffer,id:'legacy-linked-offer',employeeId:'TL-101'}];
let nextProfileId=400;
const nothing=()=>{};
function Fixture(){
  const [mode,setMode]=useState(initialFixture);
  const [bulkLetters,setBulkLetters]=useState([]);
  const [route,setRoute]=useState('/letter/old');
  const [peopleProfiles,setPeopleProfiles]=useState([profile]);
  const shared={settings,employees:[profile],onBack:nothing,navigate:nothing};
  return <><nav><button onClick={()=>setMode('letter')}>Letter fixture</button><button onClick={()=>setMode('payslip')}>Payslip fixture</button><button onClick={()=>setMode('certificate')}>Certificate fixture</button><button onClick={()=>setMode('people')}>People fixture</button><button onClick={()=>setMode('bulk')}>Bulk fixture</button><button onClick={()=>{setMode('hub');setRoute('/letter/old');}}>Letters hub fixture</button></nav>
    {mode==='hub' && route.startsWith('/letter/old') && <OldLetters key={route} letterType={letterTypeFromPath(route)} settings={settings} letters={bulkLetters} navigate={setRoute} onEditLetter={row=>{window.editedLetter=row;}} onDeleteLetter={async id=>{setBulkLetters(rows=>rows.filter(row=>row.id!==id));return true;}}/>}
    {mode==='hub' && route.startsWith('/letter/new/') && <LetterBuilder key={route} {...shared} initialLetterType={letterTypeFromPath(route)} onBack={()=>setRoute('/letter/old')} onSaveLetter={async()=>true}/>}
    {mode==='hub' && route.startsWith('/letter/bulk/') && <BulkInternshipLetters key={route} letterType={letterTypeFromPath(route)} settings={settings} employees={[profile]} existingLetters={bulkLetters} onSaveLetters={async rows=>{window.genericBulkSaved=rows;setBulkLetters(rows.map((row,index)=>({...row,employeeId:'TL-'+(301+index),referenceNo:'TL-LET-2026-0031'})));return true;}}/>}
    {mode==='letter'&&<LetterBuilder {...shared} onSaveLetter={async row=>{window.savedLetter=row;return true;}}/>}
    {mode==='intent'&&<LetterBuilder {...shared} initialLetterType="Letter of Intent" onSaveLetter={async row=>{window.savedLetter=row;return true;}}/>}
    {mode==='payslip'&&<PayslipBuilder {...shared} existingPayslips={[]} onSaveEmployees={async()=>true} onSavePayslip={async row=>{window.savedPayslip=row;return true;}} onSavePayslips={async()=>true}/>}
    {mode==='people'&&<PayslipBuilder {...shared} employees={peopleProfiles} offers={offers} profilesOnly existingPayslips={[]} onSaveEmployees={async rows=>{window.savedPeople=rows;setPeopleProfiles(rows.map(row=>row.employeeId?row:{...row,employeeId:'TL-'+nextProfileId++}));return true;}} onSavePayslip={async()=>{throw Error('People must not create payslips');}} onSavePayslips={async()=>false}/>}
    {mode==='bulk'&&<BulkInternshipLetters settings={settings} employees={[profile]} existingLetters={bulkLetters} onSaveLetters={async rows=>{window.bulkSaveCalls=(window.bulkSaveCalls||0)+1;window.bulkSaved=rows;setBulkLetters(rows.map((row,index)=>({...row,referenceNo:'TL-LET-2026-00'+(11+index)})));return true;}}/>}
    {mode==='certificate'&&<CertificateBuilder {...shared} courses={[]} existingCertificates={[]} onAddCertificateOption={async(_,name)=>name} onSaveCourse={async()=>true} onSaveCertificate={async row=>{window.savedCertificate=row;return true;}}/>}
  </>;
}
createRoot(document.getElementById('root')).render(<Fixture/>);`;
const bundle = await build({ stdin:{contents:source,resolveDir:process.cwd(),loader:'tsx'}, bundle:true,write:false,format:'esm',platform:'browser',loader:{'.png':'dataurl','.svg':'dataurl','.css':'empty'},define:{'import.meta.env':'{}'},plugins:[{name:'isolated-pdf-export',setup(build){
  build.onResolve({filter:/^@react-pdf\/renderer$/},()=>({path:'renderer',namespace:'fixture-pdf'}));
  build.onLoad({filter:/.*/,namespace:'fixture-pdf'},()=>({contents:`export const Document='DOCUMENT',Page='PAGE',View='VIEW',Text='TEXT',Image='IMAGE';export const Font={register(){}};export const StyleSheet={create:styles=>styles};export function pdf(element){return {async toBlob(){if(window.failNextPdf){window.failNextPdf=false;throw Error('Fixture PDF failure');}window.exportedLetters=[...(window.exportedLetters||[]),element.props.letter];return new Blob(['%PDF-1.4\\nFixture PDF']);}};}`}));
}}] });
const cssName = (await readdir('dist/assets')).find(name => /^index-.*\.css$/.test(name));
if (!cssName) throw Error('Run npm run build before browser checks; do not run the build and browser checks together.');
const css = await readFile(join('dist/assets',cssName),'utf8') + '\n' + await readFile('src/components/letter/letterOfIntent.css','utf8');
const server = createServer((request,response)=>{
  if(request.url==='/fixture.js'){response.setHeader('Content-Type','application/javascript');response.end(bundle.outputFiles[0].contents);}
  else if(request.url==='/fixture.css'){response.setHeader('Content-Type','text/css');response.end(css);}
  else response.end('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/fixture.css"><div id="root"></div><script type="module" src="/fixture.js"></script>');
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const {chromium} = await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE || 'C:/Users/LENOVO/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs').href);
const browser = await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || 'C:/Users/LENOVO/AppData/Local/ms-playwright/chromium-1200/chrome-win64/chrome.exe'});
try {
  const page = await browser.newPage({viewport:{width:1440,height:1000}});
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.goto(`http://127.0.0.1:${server.address().port}`);
  await page.addStyleTag({content:'*,*::before,*::after{animation:none!important;transition:none!important}'});
  if(!process.argv.includes('--letters-only') && !process.argv.includes('--people-only') && !process.argv.includes('--intent-only')) {
  await page.getByRole('button',{name:/Job Offer Letter/}).click();
  await page.getByPlaceholder('₹4,50,000 / annum').fill('600000');
  const basic=page.getByLabel('Basic Salary (Monthly ₹)',{exact:true});
  const hra=page.getByLabel('House Rent Allowance (Monthly ₹)',{exact:true});
  const special=page.getByLabel('Special Allowance (Monthly ₹)',{exact:true});
  assert.equal(await basic.inputValue(),'25000');assert.equal(await hra.inputValue(),'10000');assert.equal(await special.inputValue(),'15000');
  for (const input of [basic,hra,special]) {
    await input.fill('');assert.equal(await input.inputValue(),'','Salary input stays empty while editing');
    await input.press('1');assert.equal(await input.inputValue(),'1');
    await input.press('Backspace');assert.equal(await input.inputValue(),'');
    await input.fill('1.50');assert.equal(await input.inputValue(),'1.50','Typed decimal text is preserved');
    await input.press('ArrowUp');assert.equal(await input.inputValue(),'1.50','Arrow keys do not step salary amounts');
    await input.hover();await page.mouse.wheel(0,-100);assert.equal(await input.inputValue(),'1.50','Scrolling does not change salary');
    assert.equal(await input.getAttribute('type'),'text');
  }
  await page.getByRole('button',{name:'Use automatic Basic (50%)',exact:true}).click();
  await page.getByRole('button',{name:'Use automatic HRA (40%)',exact:true}).click();
  await page.getByRole('button',{name:'Use automatic balance',exact:true}).click();
  const employment = page.getByLabel('Employment Type',{exact:true});
  assert.ok((await employment.getAttribute('class')).includes('bg-white'));
  await basic.fill('30000');assert.equal(await hra.inputValue(),'12000');assert.equal(await special.inputValue(),'8000');
  await hra.fill('9000');assert.equal(await special.inputValue(),'11000');
  await page.getByRole('button',{name:'Use automatic HRA (40%)',exact:true}).click();
  assert.equal(await hra.inputValue(),'12000');
  await basic.fill('60000');assert.ok(await page.getByRole('alert').count(),'Overallocated CTC is flagged');
  await basic.fill('30000');
  await page.getByPlaceholder('Shahid Himmat Shaikh',{exact:true}).fill('New Test Person');
  await page.getByPlaceholder('Associate Software Engineer',{exact:true}).fill('Engineer');
  await page.getByPlaceholder('Engineering',{exact:true}).fill('Engineering');
  await page.locator('input[type=date]').first().fill('2027-01-05');
  const stampToggle=page.getByRole('checkbox',{name:'Include company stamp',exact:true});
  assert.equal(await stampToggle.isChecked(),true);
  await stampToggle.uncheck();
  await page.getByRole('button',{name:'Save letter',exact:true}).click();
  await page.waitForFunction(()=>window.savedLetter);
  let saved=await page.evaluate(()=>window.savedLetter);
  assert.equal(saved.customBasicMonthly,30000);assert.equal(saved.customHraMonthly,12000);assert.equal(saved.customSpecialMonthly,8000);
  assert.equal(saved.salaryAutoBasic,false);assert.equal(saved.salaryAutoHra,true);
  assert.equal(saved.includeStamp,false,'Stamp preference is saved on the letter');
  await page.getByLabel('Employee / intern profile',{exact:true}).selectOption('TL-101');
  assert.equal(await page.getByPlaceholder('Shahid Himmat Shaikh',{exact:true}).inputValue(),'Alex Test');
  assert.equal(await basic.inputValue(),'25000');assert.equal(await hra.inputValue(),'10000');
  await basic.fill('30000');assert.equal(await hra.inputValue(),'12000','A saved automatic profile keeps HRA linked to Basic');
  await page.screenshot({path:join(tmpdir(),'techliha-personnel-workflow.png'),fullPage:true});
  await page.getByRole('button',{name:/Change Layout/}).click();
  await page.getByRole('button',{name:/Experience Certificate/}).click();
  await page.getByLabel('Search employees and interns').fill('TL-101');
  await page.getByLabel('Employee / intern profile',{exact:true}).selectOption('TL-101');
  await page.getByRole('button',{name:'Save letter',exact:true}).click();
  await page.waitForFunction(()=>window.savedLetter?.letterType==='Experience Certificate');
  saved=await page.evaluate(()=>window.savedLetter);
  assert.equal(saved.employeeId,'TL-101');assert.equal(saved.candidateName,'Alex Test');assert.equal(saved.designation,'Software Engineer');assert.equal(saved.startDate,'2027-01-05');assert.equal(saved.endDate,'2027-06-05');
  await page.getByRole('button',{name:'Payslip fixture',exact:true}).click();
  await page.getByLabel('Employee / intern profile',{exact:true}).selectOption('TL-101');
  assert.equal(await page.getByPlaceholder('Employee name',{exact:true}).inputValue(),'Alex Test');
  await page.getByPlaceholder('June 2026',{exact:true}).fill('January 2027');
  await page.getByRole('button',{name:'Save Payslip',exact:true}).click();
  await page.waitForFunction(()=>window.savedPayslip);
  const payslip=await page.evaluate(()=>window.savedPayslip);
  assert.equal(payslip.employeeId,'TL-101');assert.equal(payslip.basicSalary,25000);assert.equal(payslip.hra,10000);assert.equal(payslip.allowances,15000);assert.equal(payslip.bankAccName,'Test Bank');
  await page.getByRole('button',{name:'Certificate fixture',exact:true}).click();
  await page.getByLabel('Employee / intern profile',{exact:true}).selectOption('TL-101');
  assert.equal(await page.getByPlaceholder('e.g. Shahid Himmat Shaikh',{exact:true}).inputValue(),'Alex Test');
  assert.ok(await page.getByText('Employee ID: TL-101',{exact:true}).count() >= 1,'Certificate preview retains the personnel ID');
  await page.setViewportSize({width:390,height:844});
  await page.getByRole('button',{name:'Letter fixture',exact:true}).click();
  await page.getByRole('button',{name:/Job Offer Letter/}).click();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth + 2),'Mobile form does not overflow horizontally');
  await page.getByLabel('Basic Salary (Monthly ₹)',{exact:true}).scrollIntoViewIfNeeded();
  await page.screenshot({path:join(tmpdir(),'techliha-personnel-mobile.png')});
  await page.getByRole('button',{name:'People fixture',exact:true}).click();
  assert.ok(await page.getByRole('heading',{name:'People',exact:true}).isVisible());
  assert.equal(await page.getByRole('button',{name:'Save Payslip',exact:true}).isVisible(),false);
  await page.getByRole('button',{name:'Add / manage people',exact:true}).click();
  await page.getByRole('button',{name:'New Profile',exact:true}).click();
  await page.getByPlaceholder('e.g. Employee name',{exact:true}).fill('New Intern');
  await page.getByLabel('Personnel Type',{exact:true}).selectOption('intern');
  await page.getByPlaceholder('e.g. Manager',{exact:true}).fill('Software Intern');
  await page.getByRole('button',{name:'Save Profile',exact:true}).click();
  await page.waitForFunction(()=>window.savedPeople);
  const people=await page.evaluate(()=>window.savedPeople);
  assert.equal(people[0].employeeName,'New Intern');assert.equal(people[0].personnelType,'intern');
  assert.equal(people[0].designation,'Software Intern');
  await page.getByRole('heading',{name:'Employee / Intern Profiles',exact:true}).waitFor();
  await page.getByRole('button',{name:'Close',exact:true}).click();
  await page.getByRole('button',{name:'Bulk fixture',exact:true}).click();
  const templateDownload=page.waitForEvent('download');
  await page.getByRole('button',{name:'CSV template',exact:true}).click();
  const templateFile=await templateDownload;
  assert.ok((await readFile(await templateFile.path(),'utf8')).includes('Candidate Name'));
  const upload=page.getByLabel('Upload Excel or CSV');
  await upload.setInputFiles({name:'invalid.csv',mimeType:'text/csv',buffer:Buffer.from('Candidate Name,Designation,Department,Start Date,Location,No Stipend\nBroken,Intern,Engineering,not-a-date,Remote,Yes')});
  await page.getByRole('button',{name:'Save 1 letters',exact:true}).waitFor();
  assert.equal(await page.getByRole('button',{name:'Save 1 letters',exact:true}).isEnabled(),false);
  const importBook=XLSX.utils.book_new();XLSX.utils.book_append_sheet(importBook,XLSX.utils.aoa_to_sheet([
    ['Candidate Name','Designation','Department','Start Date','End Date','Location','Stipend','No Stipend','Include Stamp'],
    ['Bulk Paid Intern','Software Intern','Engineering',new Date('2027-01-05T00:00:00Z'),new Date('2027-04-04T00:00:00Z'),'Remote',15000,'No','No'],
    ['Bulk Unpaid Intern','Design Intern','Design','2027-01-05','2027-04-04','Remote','','Yes','Yes'],
  ]),'Interns');
  await upload.setInputFiles({name:'interns.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer:XLSX.write(importBook,{type:'buffer',bookType:'xlsx'})});
  const saveBulk=page.getByRole('button',{name:'Save 2 letters',exact:true});
  await saveBulk.waitFor();
  await saveBulk.click();
  const zipButton=page.getByRole('button',{name:'Download PDFs (ZIP)',exact:true});
  await page.waitForFunction(()=>[...document.querySelectorAll('button')].some(button=>button.textContent.includes('Download PDFs (ZIP)')&&!button.disabled));
  const bulk=await page.evaluate(()=>window.bulkSaved);
  assert.equal(bulk.length,2);assert.equal(bulk[0].startDate,'2027-01-05');assert.equal(bulk[0].includeStamp,false);assert.equal(bulk[1].noStipend,true);
  assert.equal(await upload.isEnabled(),false);
  await page.evaluate(()=>window.failNextPdf=true);
  await zipButton.click();
  await page.getByRole('alert').filter({hasText:'Letters are saved. PDF download failed'}).waitFor();
  const zipDownload=page.waitForEvent('download');await zipButton.click();
  const zipFile=await zipDownload;
  const zip=await JSZip.loadAsync(await readFile(await zipFile.path()));
  assert.equal(Object.keys(zip.files).length,2);
  assert.ok(Object.keys(zip.files).every(name=>name.endsWith('.pdf')&&name.startsWith('TL-LET-')));
  const exported=await page.evaluate(()=>window.exportedLetters);
  assert.equal(exported.length,2);assert.ok(exported.every(letter=>letter.referenceNo&&!letter.employeeId),'Offer PDFs need references but no pre-acceptance employee IDs');
  assert.equal(await page.evaluate(()=>window.bulkSaveCalls),1,'Retrying PDF export never reissues letters');
  console.log('Bulk Excel upload, invalid CSV rejection, template download, numbered-letter save, ZIP download, and export retry without duplicate issuance pass.');
  }
  if(!process.argv.includes('--people-only') && !process.argv.includes('--intent-only')) {
  const types=[['Internship Offer','internship'],['Job Offer','job-offer'],['Letter of Intent','intent'],['Experience Certificate','experience'],['Relieving Letter','relieving']];
  for(const [type] of types) {
    await page.getByRole('button',{name:'Letters hub fixture',exact:true}).click();
    assert.equal(await page.getByRole('button',{name:/^Open /}).count(),5);
    assert.equal(await page.getByRole('button',{name:'Create letter',exact:true}).count(),0,'Hub only contains type cards');
    assert.equal(await page.getByLabel('Search letter history',{exact:true}).count(),0,'History lives inside the selected type');
    await page.getByRole('button',{name:`Open ${type}`,exact:true}).click();
    await page.getByRole('heading',{name:type,exact:true}).waitFor();
    await page.getByRole('button',{name:'Create letter',exact:true}).click();
    await page.getByRole('button',{name:'Save letter',exact:true}).waitFor();
    assert.equal(await page.getByRole('button',{name:/Job Offer Letter/}).count(),0,'Type picker is bypassed');
    await page.getByRole('button',{name:/Change Layout/}).click();
    await page.getByRole('button',{name:`Open ${type}`,exact:true}).click();
    await page.getByRole('button',{name:'Bulk generation',exact:true}).click();
    await page.getByRole('heading',{name:`Bulk generation: ${type}`,exact:true}).waitFor();
    const templateDownload=page.waitForEvent('download');
    await page.getByRole('button',{name:'CSV template',exact:true}).click();
    const templateFile=await templateDownload;
    const buffer=await readFile(await templateFile.path());
    await page.getByLabel('Upload Excel or CSV',{exact:true}).setInputFiles({name:'batch.csv',mimeType:'text/csv',buffer});
    const save=page.getByRole('button',{name:'Save 1 letters',exact:true});await save.waitFor();
    assert.equal(await save.isEnabled(),true,`${type} template imports successfully`);
    await save.click();
    await page.getByRole('button',{name:'Letters saved',exact:true}).waitFor();
    const downloaded=page.waitForEvent('download');
    await page.getByRole('button',{name:'Download PDFs (ZIP)',exact:true}).click();
    const archive=await downloaded;
    assert.equal(Object.keys((await JSZip.loadAsync(await readFile(await archive.path()))).files).length,1);
    assert.equal((await page.evaluate(()=>window.genericBulkSaved))[0].letterType,type);
  }
  await page.getByRole('button',{name:'Letters hub fixture',exact:true}).click();
  await page.setViewportSize({width:1440,height:1000});
  await page.screenshot({path:join(tmpdir(),'techliha-letter-cards.png'),fullPage:true});
  await page.getByRole('button',{name:'Open Relieving Letter',exact:true}).click();
  await page.getByLabel('Search letter history',{exact:true}).fill('Example Person');
  assert.equal(await page.getByRole('button',{name:'Preview',exact:true}).count(),1,'Search stays scoped to each type history');
  await page.getByLabel('Search letter history',{exact:true}).fill('');
  await page.screenshot({path:join(tmpdir(),'techliha-letter-history.png'),fullPage:true});
  await page.getByRole('button',{name:'All letter types',exact:true}).click();
  await page.setViewportSize({width:390,height:844});
  await page.screenshot({path:join(tmpdir(),'techliha-letter-cards-mobile.png'),fullPage:true});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),'Cards fit mobile');
  console.log('Clickable type cards, separate letter histories, top create/bulk actions, per-type templates/import/save/ZIP and history search pass.');
  }
  if(!process.argv.includes('--letters-only') && !process.argv.includes('--intent-only')) {
    if(!process.argv.includes('--people-only')) await page.getByRole('button',{name:'People fixture',exact:true}).click();
    await page.getByRole('button',{name:'Add / manage people',exact:true}).click();
    await page.getByRole('button',{name:'New Profile',exact:true}).click();
    await page.getByRole('radio',{name:'From offer letter',exact:true}).check();
    const select=page.getByLabel('Select accepted offer',{exact:true});
    assert.equal(await select.locator('option').count(),4,'Only three unlinked job/internship offers are available');
    await select.selectOption('new-job-offer');
    assert.equal(await page.getByPlaceholder('e.g. Employee name',{exact:true}).inputValue(),'Accepted Candidate');
    assert.equal(await page.getByPlaceholder('e.g. Manager',{exact:true}).inputValue(),'Software Engineer');
    assert.equal(await page.getByPlaceholder('e.g. 80000',{exact:true}).inputValue(),'25000');
    assert.equal(await page.getByPlaceholder('e.g. 32000',{exact:true}).inputValue(),'10000');
    assert.equal(await page.getByPlaceholder('Assigned when saved (TL-101)',{exact:true}).inputValue(),'');
    await page.getByPlaceholder('e.g. Manager',{exact:true}).fill('Reviewed Engineer');
    await page.getByPlaceholder('e.g. 80000',{exact:true}).fill('26000');
    await page.getByText('Additional offer details',{exact:true}).click();
    assert.equal(await page.getByLabel('Address / college',{exact:true}).inputValue(),'Candidate address');
    await page.getByLabel('Probation',{exact:true}).fill('6 months');
    await page.getByRole('radio',{name:'From offer letter',exact:true}).scrollIntoViewIfNeeded();
    await page.screenshot({path:join(tmpdir(),'techliha-profile-from-offer.png'),fullPage:true});
    await page.getByRole('button',{name:'Save Profile',exact:true}).click();
    await page.getByRole('heading',{name:'Employee / Intern Profiles',exact:true}).waitFor();
    let created=(await page.evaluate(()=>window.savedPeople))[0];
    assert.equal(created.employeeId,'');assert.equal(created.sourceOfferId,'new-job-offer');
    assert.equal(created.designation,'Reviewed Engineer');assert.equal(created.basicSalary,26000);assert.equal(created.annualCTC,612000);assert.equal(created.probation,'6 months');
    assert.equal(created.salaryAutoBasic,false);assert.equal(created.salaryAutoHra,false);
    await page.getByRole('button',{name:'New Profile',exact:true}).click();
    await page.getByRole('radio',{name:'From offer letter',exact:true}).check();
    assert.equal(await select.locator('option[value="new-job-offer"]').count(),0,'Converted offers disappear from the dropdown');
    await select.selectOption('new-intern-offer');
    assert.equal(await page.getByLabel('Personnel Type',{exact:true}).inputValue(),'intern');
    assert.equal(await page.getByPlaceholder('e.g. 80000',{exact:true}).inputValue(),'15000');
    await select.selectOption('unpaid-intern-offer');
    assert.equal(await page.getByPlaceholder('e.g. 80000',{exact:true}).inputValue(),'');
    await page.getByRole('radio',{name:'Create manually',exact:true}).check();
    assert.equal(await page.getByPlaceholder('e.g. Employee name',{exact:true}).inputValue(),'','Switching to manual clears imported details');
    await page.getByPlaceholder('e.g. Employee name',{exact:true}).fill('Manual Person');
    await page.getByRole('button',{name:'Save Profile',exact:true}).click();
    await page.getByRole('heading',{name:'Employee / Intern Profiles',exact:true}).waitFor();
    created=(await page.evaluate(()=>window.savedPeople))[0];assert.equal(created.employeeName,'Manual Person');assert.equal(created.sourceOfferId,undefined);
    await page.getByRole('button',{name:'New Profile',exact:true}).click();
    await page.getByRole('radio',{name:'From offer letter',exact:true}).check();
    await select.selectOption('new-intern-offer');
    await page.setViewportSize({width:390,height:844});
    await page.screenshot({path:join(tmpdir(),'techliha-profile-from-offer-mobile.png'),fullPage:true});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Offer profile dialog fits mobile');
    console.log('Manual/offer paths, eligible dropdown, job/intern pay autofill, editable imported fields, provenance, deferred ID assignment, duplicate exclusion and mobile layout pass.');
  }
  if(process.argv.includes('--intent-only')) {
    const name=page.getByPlaceholder('Shahid Himmat Shaikh',{exact:true});await name.fill('Template Candidate');
    assert.equal(await page.getByPlaceholder('Associate Software Engineer',{exact:true}).inputValue(),'Software Engineer Intern');
    assert.equal(await page.getByPlaceholder('Engineering',{exact:true}).count(),0,'Department is not part of this template');
    await page.getByLabel('Greeting name',{exact:true}).fill('Template');
    await page.getByLabel('Issue Date',{exact:true}).fill('2026-12-09');
    await page.getByLabel('Acceptance deadline',{exact:true}).fill('2026-12-10');
    await page.getByLabel('Acceptance time (IST)',{exact:true}).fill('17:30');
    await page.getByLabel('Internship duration',{exact:true}).fill('6 months');
    await page.getByLabel('Signatory designation',{exact:true}).fill('CEO');
    const toggle=page.getByRole('checkbox',{name:'Include company stamp',exact:true});await toggle.uncheck();
    assert.equal(await page.locator('.loi-pages').first().locator('.loi-page').count(),2);
    assert.ok((await page.locator('.loi-pages').first().innerText()).includes('To be communicated'),'A blank joining date matches the supplied template in the live preview');
    assert.equal(await page.locator('.loi-pages').first().locator('.loi-stamp').count(),0);
    assert.equal(await page.locator('.loi-pages').first().locator('.loi-signature').count(),1);
    await toggle.check();assert.equal(await page.locator('.loi-pages').first().locator('.loi-stamp').count(),1);
    await toggle.uncheck();
    await page.getByRole('button',{name:'Save letter',exact:true}).click();
    const saved=await page.evaluate(()=>window.savedLetter);
    assert.equal(saved.startDate,'');assert.equal(saved.duration,'6 months');assert.equal(saved.intentGreetingName,'Template');
    assert.equal(saved.intentAcceptanceDate,'2026-12-10');assert.equal(saved.intentAcceptanceTime,'17:30');assert.equal(saved.intentSignatoryDesignation,'CEO');assert.equal(saved.includeStamp,false);
    await page.screenshot({path:join(tmpdir(),'techliha-intent-editor.png'),fullPage:true});
    console.log('Exact-template editor defaults, editable detail fields, optional joining date, deadline/time persistence and stamp toggle pass.');
  }
  assert.deepEqual(errors,[]);
  if(!process.argv.includes('--letters-only') && !process.argv.includes('--people-only') && !process.argv.includes('--intent-only')) console.log('Editable Basic, linked/manual HRA, CTC validation, saved fields, profile search and autofill across letters/payslips/certificates pass.');
  console.log('Letters screenshot: '+join(tmpdir(),'techliha-letter-cards.png'));
} finally {await browser.close();await new Promise(resolve=>server.close(resolve));}
