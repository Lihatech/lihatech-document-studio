import type { EmployeeProfile } from '../lib/documentStudio';

type Props = {
  profile: EmployeeProfile;
  onChange: (profile: EmployeeProfile) => void;
  onPayChange: (field: 'basicSalary' | 'hra' | 'allowances', value: string) => void;
  disabled: boolean;
};

const inputClass = 'mt-2 block min-h-11 w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 py-2 text-base font-normal text-slate-900 outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';
const sectionClass = 'min-w-0 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-700 dark:bg-slate-900';
const gridClass = 'grid grid-cols-1 gap-4 sm:grid-cols-2';
const dayOptions = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const timeOptions = Array.from({ length: 33 }, (_, index) => {
  const totalMinutes = 6 * 60 + index * 30;
  const hour24 = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const suffix = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 || 12;
  return `${hour12}${minutes ? ':30' : ''} ${suffix}`;
});

function splitRange(value: string | undefined, fallbackStart: string, fallbackEnd: string) {
  const parts = (value || '').split(/\s+to\s+/i).map(part => part.trim()).filter(Boolean);
  return [parts[0] || fallbackStart, parts[1] || fallbackEnd] as const;
}

export default function PersonProfileFields({ profile, onChange, onPayChange, disabled }: Props) {
  const intern = profile.personnelType === 'intern';
  const [workingDayStart, workingDayEnd] = splitRange(profile.workingDays, 'Monday', 'Saturday');
  const [workingHourStart, workingHourEnd] = splitRange(profile.workingHours, '10 AM', '5 PM');
  const availableDays = Array.from(new Set([...dayOptions, workingDayStart, workingDayEnd]));
  const availableTimes = Array.from(new Set([...timeOptions, workingHourStart, workingHourEnd]));
  const updateRange = (field: 'workingDays' | 'workingHours', start: string, end: string) => onChange({ ...profile, [field]: `${start} to ${end}` });
  function field(key: keyof EmployeeProfile, label: string, placeholder = '', type = 'text') {
    const value = String(profile[key] ?? '');
    // Keep older, manually entered joining dates editable in their original format.
    const inputType = type === 'date' && value && !/^\d{4}-\d{2}-\d{2}$/.test(value) ? 'text' : type;
    return <label key={key} className="block min-w-0 text-sm font-semibold text-slate-700 dark:text-slate-200">{label}
      <input type={inputType} value={value} placeholder={placeholder} disabled={disabled} className={inputClass}
        onChange={event => onChange({ ...profile, [key]: event.target.value })}/>
    </label>;
  }
  function amount(key: 'basicSalary' | 'hra' | 'allowances' | 'pf' | 'professionalTax', label: string) {
    return <label key={key} className="block min-w-0 text-sm font-semibold text-slate-700 dark:text-slate-200">{label}
      <input type="text" inputMode="decimal" value={profile[key] || ''} placeholder="0" disabled={disabled} className={inputClass}
        onChange={event => {
          const raw = event.target.value;
          if (!/^\d*(\.\d{0,2})?$/.test(raw)) return;
          if (key === 'pf' || key === 'professionalTax') onChange({ ...profile, [key]: Number(raw) || 0 });
          else onPayChange(key, raw);
        }}/>
    </label>;
  }
  return <div className="space-y-5">
    <fieldset className={sectionClass}>
      <legend className="px-1 text-base font-bold text-slate-900 dark:text-white">Profile basics</legend>
      <div className={gridClass}>
        <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200">Profile type
          <select value={profile.personnelType || 'employee'} disabled={disabled || !!profile.sourceOfferId} className={inputClass}
            onChange={event => onChange({ ...profile, personnelType: event.target.value as 'employee' | 'intern' })}>
            <option value="employee">Employee</option><option value="intern">Intern</option>
          </select>
          {profile.sourceOfferId && <span className="mt-2 block text-xs font-normal text-slate-500 dark:text-slate-400">Set by the selected offer.</span>}
        </label>
        <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800">
          <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">{intern ? 'Intern' : 'Employee'} ID</p>
          <p className="mt-2 text-sm font-semibold text-slate-900 dark:text-white">{profile.employeeId || 'Assigned automatically when saved'}</p>
        </div>
        {field('employeeName', 'Full name *', 'Enter the full name')}
        {field('email', 'Email', 'name@example.com', 'email')}
        {field('phone', 'Phone', 'Contact number', 'tel')}
        <label className="flex min-h-11 items-center gap-3 text-sm font-semibold">
          <input type="checkbox" checked={!!profile.emsAccessEnabled} disabled={disabled || !profile.email?.trim()} onChange={event => onChange({ ...profile, emsAccessEnabled: event.target.checked })}/>
          Enable employee / intern portal access
          <span className="text-xs font-normal text-slate-500">Use their Google login email. Access is off by default.</span>
        </label>
        {field('designation', 'Designation / role', intern ? 'e.g. AI/ML Intern' : 'e.g. Software Engineer')}
        {field('department', 'Department', 'e.g. Engineering')}
        {field('location', 'Work location', 'e.g. Kolhapur Office')}
      </div>
    </fieldset>
    <fieldset className={sectionClass}>
      <legend className="px-1 text-base font-bold text-slate-900 dark:text-white">{intern ? 'Internship details' : 'Employment details'}</legend>
      <div className={gridClass}>
        {field('dateOfJoining', 'Joining date', 'YYYY-MM-DD', 'date')}
        {intern ? <>
          {field('endDate', 'Internship end date', '', 'date')}
          {field('duration', 'Internship duration', 'e.g. 3 months')}
          <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200">Internship mode
            <select value={profile.mode || ''} onChange={event => onChange({ ...profile, mode: event.target.value })} disabled={disabled} className={inputClass}>
              <option value="">Select mode</option>
              {Array.from(new Set(['Online', 'Offline', 'Hybrid', ...(profile.mode ? [profile.mode] : [])])).map(mode => <option key={mode}>{mode}</option>)}
            </select>
          </label>
          {field('skillCategory', 'Skill category', 'e.g. Machine learning')}
        </> : <>
          {field('employmentType', 'Employment type', 'e.g. Full-time')}
          {field('probation', 'Probation period', 'e.g. 3 months')}
        </>}
        {field('noticePeriod', 'Notice period', 'e.g. 30 days')}
        <div className="min-w-0">
          <span className="block text-sm font-semibold text-slate-700 dark:text-slate-200">Working days</span>
          <div className="mt-2 flex items-center gap-2">
            <select aria-label="Working days start" value={workingDayStart} disabled={disabled} className={inputClass.replace('mt-2 ', '')} onChange={event => updateRange('workingDays', event.target.value, workingDayEnd)}>
              {availableDays.map(day => <option key={day}>{day}</option>)}
            </select>
            <span className="shrink-0 text-sm font-semibold text-slate-500">to</span>
            <select aria-label="Working days end" value={workingDayEnd} disabled={disabled} className={inputClass.replace('mt-2 ', '')} onChange={event => updateRange('workingDays', workingDayStart, event.target.value)}>
              {availableDays.map(day => <option key={day}>{day}</option>)}
            </select>
          </div>
        </div>
        <div className="min-w-0">
          <span className="block text-sm font-semibold text-slate-700 dark:text-slate-200">Working hours</span>
          <div className="mt-2 flex items-center gap-2">
            <select aria-label="Working hours start" value={workingHourStart} disabled={disabled} className={inputClass.replace('mt-2 ', '')} onChange={event => updateRange('workingHours', event.target.value, workingHourEnd)}>
              {availableTimes.map(time => <option key={time}>{time}</option>)}
            </select>
            <span className="shrink-0 text-sm font-semibold text-slate-500">to</span>
            <select aria-label="Working hours end" value={workingHourEnd} disabled={disabled} className={inputClass.replace('mt-2 ', '')} onChange={event => updateRange('workingHours', workingHourStart, event.target.value)}>
              {availableTimes.map(time => <option key={time}>{time}</option>)}
            </select>
          </div>
        </div>
      </div>
      <label className="mt-4 block text-sm font-semibold text-slate-700 dark:text-slate-200">Reporting instructions
        <textarea rows={2} value={profile.reportingInstructions || ''} disabled={disabled} className={inputClass}
          placeholder="Any instructions for the first day" onChange={event => onChange({ ...profile, reportingInstructions: event.target.value })}/>
      </label>
    </fieldset>
    <details className={sectionClass}>
      <summary className="min-h-11 cursor-pointer text-base font-bold text-slate-900 dark:text-white">Personal details <span className="text-sm font-normal text-slate-500 dark:text-slate-400">· optional</span></summary>
      <div className={`mt-3 ${gridClass}`}>
        {field('dob', 'Date of birth', '', 'date')}
        {field('parentName', 'Parent / guardian name')}
        {field('pan', 'PAN')}
        {field('aadhaar', 'Aadhaar (masked)', 'e.g. XXXX XXXX 1234')}
      </div>
      <label className="mt-4 block text-sm font-semibold text-slate-700 dark:text-slate-200">{intern ? 'Address / college' : 'Address'}
        <textarea rows={3} value={profile.address || ''} disabled={disabled} className={inputClass} onChange={event => onChange({ ...profile, address: event.target.value })}/>
      </label>
    </details>
    <details className={sectionClass}>
      <summary className="min-h-11 cursor-pointer text-base font-bold text-slate-900 dark:text-white">{intern ? 'Stipend & payroll' : 'Salary & payroll'} <span className="text-sm font-normal text-slate-500 dark:text-slate-400">· optional</span></summary>
      <p className="mb-4 text-sm text-slate-500 dark:text-slate-400">Monthly amounts in rupees. Complete these when preparing payslips.</p>
      <div className={gridClass}>
        {amount('basicSalary', intern ? 'Monthly stipend (₹)' : 'Monthly basic salary (₹)')}
        {amount('hra', 'Monthly HRA (₹)')}
        {amount('allowances', 'Monthly allowances (₹)')}
        {amount('pf', 'Monthly PF deduction (₹)')}
        {amount('professionalTax', 'Monthly professional tax (₹)')}
        {field('bankAccName', 'Bank account / bank name')}
        {field('pfAccountNumber', 'PF account number')}
        {field('uan', 'UAN')}
      </div>
    </details>
  </div>;
}
