import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import JSZip from 'jszip';
import { pdf } from '@react-pdf/renderer';
import { saveAs } from 'file-saver';
import { Plus, Eye, Edit3, Trash2, Mail, FileSpreadsheet, ArrowLeft, ArrowRight, Download } from 'lucide-react';
import { Letter, CompanySettings } from '../types';
import { LETTER_TYPES } from '../utils/letterTypes';
import { groupLetterHistory } from '../utils/letterHistory';
import LetterPreview from '../components/letter/LetterPreview';
import OfferLetterPDF from '../components/letter/OfferLetterPDF';

interface OldLettersProps {
  previewId?: string | null;
  onPreviewHandled?: () => void;
  letterType?: Letter['letterType'];
  letters: Letter[];
  settings: CompanySettings;
  onEditLetter: (letter: Letter) => void;
  onDeleteLetter: (id: string | string[]) => Promise<boolean>;
  navigate: (path: string) => void;
}

export default function OldLetters({
  previewId,
  onPreviewHandled,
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
  const [batchToDelete, setBatchToDelete] = useState<Letter[] | null>(null);
  const [deletingBatch, setDeletingBatch] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [deletingSingle, setDeletingSingle] = useState(false);

  useEffect(() => {
    const letter = letters.find(item => item.id === previewId);
    if (letter) { setSelectedLetter(letter); onPreviewHandled?.(); }
  }, [previewId, letters, onPreviewHandled]);


  const handleDelete = async (id: string) => {
    if (deletingSingle) return;
    setDeletingSingle(true); setDeleteError('');
    try {
      if (await onDeleteLetter(id)) {
        setConfirmDeleteId(null);
        setSelectedIds(ids => ids.filter(value => value !== id));
      } else setDeleteError('Could not delete this letter. Please retry.');
    } catch { setDeleteError('Could not delete this letter. Please retry.'); }
    finally { setDeletingSingle(false); }
  };
  const deleteBatch = async () => {
    if (!batchToDelete || deletingBatch) return;
    const ids = batchToDelete.map(letter => letter.id);
    setDeletingBatch(true); setDeleteError('');
    try {
      if (await onDeleteLetter(ids)) {
        setSelectedIds(selected => selected.filter(id => !ids.includes(id)));
        setBatchToDelete(null);
      } else setDeleteError('Could not delete the batch. Please retry.');
    } catch { setDeleteError('Could not delete the batch. Please retry.'); }
    finally { setDeletingBatch(false); }
  };
  const query = search.trim().toLowerCase();
  const category = LETTER_TYPES.find(item => item.type === letterType);
  const history = letters.filter(letter => letter.letterType === letterType);
  const entries = groupLetterHistory(history, query);
  const matches = entries.flatMap(entry => entry.letters);
  const selected = matches.filter(letter => selectedIds.includes(letter.id));
  const downloadPDF = async (letter: Letter) => {
    if (downloading) return;
    setDownloading(true); setDownloadError('');
    try {
      const blob = await pdf(<OfferLetterPDF letter={letter} settings={settings}/>).toBlob();
      saveAs(blob, `${letter.referenceNo || 'Letter'}_${letter.candidateName}`.replace(/[^a-zA-Z0-9_-]/g, '_') + '.pdf');
    } catch { setDownloadError('Could not download the PDF. Please retry.'); }
    finally { setDownloading(false); }
  };
  const downloadLetters = async (download: Letter[], archiveName = `TechLiha_${letterType?.replace(/ /g, '_') || 'Letters'}`) => {
    if (downloading || !download.length) return;
    setDownloading(true); setDownloadError('');
    try {
      const zip = new JSZip();
      for (const letter of download) {
        const blob = await pdf(<OfferLetterPDF letter={letter} settings={settings}/>).toBlob();
        const filename = `${letter.referenceNo || 'Letter'}_${letter.candidateName}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 110) + `_${letter.id}`;
        zip.file(`${filename}.pdf`, blob);
      }
      saveAs(await zip.generateAsync({ type: 'blob' }), `${archiveName.replace(/[^a-zA-Z0-9_-]/g, '_')}.zip`);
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
      {history.length > 0 && <div className="flex flex-wrap items-center gap-3"><button type="button" onClick={() => setSelectedIds(selected.length === matches.length ? [] : matches.map(letter => letter.id))} className="studio-button studio-button-secondary">{matches.length > 0 && selected.length === matches.length ? 'Clear selection' : 'Select all'}</button><button type="button" disabled={!selected.length || downloading} onClick={() => void downloadLetters(selected)} className="studio-button studio-button-primary"><Download size={16}/>{downloading ? 'Creating ZIP…' : `Download selected (${selected.length}) as ZIP`}</button>{downloadError && <p role="alert" className="text-sm text-rose-600">{downloadError}</p>}</div>}
      <label className="block text-sm font-semibold">Search letter history<input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Name, employee ID, reference or role" className="mt-2 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-4 dark:border-slate-700 dark:bg-slate-900"/></label>
      <section aria-label={`${category.type} history`}>
        {!!matches.length && <button type="button" disabled={downloading} onClick={() => void downloadLetters(matches)} className="studio-button studio-button-secondary mb-4"><Download size={16}/>{downloading ? 'Creating ZIP…' : `Download all${query ? ' matches' : ''} (${matches.length})`}</button>}
        {!!selected.length && <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sky-200 bg-sky-50 p-4 dark:border-slate-700 dark:bg-slate-800"><span className="text-sm font-semibold">{selected.length} letters selected</span><button type="button" disabled={deletingBatch} onClick={() => {setBatchToDelete(selected); setDeleteError('');}} className="studio-button studio-button-secondary text-rose-600"><Trash2 size={16}/>Delete selected</button></div>}
        {matches.length ? <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{entries.map(entry => {
          if (entry.batch) return <article key={entry.id} className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <label className="mb-3 flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={entry.letters.every(letter => selectedIds.includes(letter.id))} onChange={event => setSelectedIds(ids => event.target.checked ? [...new Set([...ids,...entry.letters.map(letter => letter.id)])] : ids.filter(id => !entry.letters.some(letter => letter.id === id)))}/>Select batch</label>
            <h2 className="break-words text-base font-bold">{entry.name}</h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{entry.letters.length} letters · Bulk upload</p>
            <p className="mt-2 text-xs text-slate-500">Saved {entry.letters[0].createdAt?.slice(0,10) || entry.letters[0].issueDate}</p>
            <button type="button" disabled={downloading} onClick={() => void downloadLetters(entry.letters, `TechLiha_${entry.name.replace(/\.[^.]+$/, '')}`)} className="studio-button studio-button-primary mt-4"><Download size={16}/>{downloading ? 'Creating ZIP…' : `Download all (${entry.letters.length})`}</button>
            <button type="button" disabled={deletingBatch} onClick={() => { setBatchToDelete(entry.letters); setDeleteError(''); }} className="studio-button studio-button-secondary mt-2 text-rose-600"><Trash2 size={16}/>Delete batch</button>
            <details className="mt-4"><summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold">View letters ({entry.letters.length})</summary>
              <div className="max-h-96 space-y-3 overflow-auto">{entry.letters.map(letter => <div key={letter.id} className="border-t border-slate-200 pt-3 dark:border-slate-700">
                <p className="text-sm font-semibold">{letter.candidateName}</p><p className="break-all text-xs text-slate-500">{letter.referenceNo}</p>
                <button type="button" disabled={downloading} onClick={() => void downloadPDF(letter)} className="studio-button studio-button-secondary mt-2 text-xs"><Download size={14}/>Download PDF</button>
                <div className="mt-2 flex flex-wrap gap-2"><button type="button" onClick={() => setSelectedLetter(letter)} className="studio-button studio-button-secondary text-xs"><Eye size={14}/>Preview</button><button type="button" aria-label={`Edit ${letter.candidateName}`} onClick={() => onEditLetter(letter)} className="studio-button studio-button-secondary"><Edit3 size={14}/></button><button type="button" aria-label={`Delete ${letter.candidateName}`} onClick={() => setConfirmDeleteId(letter.id)} className="studio-button studio-button-secondary text-rose-600"><Trash2 size={14}/></button></div>
              </div>)}</div>
            </details>
          </article>;
          const letter = entry.letters[0];
          return <article key={letter.id} className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <label className="mb-3 flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={selectedIds.includes(letter.id)} onChange={event => setSelectedIds(ids => event.target.checked ? [...new Set([...ids, letter.id])] : ids.filter(id => id !== letter.id))}/><span>Select letter</span></label>
          <h2 className="break-words text-base font-bold">{letter.candidateName}</h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{letter.designation} · {letter.department}</p>
          <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">Issued {letter.issueDate}</p>
          <dl className="mt-4 space-y-2 rounded-xl bg-slate-50 p-3 text-xs dark:bg-slate-800"><div><dt className="text-slate-500">Letter reference</dt><dd className="mt-1 break-all font-semibold">{letter.referenceNo || 'Legacy letter'}</dd></div><div><dt className="text-slate-500">Employee / intern ID</dt><dd className="mt-1 font-semibold">{letter.employeeId || 'Not linked to a People profile'}</dd></div></dl>
          <button type="button" disabled={downloading} onClick={() => void downloadPDF(letter)} className="studio-button studio-button-primary mt-4"><Download size={16}/>Download PDF</button>
          <div className="mt-auto flex flex-wrap gap-2 pt-5"><button type="button" onClick={() => setSelectedLetter(letter)} className="studio-button studio-button-secondary text-xs"><Eye size={14}/>Preview</button><button type="button" aria-label={`Edit ${letter.candidateName}`} onClick={() => onEditLetter(letter)} className="studio-button studio-button-secondary"><Edit3 size={14}/></button><button type="button" aria-label={`Delete ${letter.candidateName}`} onClick={() => setConfirmDeleteId(letter.id)} className="studio-button studio-button-secondary text-rose-600"><Trash2 size={14}/></button></div>
        </article>;})}</div> : <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-slate-900"><Mail className="mx-auto mb-3 text-slate-400"/><h2 className="font-semibold">{query ? 'No matching letters' : 'No letters created yet'}</h2><p className="mt-2 text-sm text-slate-500">{query ? 'Try another name, employee ID or reference.' : 'Use Create letter or Bulk generation above to get started.'}</p></div>}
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

      {downloadError && <p role="alert" className="text-sm text-rose-600">{downloadError}</p>}
      {batchToDelete && createPortal(
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div role="dialog" aria-modal="true" aria-labelledby="delete-letter-batch-title" className="w-full max-w-md space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-700 dark:bg-slate-900">
            <h2 id="delete-letter-batch-title" className="text-lg font-bold">Delete {batchToDelete.length} letters?</h2>
            <p className="text-sm">These selected letters will be removed from saved history.</p>
            {deleteError && <p role="alert" className="text-sm text-rose-600">{deleteError}</p>}
            <div className="flex justify-end gap-3">
              <button type="button" disabled={deletingBatch} onClick={() => setBatchToDelete(null)} className="studio-button studio-button-secondary">Cancel</button>
              <button type="button" disabled={deletingBatch} onClick={() => void deleteBatch()} className="studio-button studio-button-secondary text-rose-600"><Trash2 size={16}/>{deletingBatch ? 'Deleting...' : `Delete ${batchToDelete.length} letters`}</button>
            </div>
          </div>
        </div>, document.body
      )}
      {/* CONFIRM DELETE DIALOG OVERLAY */}
      {confirmDeleteId && createPortal(
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-gray-200 dark:border-slate-800 p-6 max-w-md w-full shadow-xl space-y-6 animate-scale-up text-left">
            <div className="space-y-2">
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Delete letter?</h3>
              <p className="text-xs text-slate-500">
                This letter will be removed from saved history.
              </p>
            </div>
            {deleteError && <p role="alert" className="text-sm text-rose-600">{deleteError}</p>}
            <div className="flex space-x-3 justify-end">
              <button
                onClick={() => setConfirmDeleteId(null)}
                disabled={deletingSingle}
                className="px-4 py-2 bg-gray-100 hover:bg-gray-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-extrabold text-xs uppercase tracking-wider rounded-xl cursor-pointer transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => handleDelete(confirmDeleteId)}
                disabled={deletingSingle}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-xs uppercase tracking-wider rounded-xl cursor-pointer transition-colors"
              >
                {deletingSingle ? 'Deleting…' : 'Delete letter'}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

    </div>
  );
}
