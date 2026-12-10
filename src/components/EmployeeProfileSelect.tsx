import { useId, useState } from 'react';
import type { EmployeeProfile } from '../lib/documentStudio';

export default function EmployeeProfileSelect({ employees, value, onSelect, disabled = false, emptyLabel = 'New person — ID assigned when saved' }: {
  employees: EmployeeProfile[]; value: string; onSelect: (profile: EmployeeProfile | null) => void; disabled?: boolean; emptyLabel?: string;
}) {
  const id = useId();
  const [query, setQuery] = useState('');
  const matches = employees.filter(profile => `${profile.employeeId} ${profile.employeeName} ${profile.designation} ${profile.department}`.toLowerCase().includes(query.toLowerCase()));
  const selected = employees.find(profile => profile.employeeId === value);
  const options = selected && !matches.includes(selected) ? [selected, ...matches] : matches;
  return <div className="space-y-3 rounded-xl border border-slate-200 p-4 dark:border-slate-700">
    <label htmlFor={`${id}-search`} className="block text-sm font-semibold">Search employees and interns</label>
    <input id={`${id}-search`} type="search" value={query} disabled={disabled} onChange={event => setQuery(event.target.value)} placeholder="Name, TL-101, role or department" className="min-h-11 w-full rounded-lg border border-slate-300 bg-transparent px-3 text-sm dark:border-slate-700" />
    <label htmlFor={`${id}-select`} className="block text-sm font-semibold">Employee / intern profile</label>
    <select id={`${id}-select`} value={value} disabled={disabled} onChange={event => onSelect(employees.find(profile => profile.employeeId === event.target.value) || null)} className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900">
      <option value="">{emptyLabel}</option>
      {options.map(profile => <option key={profile.employeeId} value={profile.employeeId}>{profile.employeeId} — {profile.employeeName} ({profile.personnelType === 'intern' ? 'Intern' : 'Employee'})</option>)}
    </select>
    {!matches.length && query && <p className="text-xs text-slate-500">No matching profiles.</p>}
  </div>;
}
