import { useState } from 'react';
import { createPortal } from 'react-dom';
import JSZip from 'jszip';
import { pdf } from '@react-pdf/renderer';
import { saveAs } from 'file-saver';
import { Plus, Eye, Edit3, Trash2, Mail, FileSpreadsheet, ArrowLeft, ArrowRight, Download } from 'lucide-react';
import { Letter, CompanySettings } from '../types';
import { LETTER_TYPES } from '../utils/letterTypes';
import LetterPreview from '../components/letter/LetterPreview';
import OfferLetterPDF from '../components/letter/OfferLetterPDF';

interface OldLettersProps {
  letterType?: Letter['letterType'];
  letters: Letter[];
  settings: CompanySettings;
  onEditLetter: (letter: Letter) => void;
  onDeleteLetter: (id: string) => Promise<boolean>;
  navigate: (path: string) => void;
}

export default function OldLetters({
  letterType,
  letters,
  settings,
  onEditLetter,
  onDeleteLetter,
  navigate
}: OldLettersProps) {
  const [search, setSearch] = useState('');

  const [selectedLetter, setSelectedLetter] = useState<Letter | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState('');


  const handleDelete = async (id: string) => {
    if (await onDeleteLetter(id)) setConfirmDeleteId(null);
  };
  const query = search.trim().toLowerCase();
  const category = LETTER_TYPES.find(item => item.type === letterType);
  const history = letters.filter(letter => letter.letterType === letterType);
  const matches = history.filter(letter => [letter.candidateName, letter.employeeId, letter.referenceNo, letter.designation, letter.department].some(value => value?.toLowerCase().includes(query)))
    .sort((a, b) => (b.createdAt || b.issueDate).localeCompare(a.createdAt || a.issueDate));
  const selected = matches.filter(letter => selectedIds.includes(letter.id));
  const downloadSelected = async () => {
    if (downloading || !selected.length) return;
    setDownloading(true); setDownloadError('');
    try {
      const zip = new JSZip();
      for (const letter of selected) {
        const blob = await pdf(<OfferLetterPDF letter={letter} settings={settings}/>).toBlob();
        const filename = `${letter.referenceNo || letter.id.slice(-8)}_${letter.candidateName}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
        zip.file(`${filename}.pdf`, blob);
      }
      saveAs(await zip.generateAsync({ type: 'blob' }), 'TechLiha_Letters_of_Intent.zip');
    } catch (error) { setDownloadError(error instanceof Error ? error.message : 'Could not create the ZIP. Please retry.'); }
    finally { setDownloading(false); }
  };
  return (<div className="space-y-6 py-2" id="old-letters-dashboard">
    {!category ? <>
      <div><h1 className="flex items-center gap-2 text-2xl font-bold"><Mail className="text-indigo-500"/>Letters</h1><p className="mt-2 text-sm text-slate-600 dark:text-slate-300">Choose a letter type to view its letters and create new ones.</p></div>
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {LETTER_TYPES.map(({type,slug,description}) => <button key={type} type="button" onClick={() => navigate(`/letter/old/${slug}`)} aria-label={`Open ${type}`} className="group flex min-h-48 flex-col items-start rounded-2xl border border-slate-200 bg-white p-6 text-left shadow-sm transition hover:border-sky-400 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-sky-500">
          <span className="mb-4 rounded-xl bg-sky-50 p-3 text-sky-700 dark:bg-sky-950/50 dark:text-sky-300"><Mail size={22}/></span>
          <span className="text-lg font-bold">{type}</span>
          <span className="mt-2 text-sm text-slate-600 dark:text-slate-300">{description}</span>
          <span className="mt-5 flex w-full items-center justify-between gap-3 text-sm font-semibold text-sky-800 dark:text-sky-300"><span>{letters.filter(letter => letter.letterType === type).length} saved letters</span><ArrowRight size={18} aria-hidden="true"/></span>
        </button>)}
      </div>
    </> : <>
      <button type="button" onClick={() => navigate('/letter/old')} className="studio-button studio-button-secondary text-sm"><ArrowLeft size={16}/>All letter types</button>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div><h1 className="text-2xl font-bold">{category.type}</h1><p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{history.length} saved letters · {category.description}</p></div>
        <div className="flex flex-wrap gap-2"><button type="button" onClick={() => navigate(`/letter/new/${category.slug}`)} className="studio-button studio-button-primary"><Plus size={16}/>Create letter</button><button type="button" onClick={() => navigate(`/letter/bulk/${category.slug}`)} className="studio-button studio-button-secondary"><FileSpreadsheet size={16}/>Bulk generation</button></div>
      </div>
      {letterType === 'Letter of Intent' && history.length > 0 && <div className="flex flex-wrap items-center gap-3"><button type="button" onClick={() => setSelectedIds(selectedIds.length === matches.length ? [] : matches.map(letter => letter.id))} className="studio-button studio-button-secondary">{matches.length > 0 && selected.length === matches.length ? 'Clear selection' : 'Select all'}</button><button type="button" disabled={!selected.length || downloading} onClick={() => void downloadSelected()} className="studio-button studio-button-primary"><Download size={16}/>{downloading ? 'Creating ZIP…' : `Download selected (${selected.length}) as ZIP`}</button>{downloadError && <p role="alert" className="text-sm text-rose-600">{downloadError}</p>}</div>}
      <label className="block text-sm font-semibold">Search letter history<input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Name, employee ID, reference or role" className="mt-2 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-4 dark:border-slate-700 dark:bg-slate-900"/></label>
      <section aria-label={`${category.type} history`}>
        {matches.length ? <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{matches.map(letter => <article key={letter.id} className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          {letterType === 'Letter of Intent' && <label className="mb-3 flex items-center gap-2 text-sm"><input type="checkbox" checked={selectedIds.includes(letter.id)} onChange={event => setSelectedIds(ids => event.target.checked ? [...ids, letter.id] : ids.filter(id => id !== letter.id))}/><span>Select for ZIP</span></label>}
          <h2 className="break-words text-base font-bold">{letter.candidateName}</h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{letter.designation} · {letter.department}</p>
          <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">Issued {letter.issueDate}</p>
          <p className="mt-2 break-all text-xs text-slate-500 dark:text-slate-400">{[letter.employeeId,letter.referenceNo].filter(Boolean).join(' · ')}</p>
          <div className="mt-auto flex flex-wrap gap-2 pt-5"><button type="button" onClick={() => setSelectedLetter(letter)} className="studio-button studio-button-secondary text-xs"><Eye size={14}/>Preview</button><button type="button" aria-label={`Edit ${letter.candidateName}`} onClick={() => onEditLetter(letter)} className="studio-button studio-button-secondary"><Edit3 size={14}/></button><button type="button" aria-label={`Delete ${letter.candidateName}`} onClick={() => setConfirmDeleteId(letter.id)} className="studio-button studio-button-secondary text-rose-600"><Trash2 size={14}/></button></div>
        </article>)}</div> : <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-slate-900"><Mail className="mx-auto mb-3 text-slate-400"/><h2 className="font-semibold">{query ? 'No matching letters' : 'No letters created yet'}</h2><p className="mt-2 text-sm text-slate-500">{query ? 'Try another name, employee ID or reference.' : 'Use Create letter or Bulk generation above to get started.'}</p></div>}
      </section>
    </>}
      {/* PORTAL: Overlay Detailed Document Preview Modal */}
      {selectedLetter && createPortal(
        <div 
          className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs z-50 flex items-center justify-center p-4 cursor-zoom-out"
          onClick={() => setSelectedLetter(null)}
        >
          <div 
            className="w-full h-full max-w-none animate-zoom-in cursor-default"
            onClick={(e) => e.stopPropagation()}
          >
            <LetterPreview 
              letter={selectedLetter}
              settings={settings}
              onClose={() => setSelectedLetter(null)}
            />
          </div>
        </div>,
        document.body
      )}

      {/* CONFIRM DELETE DIALOG OVERLAY */}
      {confirmDeleteId && createPortal(
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-gray-200 dark:border-slate-800 p-6 max-w-md w-full shadow-xl space-y-6 animate-scale-up text-left">
            <div className="space-y-2">
              <h3 className="text-lg font-black text-gray-900 dark:text-white tracking-tight">Delete Official Record</h3>
              <p className="text-xs text-slate-500">
                Are you absolutely sure you want to delete this corporate letter? This action cannot be undone, and the history record will be permanently removed.
              </p>
            </div>
            <div className="flex space-x-3 justify-end">
              <button
                onClick={() => setConfirmDeleteId(null)}
                className="px-4 py-2 bg-gray-100 hover:bg-gray-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-extrabold text-xs uppercase tracking-wider rounded-xl cursor-pointer transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => handleDelete(confirmDeleteId)}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-xs uppercase tracking-wider rounded-xl cursor-pointer transition-colors"
              >
                Delete Permanently
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

    </div>
  );
}
