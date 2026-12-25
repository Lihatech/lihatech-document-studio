import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { createRequire } from 'node:module';

const result = await build({
  stdin: { resolveDir: process.cwd(), loader: 'tsx', contents: `
    import React from 'react';
    import {renderToStaticMarkup} from 'react-dom/server';
    import LetterPreview from './src/components/letter/LetterPreview';
    import OfferLetterPDF from './src/components/letter/OfferLetterPDF';
    const settings={name:'TechLiha',address:'Head office, Kolhapur',email:'info@example.com',website:'example.com'};
    const base={id:'offer-check',candidateName:'Example Candidate',issueDate:'2026-12-13',startDate:'2026-12-15',designation:'Software Engineering Intern',location:'Kolhapur',duration:'6 months',addressTo:'candidate',stipend:'0',noStipend:true};
    export const cases=['Internship Offer','Job Offer'].flatMap(letterType => ['', '[Address Line 1]\\n[Address Line 2]', 'Actual College\\n[Address Line 1]\\n[Address Line 2]\\nActual Street'].map(collegeName => {
      const letter={...base,letterType,collegeName};
      return {collegeName,letter,html:renderToStaticMarkup(<LetterPreview letter={letter} settings={settings} showActions={false}/>),tree:OfferLetterPDF({letter,settings})};
    }));
  ` },
  bundle: true, write: false, format: 'cjs', platform: 'node', packages: 'external',
  loader: { '.png': 'dataurl', '.css': 'empty' },
});
const output = {exports:{}};
new Function('require','module','exports',result.outputFiles[0].text)(createRequire(import.meta.url),output,output.exports);
function textOf(node) {
  if (node == null || typeof node === 'boolean') return '';
  if (typeof node !== 'object') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join(' ');
  return textOf(typeof node.type === 'function' ? node.type(node.props) : node.props?.children);
}
for (const item of output.exports.cases) {
  for (const text of [item.html,textOf(item.tree)]) {
    assert.doesNotMatch(text,/\[Address Line [12]\]/i);
    assert.match(text,/Example Candidate/);
    assert.match(text,/Kolhapur/);
    assert.match(text,/Head office/);
    if (item.collegeName.startsWith('Actual')) {
      assert.match(text,/Actual College/);
      assert.match(text,/Actual Street/);
    }
  }
  assert.equal(item.letter.collegeName,item.collegeName,'Rendering must not mutate saved records');
}
console.log('Job/internship previews and PDF trees omit blank/legacy address placeholders and preserve real addresses.');
