import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';

const template=JSON.parse(await readFile('src/templates/letterOfIntent.json','utf8'));
assert.equal(createHash('sha256').update(template.pages.flat().join('\n')).digest('hex'),'47b00c33f0a0161fe7f9d36cf864fc3097cb2a6a12628e0036d6d4a1996bef1b','All non-variable wording must remain identical to the supplied DOCX');

const result = await build({
  stdin: { resolveDir: process.cwd(), loader: 'tsx', contents: `
    import React from 'react';
    import { renderToStaticMarkup } from 'react-dom/server';
    import LetterBuilder from './src/pages/LetterBuilder';
    import LetterPreview from './src/components/letter/LetterPreview';
    import OfferLetterPDF from './src/components/letter/OfferLetterPDF';
    import { getLetterOfIntentParagraphs } from './src/utils/letterOfIntent';
    const settings = { name: 'TechLiha', address: '', email: '', website: '', directorName: 'Director' };
    const letter = { id: 'loi-001', letterType: 'Letter of Intent', candidateName: 'Alex Test', designation: 'Engineer', department: 'Engineering', startDate: '2027-01-05', issueDate: '2026-12-08', companyName: 'TechLiha', authorizedSignatory: 'Director', location: 'Remote', stipend: '450000 per annum', intentTerms: 'Subject to final interview.\\nPlease submit documents.' };
    const nothing = () => {};
    export const selection = renderToStaticMarkup(<LetterBuilder settings={settings} onBack={nothing} navigate={nothing} onSaveLetter={async()=>true}/>);
    export const editor = renderToStaticMarkup(<LetterBuilder settings={settings} editingLetter={letter} onBack={nothing} navigate={nothing} onSaveLetter={async()=>true}/>);
    export const preview = renderToStaticMarkup(<LetterPreview settings={settings} letter={letter} showActions={false}/>);
    export const experience = renderToStaticMarkup(<LetterPreview settings={settings} letter={{...letter, letterType:'Experience Certificate'}} showActions={false}/>);
    export const pdfTree = OfferLetterPDF({letter,settings});
    export const paragraphs = getLetterOfIntentParagraphs(letter, settings.name);
    export const minimal = getLetterOfIntentParagraphs({...letter, stipend:'', location:'', intentTerms:'', startDate:''}, settings.name);
    const job = {...letter, letterType:'Job Offer', employeeId:'TL-101', referenceNo:'TL-LET-2026-0042', stipend:'600000', customSalaryEnabled:true, customBasicMonthly:30000, customHraMonthly:12000, customSpecialMonthly:8000};
    export const jobPreview = renderToStaticMarkup(<LetterPreview settings={settings} letter={job} showActions={false}/>);
    export const jobPdfTree = OfferLetterPDF({letter:job,settings});
    const stampedSettings = {...settings,stampUrl:'stamp-test-asset',signatureUrl:'signature-test-asset'};
    export const stampCases = ['Internship Offer','Job Offer','Experience Certificate','Relieving Letter','Letter of Intent'].map(letterType => [true,false].map(includeStamp => {
      const document = {...job,letterType,includeStamp};
      return {letterType,includeStamp,html:renderToStaticMarkup(<LetterPreview settings={stampedSettings} letter={document} showActions={false}/>),tree:OfferLetterPDF({letter:document,settings:stampedSettings})};
    })).flat();
  ` },
  bundle: true, write: false, format: 'cjs', platform: 'node',
  loader: { '.png': 'dataurl', '.css': 'empty' }, packages: 'external',
});
const output = { exports: {} };
new Function('require', 'module', 'exports', result.outputFiles[0].text)(createRequire(import.meta.url), output, output.exports);
const { selection, editor, preview, experience, pdfTree, paragraphs, minimal, jobPreview, jobPdfTree } = output.exports;
assert.match(selection, />Letter of Intent<\/h3>/);
for (const label of ['Date of Joining (optional)', 'Greeting name', 'Internship duration', 'Office location', 'Acceptance deadline', 'Acceptance time (IST)', 'Signatory designation', 'Issue Date']) assert.ok(editor.includes(label), label);
assert.doesNotMatch(editor,/Additional Conditions \(Optional\)|Proposed Compensation \(Optional\)/);
assert.doesNotMatch(editor, /Performance &amp; Conduct Review|Date of Birth/);
assert.match(preview, /LETTER OF INTENT/);
assert.match(preview, /Reference No\.:/);
assert.doesNotMatch(preview, /This is to certify|TO WHOMSOEVER/);
assert.match(experience, /This is to certify/);
assert.doesNotMatch(experience, /LETTER OF INTENT/);
function textOf(node) {
  if (node == null || typeof node === 'boolean') return '';
  if (typeof node !== 'object') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  return textOf(typeof node.type === 'function' ? node.type(node.props) : node.props?.children);
}
const pdfText = textOf(pdfTree);
assert.match(pdfText, /LETTER OF INTENT/);
assert.doesNotMatch(pdfText, /This is to certify/);
for (const paragraph of paragraphs) {
  const plainPreview=preview.replaceAll('&#x27;',"'").replaceAll('&#39;',"'").replaceAll('&amp;','&');
  assert.ok(plainPreview.includes(paragraph), `Preview contains the exact intent wording: ${paragraph}`);
  assert.ok(pdfText.includes(paragraph), 'PDF contains identical intent wording');
}
assert.match(paragraphs.join(' '), /5 January 2027/);
assert.match(paragraphs.join(' '), /Remote/);
assert.doesNotMatch(paragraphs.join(' '), /450000 per annum|Subject to final interview/,'Free-form legacy terms must never change the supplied template wording');
assert.match(paragraphs.join(' '), /Initially Unpaid/);
assert.match(minimal.join(' '), /To be communicated/);
assert.match(minimal.join(' '), /3 Months - 6 months/);
assert.match(minimal.join(' '), /I, __________________________, hereby acknowledge receipt/);
const jobPdfText = textOf(jobPdfTree);
for (const rendered of [preview, pdfText, jobPreview, jobPdfText]) {
  assert.ok(rendered.includes('info@lihatech.com'), 'Letter uses requested email');
  assert.ok(rendered.includes('www.lihatech.com'), 'Letter uses requested website');
}
for (const value of ['₹30,000','₹12,000','₹8,000','TL-LET-2026-0042','Employee ID: TL-101']) {
  assert.ok(jobPreview.includes(value), `Offer preview includes ${value}`);
  assert.ok(jobPdfText.includes(value.replace('₹','Rs. ')), `Offer PDF includes ${value}`);
}
console.log('Exact DOCX wording lock, template-specific fields, two-page preview/PDF text parity, blank joining date, fixed terms and experience regression pass.');
function sourcesOf(node) {
  if (node == null || typeof node !== 'object') return [];
  if (Array.isArray(node)) return node.flatMap(sourcesOf);
  if (typeof node.type === 'function') return sourcesOf(node.type(node.props));
  return [...(node.props?.src ? [node.props.src] : []), ...sourcesOf(node.props?.children)];
}
for (const {letterType,includeStamp,html,tree} of output.exports.stampCases) {
  assert.equal(html.includes('stamp-test-asset'),includeStamp,`${letterType} preview stamp choice`);
  const sources=sourcesOf(tree);
  assert.equal(sources.includes('stamp-test-asset'),includeStamp,`${letterType} PDF stamp choice`);
  assert.ok(sources.includes('signature-test-asset'),`${letterType} signature is preserved`);
}
console.log('Optional stamps match preview/PDF output for every letter type; signatures are preserved.');
