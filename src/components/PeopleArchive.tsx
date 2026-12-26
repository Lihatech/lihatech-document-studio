import { useEffect, useRef, useState } from 'react';
import { RotateCcw, Trash2 } from 'lucide-react';
import Modal from './Modal';
import { supabase } from '../lib/supabase';
import { errorMessage, rememberStudioRecord, type EmployeeProfile, type StudioRecord } from '../lib/documentStudio';

export default function PeopleArchive({ employees, onSaveEmployees, onClose }: {
  employees: EmployeeProfile[];
  onSaveEmployees: (people: EmployeeProfile[]) => Promise<boolean>;
  onClose: () => void;
}) {
  const [rows, setRows] = useState<StudioRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const [query, setQuery] = useState('');
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState('');
  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        if (!supabase) throw new Error('Supabase is not configured.');
        const archived: StudioRecord[] = [];
        for (let offset = 0; ; offset += 500) {
          const result = await supabase.from('document_studio_records')
            .select('kind,record_id,data,version,archived').eq('kind', 'employee').eq('archived', true)
            .order('record_id').range(offset, offset + 499);
          if (result.error) throw result.error;
          archived.push(...result.data as StudioRecord[]);
          if (result.data.length < 500) break;
        }
        if (!cancelled) setRows(archived);
      } catch (cause) { if (!cancelled) setError(errorMessage(cause)); }
      finally { if (!cancelled) setLoading(false); }
    }
    void load();
    return () => { cancelled = true; };
  }, []);

  async function act(row: StudioRecord, action: 'restore' | 'delete') {
    if (running.current) return;
    running.current = true; setBusy(true); setError('');
    try {
      if (action === 'restore') {
        if (employees.some(person => person.employeeId === row.record_id)) throw new Error('This profile is already active. Close and refresh the archive.');
        rememberStudioRecord(row);
        const person = row.data as unknown as EmployeeProfile;
        if (!await onSaveEmployees([...employees, { ...person, emsAccessEnabled: false }])) {
          throw new Error('Could not restore the profile. Check the save error and refresh before trying again.');
        }
      } else {
        if (confirmation !== row.record_id) return;
        if (!supabase) throw new Error('Supabase is not configured.');
        const result = await supabase.rpc('delete_archived_person', { p_record_id: row.record_id, p_expected_version: row.version });
        if (result.error) throw result.error;
      }
      setRows(current => current.filter(item => item.record_id !== row.record_id));
      setConfirmId(null); setConfirmation('');
    } catch (cause) { setError(errorMessage(cause)); }
    finally { running.current = false; setBusy(false); }
  }

  const visible = rows.filter(row => [row.record_id, row.data.employeeName, row.data.email, row.data.archivedEmail]
    .some(value => String(value || '').toLowerCase().includes(query.trim().toLowerCase())));
  return <Modal title="People archive" onClose={onClose} busy={busy} wide>
    <p className="mb-4 text-sm">Restore a profile or permanently delete an unused profile. Linked documents and EMS history prevent permanent deletion. Restored profiles require EMS access to be enabled again.</p>
    <label className="block text-sm font-semibold">Search archived people<input type="search" value={query} onChange={event => setQuery(event.target.value)} className="mt-2 mb-4 w-full rounded-lg border p-3 dark:bg-slate-900" /></label>
    {error && <p role="alert" className="mb-4 rounded-lg bg-rose-50 p-3 text-rose-800">{error}</p>}
    {loading ? <p role="status">Loading archive…</p> : !visible.length ? <p>{rows.length ? 'No matching archived people.' : 'No archived people.'}</p> :
      <div className="space-y-3">{visible.map(row => <article key={row.record_id} className="rounded-xl border p-4 dark:border-slate-700">
        <h3 className="font-bold">{String(row.data.employeeName || row.record_id)}</h3>
        <p className="mt-1 break-all text-sm">{row.record_id} · {row.data.personnelType === 'intern' ? 'Intern' : 'Employee'}{row.data.email ? ` · ${String(row.data.email)}` : ''}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" disabled={busy} onClick={() => void act(row, 'restore')} className="studio-button studio-button-secondary"><RotateCcw size={16} />Restore</button>
          <button type="button" disabled={busy} onClick={() => { setConfirmId(row.record_id); setConfirmation(''); setError(''); }} className="studio-button studio-button-secondary text-rose-600"><Trash2 size={16} />Delete permanently</button>
        </div>
        {confirmId === row.record_id && <div className="mt-4 space-y-3 rounded-lg border border-rose-300 p-3">
          <p className="text-sm">This removes the LMS profile and its unused EMS account. This cannot be undone. A replacement profile will receive a new ID.</p>
          <label className="block text-sm">Type {row.record_id} to confirm<input value={confirmation} disabled={busy} onChange={event => setConfirmation(event.target.value)} autoComplete="off" className="mt-2 block w-full rounded-lg border p-2 dark:bg-slate-900" /></label>
          <div className="flex gap-2"><button type="button" disabled={busy || confirmation !== row.record_id} onClick={() => void act(row, 'delete')} className="studio-button studio-button-secondary text-rose-600">{busy ? 'Deleting…' : 'Confirm permanent deletion'}</button><button type="button" disabled={busy} onClick={() => setConfirmId(null)} className="studio-button studio-button-secondary">Cancel</button></div>
        </div>}
      </article>)}</div>}
  </Modal>;
}
