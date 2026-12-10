import { useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import JSZip from 'jszip';
import { pdf } from '@react-pdf/renderer';
import { saveAs } from 'file-saver';
import { Download, FileSpreadsheet, Save } from 'lucide-react';
import type { CompanySettings, Letter } from '../types';
import type { EmployeeProfile } from '../lib/documentStudio';
import { letterImportHeaders, parseInternshipRows, type InternshipImportRow } from '../utils/bulkInternshipLetters';
import LetterPreview from '../components/letter/LetterPreview';
import OfferLetterPDF from '../components/letter/OfferLetterPDF';
import { INTENT_DEFAULTS } from '../utils/letterOfIntent';

interface Props {
  letterType?: Letter['letterType'];
  settings: CompanySettings; employees: EmployeeProfile[]; existingLetters: Letter[];
  onSaveLetters: (letters: Letter[]) => Promise<boolean>;
}
export default function BulkInternshipLetters({settings,employees,existingLetters,onSaveLetters,letterType='Internship Offer'}: Props) {
  const [issueDate,setIssueDate]=useState(new Date().toISOString().slice(0,10));
  const [signatory,setSignatory]=useState(settings.letterDefaults?.[letterType]?.authorizedSignatory || (letterType === 'Letter of Intent' ? INTENT_DEFAULTS.signatoryName : settings.directorName));
  const [includeStamp,setIncludeStamp]=useState(settings.letterDefaults?.[letterType]?.includeStamp ?? true);
  const [table,setTable]=useState<unknown[][] | null>(null);
  const [rows,setRows]=useState<InternshipImportRow[]>([]);
  const [filename,setFilename]=useState('');
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const [progress,setProgress]=useState('');
  const [savedIds,setSavedIds]=useState<string[] | null>(null);
  const [previewIndex,setPreviewIndex]=useState(0);
  const inFlight=useRef(false);
  const fileInput=useRef<HTMLInputElement>(null);
  const saved=savedIds?.map(id=>existingLetters.find(letter=>letter.id===id)).filter((letter):letter is Letter=>!!letter) || [];
  const downloadable=!!savedIds && saved.length===savedIds.length;
  const locked=busy || !!savedIds;
  const invalid=rows.filter(row=>row.errors.length).length;
  const defaults={...(letterType === 'Letter of Intent' ? {designation:INTENT_DEFAULTS.designation,duration:INTENT_DEFAULTS.duration,location:INTENT_DEFAULTS.location} : {}),...settings.letterDefaults?.[letterType],companyName:settings.name,issueDate,authorizedSignatory:signatory,includeStamp};

  function rebuild(data:unknown[][], changes:Partial<Letter>={}) {
    const parsed=parseInternshipRows(data,{...defaults,...changes},employees,letterType);
    setRows(previous=>parsed.map(row=>({...row,letter:{...row.letter,id:previous.find(old=>old.rowNumber===row.rowNumber)?.letter.id || row.letter.id}})));
  }
  function template(format:'xlsx'|'csv') {
    const example:Record<string,string>={'Candidate Name':'Example Person','Designation':'Software Engineer','Department':'Engineering','Start Date':'2027-01-05','End Date':'2027-04-04','Duration':'3 months','Location':'Remote','Stipend':'15000 per month','No Stipend':'No','Annual Salary':'600000','Employment Type':'Full-time','Address To':'candidate','Mode':'Online'};
    const headers=letterImportHeaders(letterType);
    const sheet=XLSX.utils.aoa_to_sheet([headers,headers.map(header=>example[header] || '')]);
    if(format==='csv') saveAs(new Blob(['\uFEFF'+XLSX.utils.sheet_to_csv(sheet)],{type:'text/csv;charset=utf-8'}),`${letterType.replace(/ /g,'_')}_Template.csv`);
    else {const book=XLSX.utils.book_new();XLSX.utils.book_append_sheet(book,sheet,'Letters');saveAs(new Blob([XLSX.write(book,{type:'array',bookType:'xlsx'})]),`${letterType.replace(/ /g,'_')}_Template.xlsx`);}
  }
  async function importFile(file:File) {
    if(inFlight.current || savedIds)return;
    setError('');setRows([]);setTable(null);setFilename('');setPreviewIndex(0);
    if(!/\.(xlsx?|csv)$/i.test(file.name)){setError('Choose an Excel (.xlsx/.xls) or CSV file.');return;}
    if(file.size>5*1024*1024){setError('Choose a file smaller than 5 MB.');return;}
    inFlight.current=true;setBusy(true);setProgress('Reading file…');
    try {
      const book=XLSX.read(await file.arrayBuffer(),{type:'array',raw:true,cellDates:false,sheetRows:202});
      const sheet=book.Sheets[book.SheetNames[0]];
      if(!sheet)throw Error('No worksheet was found.');
      if(sheet['!fullref'] && XLSX.utils.decode_range(sheet['!fullref']).e.r>=202)throw Error('Use a compact worksheet with at most 200 data rows. No rows were imported.');
      const data=XLSX.utils.sheet_to_json<unknown[]>(sheet,{header:1,defval:'',raw:true});
      const parsed=parseInternshipRows(data,defaults,employees,letterType);
      setTable(data);setRows(parsed);setFilename(file.name);setPreviewIndex(0);
    } catch(e){setError(e instanceof Error?e.message:'Could not read the file.');}
    finally {inFlight.current=false;setBusy(false);setProgress('');if(fileInput.current)fileInput.current.value='';}
  }
  async function saveLetters() {
    if(inFlight.current || savedIds || !rows.length || invalid)return;
    inFlight.current=true;setBusy(true);setError('');setProgress('Saving letters and assigning references…');
    try {
      if(await onSaveLetters(rows.map(row=>row.letter)))setSavedIds(rows.map(row=>row.letter.id));
      else setError('Could not save the letters. Review the save message above and retry.');
    } catch(e){setError(e instanceof Error?e.message:'Could not save the letters.');}
    finally {inFlight.current=false;setBusy(false);setProgress('');}
  }
  async function download() {
    if(inFlight.current || !downloadable)return;
    inFlight.current=true;setBusy(true);setError('');
    try {
      const zip=new JSZip();
      for(let index=0;index<saved.length;index++) {
        const letter=saved[index];setProgress(`Preparing PDF ${index+1} of ${saved.length}…`);
        const blob=await pdf(<OfferLetterPDF letter={letter} settings={settings}/>).toBlob();
        const name=`${letter.referenceNo || letter.id.slice(-8)}_${letter.candidateName}`.replace(/[^a-zA-Z0-9_-]/g,'_').slice(0,120);
        zip.file(`${name}_${letter.id.slice(-8)}.pdf`,blob);
      }
      setProgress('Creating ZIP…');saveAs(await zip.generateAsync({type:'blob'}),`TechLiha_${letterType.replace(/ /g,'_')}_Letters.zip`);
    } catch(e){setError(`Letters are saved. PDF download failed; you can retry. ${e instanceof Error?e.message:''}`);}
    finally {inFlight.current=false;setBusy(false);setProgress('');}
  }
  const preview=rows[previewIndex] && (saved.find(letter=>letter.id===rows[previewIndex].letter.id) || {...rows[previewIndex].letter,id:'temp_bulk_preview'});
  return <div className="space-y-6">
    <div><h1 className="flex items-center gap-2 text-2xl font-bold"><FileSpreadsheet/>Bulk generation: {letterType}</h1><p className="mt-2 text-sm text-slate-600 dark:text-slate-300">Import Excel or CSV, review each person, save the letters, then download individual PDFs in one ZIP.</p></div>
    <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap gap-3"><button type="button" disabled={busy} onClick={()=>template('xlsx')} className="studio-button studio-button-secondary"><Download size={16}/>Excel template</button><button type="button" disabled={busy} onClick={()=>template('csv')} className="studio-button studio-button-secondary"><Download size={16}/>CSV template</button></div>
      <p className="text-sm text-slate-600 dark:text-slate-300">Use the first worksheet, one person per row, up to 200 people and 5 MB. Dates must be YYYY-MM-DD or Excel date cells. {letterType === 'Internship Offer' ? 'Paid stipends must be whole monthly amounts, such as 15000 per month; set No Stipend to Yes for unpaid internships.' : letterType === 'Job Offer' ? 'Annual Salary is the annual CTC. Leave Basic Monthly, HRA Monthly and Special Allowance Monthly blank for automatic 50% Basic, 40% of Basic HRA, and remaining balance. Enter amounts to override.' : 'Use the template for this letter type. Experience and relieving letters require both service dates.'} Employee ID is optional; use an existing People ID to reuse a profile.</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-semibold">Default issue date<input type="date" value={issueDate} disabled={locked} onChange={event=>{setIssueDate(event.target.value);if(table)rebuild(table,{issueDate:event.target.value});}} className="mt-2 block min-h-11 w-full rounded-lg border border-slate-300 bg-transparent px-3 dark:border-slate-700"/></label>
        <label className="block text-sm font-semibold">Default authorized signatory<input value={signatory} disabled={locked} onChange={event=>{setSignatory(event.target.value);if(table)rebuild(table,{authorizedSignatory:event.target.value});}} className="mt-2 block min-h-11 w-full rounded-lg border border-slate-300 bg-transparent px-3 dark:border-slate-700"/></label>
      </div>
      <label className="flex min-h-11 items-center gap-3 text-sm font-semibold"><input type="checkbox" checked={includeStamp} disabled={locked} onChange={event=>{setIncludeStamp(event.target.checked);if(table)rebuild(table,{includeStamp:event.target.checked});}}/>Include company stamp by default</label>
      <p className="text-xs text-slate-500">Values in Issue Date, Authorized Signatory, and Include Stamp columns override these defaults for that row.</p>
      <label className="block text-sm font-semibold">Upload Excel or CSV<input ref={fileInput} type="file" accept=".xlsx,.xls,.csv" disabled={locked} onChange={event=>{if(event.target.files?.[0])void importFile(event.target.files[0]);}} className="mt-2 block min-h-11 w-full text-sm"/></label>
      {filename && <p className="text-sm">{filename}: {rows.length} people, {invalid} rows need attention.</p>}
      {error && <p role="alert" className="text-sm font-semibold text-rose-600 dark:text-rose-400">{error}</p>}
      {progress && <p role="status" className="text-sm font-semibold">{progress}</p>}
    </section>
    {!!rows.length && <section className="space-y-4">
      <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700"><table className="w-full text-left text-sm"><thead className="bg-slate-100 dark:bg-slate-800"><tr>{['Row','Name','Role / department','Dates','Compensation','IDs','Review'].map(title=><th key={title} className="p-3">{title}</th>)}</tr></thead><tbody>{rows.map((row,index)=>{
        const letter=saved.find(letter=>letter.id===row.letter.id) || row.letter;
        return <tr key={letter.id} className="border-t border-slate-200 dark:border-slate-700"><td className="p-3">{row.rowNumber}</td><td className="p-3">{letter.candidateName || 'Missing name'}</td><td className="p-3">{letter.designation}<br/>{letter.department}</td><td className="whitespace-nowrap p-3">{letter.startDate}<br/>{letter.endDate || letter.duration}</td><td className="p-3">{letter.stipend}</td><td className="p-3 text-xs">{letter.employeeId || 'New person'}<br/>{letter.referenceNo || 'Assigned on save'}</td><td className="min-w-48 p-3">{row.errors.length?<ul className="list-inside list-disc text-rose-600 dark:text-rose-400">{row.errors.map(message=><li key={message}>{message}</li>)}</ul>:<span className="text-emerald-700 dark:text-emerald-400">{savedIds?'Saved':'Ready'}</span>}<button type="button" onClick={()=>setPreviewIndex(index)} className="studio-button studio-button-secondary mt-2 text-xs" aria-label={`Preview row ${row.rowNumber}`}>Preview</button></td></tr>;
      })}</tbody></table></div>
      {!!invalid && <p className="text-sm text-rose-600">Correct the highlighted rows in your spreadsheet and upload it again. No letters have been saved.</p>}
      <div className="flex flex-wrap gap-3"><button type="button" disabled={locked || !!invalid} onClick={()=>void saveLetters()} className="studio-button studio-button-primary"><Save size={16}/>{savedIds?'Letters saved':`Save ${rows.length} letters`}</button><button type="button" disabled={busy || !downloadable} onClick={()=>void download()} className="studio-button studio-button-secondary"><Download size={16}/>Download PDFs (ZIP)</button>{savedIds && <button type="button" disabled={busy} onClick={()=>{setSavedIds(null);setRows([]);setTable(null);setFilename('');setError('');}} className="studio-button studio-button-secondary">Start another batch</button>}</div>
      {preview && <div><h2 className="mb-3 text-lg font-semibold">Preview: {preview.candidateName}</h2><LetterPreview letter={preview} settings={settings} showActions={false}/></div>}
    </section>}
  </div>;
}
