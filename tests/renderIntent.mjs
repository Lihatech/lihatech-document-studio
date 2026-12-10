import { build } from 'esbuild';
import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const bundle=await build({stdin:{resolveDir:process.cwd(),loader:'tsx',contents:`
  import React from 'react';
  import {renderToFile} from '@react-pdf/renderer';
  import OfferLetterPDF from './src/components/letter/OfferLetterPDF';
  import {getLetterOfIntentParagraphs} from './src/utils/letterOfIntent';
  const letter={id:'loi-render',referenceNo:'TLS/INT/2026/2512',letterType:'Letter of Intent',candidateName:'Alex Test',designation:'Software Engineer Intern',department:'Engineering',startDate:'',issueDate:'2026-12-09',companyName:'TechLiha',authorizedSignatory:'Yameen Hakim',intentAcceptanceDate:'2026-12-09',intentAcceptanceTime:'18:00',intentSignatoryDesignation:'CEO'};
  export async function render(path,includeStamp){await renderToFile(<OfferLetterPDF letter={{...letter,includeStamp}} settings={{name:'TechLiha'}}/>,path);}
  export const paragraphs=getLetterOfIntentParagraphs(letter);
`},bundle:true,write:false,format:'cjs',platform:'node',packages:'external',loader:{'.png':'dataurl','.css':'empty'}});
const output={exports:{}};
new Function('require','module','exports',bundle.outputFiles[0].text)(createRequire(import.meta.url),output,output.exports);
const directory=join(tmpdir(),'techliha-intent-check');await mkdir(directory,{recursive:true});
await writeFile(join(directory,'expected-text.json'),JSON.stringify(output.exports.paragraphs));
for(const stamped of [true,false]) {const path=join(directory,stamped?'with-stamp.pdf':'without-stamp.pdf');await output.exports.render(path,stamped);console.log(path);}
