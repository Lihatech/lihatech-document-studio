import { showWarning } from '../lib/dialogs';
import type { EmployeeProfile } from '../lib/documentStudio';
import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { 
  Save, 
  Receipt,
  User,
  Building,
  Calendar,
  Briefcase,
  DollarSign,
  Plus,
  Minus,
  Users,
  Search,
  X,
  Trash2,
  Edit,
  Check
} from 'lucide-react';
import { Payslip, CompanySettings, Letter } from '../types';
import { emptyEmployeeProfile, employeeProfileFromOffer, isEmploymentOffer } from '../utils/offerProfile';
import PayslipPreview from '../components/payslip/PayslipPreview';
import { getPayslipMonths, payslipMonthInput, currentPayslipMonth } from '../utils/payslipMonths';
import EmployeeProfileSelect from '../components/EmployeeProfileSelect';
import PersonProfileFields from '../components/PersonProfileFields';
import PeopleArchive from '../components/PeopleArchive';

interface PayslipBuilderProps {
  offers?: Letter[];
  profilesOnly?: boolean;
  onBack: () => void;
  settings: CompanySettings;
  employees: EmployeeProfile[];
  existingPayslips: Payslip[];
  onSaveEmployees: (employees: EmployeeProfile[]) => Promise<boolean>;
  onSavePayslip: (payslip: Payslip) => Promise<boolean>;
  onSavePayslips: (payslips: Payslip[]) => Promise<boolean>;
  editingPayslip?: Payslip | null;
  navigate: (path: string) => void;
}



export default function PayslipBuilder({
  offers = [],
  profilesOnly = false,
  onBack,
  settings,
  employees,
  existingPayslips,
  onSaveEmployees,
  onSavePayslip,
  onSavePayslips,
  editingPayslip = null,
  navigate
}: PayslipBuilderProps) {
  
  // Form Fields State
  const [employeeName, setEmployeeName] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [designation, setDesignation] = useState('');
  const [department, setDepartment] = useState('');
  const [monthAndYear, setMonthAndYear] = useState(currentPayslipMonth);
  const salaryMonthRef = useRef<HTMLInputElement>(null);
  const [monthlyRange, setMonthlyRange] = useState(false);
  const [fromMonth, setFromMonth] = useState('');
  const [toMonth, setToMonth] = useState('');
  const [bulkSaving, setBulkSaving] = useState(false);
  const [paymentDate, setPaymentDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [pan, setPan] = useState('');
  const [dateOfJoining, setDateOfJoining] = useState('');
  const [bankAccName, setBankAccName] = useState('');
  const [location, setLocation] = useState('');
  const [pfAccountNumber, setPfAccountNumber] = useState('');
  const [daysInMonth, setDaysInMonth] = useState<number>(0);
  const [uan, setUan] = useState('');
  const [effectiveWorkDays, setEffectiveWorkDays] = useState<number>(0);
  const [lop, setLop] = useState<number>(0);
  const [showEmployeeModal, setShowEmployeeModal] = useState(false);
  const [employeeSearch, setEmployeeSearch] = useState('');
  const [peopleType, setPeopleType] = useState<'employee' | 'intern'>('employee');
  const [showPeopleArchive, setShowPeopleArchive] = useState(false);

  // Dynamic Employee Storage & Editing State
  const [editingProfile, setEditingProfile] = useState<EmployeeProfile | null>(null);
  const [profileSource, setProfileSource] = useState<'manual' | 'offer'>('manual');
  const availableOffers = offers.filter(offer => isEmploymentOffer(offer) && !offer.employeeId &&
    !employees.some(person => person.sourceOfferId === offer.id))
    .sort((a,b) => (b.createdAt || b.issueDate).localeCompare(a.createdAt || a.issueDate));
  const [savingProfile, setSavingProfile] = useState(false);
  const profileSaveRef = useRef(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const updateProfilePay = (field: 'basicSalary' | 'hra' | 'allowances', raw: string) => {
    if (!editingProfile) return;
    const amount = Math.max(0, Number(raw) || 0);
    const updated = { ...editingProfile, [field]: amount };
    updated.salaryAutoBasic = false; updated.salaryAutoHra = false; updated.salaryAutoSpecial = false;
    if (field === 'allowances') { updated.specialAllowance = amount; updated.otherAllowance = 0; }
    if (updated.personnelType === 'intern') {
      if (field === 'basicSalary') { updated.stipend = String(amount); updated.noStipend = amount === 0; }
    } else {
      updated.annualCTC = (updated.basicSalary + updated.hra + updated.allowances + (updated.employerPF || 0) + (updated.employerESIC || 0) + (updated.otherBenefits || 0)) * 12;
    }
    setEditingProfile(updated);
  };



  // Earnings Numbers
  const [basicSalary, setBasicSalary] = useState<number>(0);
  const [hra, setHra] = useState<number>(0);
  const [allowances, setAllowances] = useState<number>(0);
  const [bonus, setBonus] = useState<number>(0);

  // Deductions Numbers
  const [pf, setPf] = useState<number>(0);
  const professionalTax = 200;
  const [deductions, setDeductions] = useState<number>(0);

  // View Switching (for small screens)
  const [activeTab, setActiveTab] = useState<'form' | 'preview'>('form');

  // Load defaults or editing values
  useEffect(() => {
    if (editingPayslip) {
      setMonthlyRange(false);
      setEmployeeName(editingPayslip.employeeName);
      setEmployeeId(editingPayslip.employeeId);
      setDesignation(editingPayslip.designation);
      setDepartment(editingPayslip.department);
      setMonthAndYear(editingPayslip.monthAndYear);
      setPaymentDate(editingPayslip.paymentDate || '');
      setBasicSalary(Number(editingPayslip.basicSalary || 0));
      setHra(Number(editingPayslip.hra || 0));
      setAllowances(Number(editingPayslip.allowances || 0));
      setBonus(Number(editingPayslip.bonus || 0));
      setPf(Number(editingPayslip.pf || 0));
      setDeductions(Number(editingPayslip.deductions || 0));
      setPan(editingPayslip.pan);
      setDateOfJoining(editingPayslip.dateOfJoining);
      setBankAccName(editingPayslip.bankAccName);
      setLocation(editingPayslip.location);
      setPfAccountNumber(editingPayslip.pfAccountNumber);
      setDaysInMonth(Number(editingPayslip.daysInMonth ?? 30));
      setUan(editingPayslip.uan);
      setEffectiveWorkDays(Number(editingPayslip.effectiveWorkDays ?? 30));
      setLop(Number(editingPayslip.lop ?? 0));
    } else {
      setMonthlyRange(false);
      // Set to empty/0 to trigger grayed out placeholder mode!
      setEmployeeName('');
      setEmployeeId('');
      setDesignation('');
      setDepartment('');
      setPan('');
      setDateOfJoining('');
      setBankAccName('');
      setLocation('');
      setPfAccountNumber('');
      setDaysInMonth(0);
      setUan('');
      setEffectiveWorkDays(0);
      setLop(0);
      setBasicSalary(0);
      setHra(0);
      setAllowances(0);
      setBonus(0);
      setPf(0);
      setDeductions(0);
      
      setMonthAndYear(currentPayslipMonth());
    }
  }, [editingPayslip]);

  const effectiveBasic = basicSalary;
  const grossSalary = effectiveBasic + hra + allowances + bonus;
  const totalDeductions = pf + professionalTax + deductions;
  const netSalary = grossSalary - totalDeductions;
  const months = getPayslipMonths(fromMonth, toMonth, Number(paymentDate.slice(-2)));
  const duplicateMonths = months.filter(month => existingPayslips.some(payslip =>
    payslip.employeeId.trim().toLowerCase() === employeeId.trim().toLowerCase() &&
    payslip.monthAndYear.trim().toLowerCase() === month.monthAndYear.toLowerCase()
  ));

  const handleSave = async () => {
    if (!employeeName.trim()) {
      showWarning('Select an employee profile or enter the employee name.'); return;
    }
    if (!payslipMonthInput(monthAndYear)) {
      await showWarning('Select the salary month and year.');
      salaryMonthRef.current?.focus(); return;
    }
    const amounts = [basicSalary, hra, allowances, bonus, pf, professionalTax, deductions];
    if (amounts.some(value => !Number.isFinite(value) || value < 0) || totalDeductions > grossSalary) {
      showWarning('Enter valid non-negative salary amounts; deductions cannot exceed gross salary.'); return;
    }
    if (daysInMonth < 1 || daysInMonth > 31 || effectiveWorkDays < 0 || effectiveWorkDays > daysInMonth || lop < 0 || lop > daysInMonth) {
      showWarning('Check the days in month, effective work days, and loss of pay days.'); return;
    }
    const finalName = employeeName.trim();
    const finalId = employeeId.trim();
    const finalDesignation = designation.trim();
    const finalDepartment = department.trim();
    const finalMonthAndYear = monthAndYear.trim();
    const finalBasicSalary = basicSalary;
    const finalHra = hra || 0;
    const finalAllowances = allowances || 0;
    const finalBonus = bonus || 0;
    const finalPf = pf || 0;
    const finalPT = professionalTax || 0;
    const finalDeductions = deductions || 0;
    const finalPan = pan.trim();
    const finalDoj = dateOfJoining.trim();
    const finalBankAccName = bankAccName.trim();
    const finalLocation = location.trim();
    const finalPfAccountNumber = pfAccountNumber.trim();
    const finalUan = uan.trim();
    const finalDaysInMonth = daysInMonth;
    const finalEffectiveWorkDays = effectiveWorkDays;
    const finalLop = lop || 0;

    const finalGrossSalary = finalBasicSalary + finalHra + finalAllowances + finalBonus;
    const finalTotalDeductions = finalPf + finalPT + finalDeductions;
    const finalNetSalary = finalGrossSalary - finalTotalDeductions;

    const savedPayslip: Payslip = {
      referenceNo: editingPayslip?.referenceNo,
      id: editingPayslip ? editingPayslip.id : crypto.randomUUID(),
      employeeName: finalName,
      employeeId: finalId,
      designation: finalDesignation,
      department: finalDepartment,
      monthAndYear: finalMonthAndYear,
      basicSalary: finalBasicSalary,
      hra: finalHra,
      allowances: finalAllowances,
      bonus: finalBonus,
      pf: finalPf,
      professionalTax: finalPT,
      deductions: finalDeductions,
      grossSalary: finalGrossSalary,
      totalDeductions: finalTotalDeductions,
      netSalary: finalNetSalary,
      paymentDate,
      createdAt: editingPayslip ? editingPayslip.createdAt : new Date().toISOString(),
      pan: finalPan,
      dateOfJoining: finalDoj,
      bankAccName: finalBankAccName,
      location: finalLocation,
      pfAccountNumber: finalPfAccountNumber,
      daysInMonth: finalDaysInMonth,
      uan: finalUan,
      effectiveWorkDays: finalEffectiveWorkDays,
      lop: finalLop
    };

    if (!await onSavePayslip(savedPayslip)) return;
    navigate('/payslip/old');
  };

  // Temp object for real-time preview
  const currentPayslip: Payslip = {
    referenceNo: editingPayslip?.referenceNo,
    id: editingPayslip ? editingPayslip.id : 'temp_payslip_id',
    employeeName: employeeName,
    employeeId: employeeId,
    designation: designation,
    department: department,
    monthAndYear: monthAndYear,
    basicSalary: basicSalary,
    hra: hra || 0,
    allowances: allowances || 0,
    bonus: bonus || 0,
    deductions: deductions || 0,
    pf: pf || 0,
    professionalTax: professionalTax || 0,
    grossSalary: (basicSalary) + (hra || 0) + (allowances || 0) + (bonus || 0),
    totalDeductions: (pf || 0) + (professionalTax || 0) + (deductions || 0),
    netSalary: ((basicSalary) + (hra || 0) + (allowances || 0) + (bonus || 0)) - ((pf || 0) + (professionalTax || 0) + (deductions || 0)),
    paymentDate,
    createdAt: new Date().toISOString(),
    pan: pan,
    dateOfJoining: dateOfJoining,
    bankAccName: bankAccName,
    location: location,
    pfAccountNumber: pfAccountNumber,
    daysInMonth: daysInMonth,
    uan: uan,
    effectiveWorkDays: effectiveWorkDays,
    lop: lop || 0
  };

  const firstMonth = months[0];
  const previewPayslip = monthlyRange && firstMonth ? {
    ...currentPayslip,
    monthAndYear: firstMonth.monthAndYear,
    paymentDate: firstMonth.paymentDate,
    daysInMonth: firstMonth.daysInMonth,
    effectiveWorkDays: Math.max(0, firstMonth.daysInMonth - lop),
  } : currentPayslip;

  const handleBulkSave = async () => {
    if (bulkSaving) return;
    if (!employeeName.trim() || !employeeId.trim()) {
      showWarning('Employee name and employee ID are required.'); return;
    }
    if (!paymentDate || !months.length) {
      showWarning('Choose a payment date and a valid month range of up to 60 months.'); return;
    }
    const amounts = [basicSalary, hra, allowances, bonus, pf, professionalTax, deductions];
    if (amounts.some(value => !Number.isFinite(value) || value < 0) || totalDeductions > grossSalary) {
      showWarning('Enter valid non-negative salary amounts; deductions cannot exceed gross salary.'); return;
    }
    if (!Number.isInteger(lop) || lop < 0 || months.some(month => lop > month.daysInMonth)) {
      showWarning('Loss of pay days cannot exceed the days in any selected month.'); return;
    }
    if (duplicateMonths.length) {
      showWarning(`A payslip already exists for ${employeeName.trim()} in ${duplicateMonths[0].monthAndYear}. Edit that payslip or choose another range.`); return;
    }
    const createdAt = new Date().toISOString();
    const rows = months.map(month => ({
      ...currentPayslip,
      id: crypto.randomUUID(),
      employeeName: employeeName.trim(), employeeId: employeeId.trim(),
      designation: designation.trim(), department: department.trim(),
      pan: pan.trim(), dateOfJoining: dateOfJoining.trim(), bankAccName: bankAccName.trim(),
      location: location.trim(), pfAccountNumber: pfAccountNumber.trim(), uan: uan.trim(),
      monthAndYear: month.monthAndYear, paymentDate: month.paymentDate,
      daysInMonth: month.daysInMonth, effectiveWorkDays: month.daysInMonth - lop,
      createdAt,
    }));
    setBulkSaving(true);
    try {
      if (await onSavePayslips(rows)) navigate('/payslip/old');
    } finally {
      setBulkSaving(false);
    }
  };

  const selectEmployee = (profile: EmployeeProfile | null) => {
    setEmployeeId(profile?.employeeId || '');
    setEmployeeName(profile?.employeeName || ''); setDesignation(profile?.designation || ''); setDepartment(profile?.department || '');
    setPan(profile?.pan || ''); setDateOfJoining(profile?.dateOfJoining || ''); setBankAccName(profile?.bankAccName || '');
    setLocation(profile?.location || ''); setPfAccountNumber(profile?.pfAccountNumber || ''); setUan(profile?.uan || '');
    setDaysInMonth(profile?.daysInMonth || 0); setEffectiveWorkDays(profile?.effectiveWorkDays || 0); setLop(profile?.lop || 0);
    setBasicSalary(profile?.basicSalary || 0); setHra(profile?.hra || 0); setAllowances(profile?.allowances || 0);
    setPf(profile?.pf || 0); setBonus(0); setDeductions(0);
  };

  const peopleQuery = employeeSearch.trim().toLowerCase();
  const visiblePeople = employees.filter(person => (person.personnelType || 'employee') === peopleType).filter(person => [person.employeeName, person.employeeId, person.designation, person.department, person.location, person.email, person.phone]
    .some(value => value?.toLowerCase().includes(peopleQuery)));

  return (
    <div className="space-y-6 animate-fade-in py-2" id="payslip-builder-workspace">
      {profilesOnly && <section className="space-y-5">
        {showPeopleArchive && <PeopleArchive employees={employees} onSaveEmployees={onSaveEmployees} onClose={() => setShowPeopleArchive(false)} />}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div><h1 className="text-2xl font-bold">People</h1><p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{employees.length} saved {employees.length === 1 ? 'person' : 'people'}. Reuse their profiles in letters, certificates, and payslips.</p></div>
          <div className="flex flex-wrap gap-2"><button type="button" onClick={() => setShowPeopleArchive(true)} className="studio-button studio-button-secondary"><Trash2 size={16}/>Archive / Bin</button><button type="button" onClick={() => { setProfileSource('manual'); setEditingProfile({ ...emptyEmployeeProfile(), personnelType: peopleType }); setShowEmployeeModal(true); }} className="studio-button studio-button-primary"><Plus size={16}/>Add {peopleType === 'intern' ? 'intern' : 'employee'}</button></div>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {(['employee', 'intern'] as const).map(type => <button key={type} type="button" aria-pressed={peopleType === type} onClick={() => { setPeopleType(type); setConfirmDeleteId(null); }} className={`rounded-2xl border p-5 text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-600 ${peopleType === type ? 'border-teal-600 bg-teal-50 dark:bg-teal-950' : 'border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900'}`}>
            <span className="block text-lg font-bold">{type === 'employee' ? 'Employees' : 'Interns'}</span>
            <span className="mt-2 block text-2xl font-bold">{employees.filter(person => (person.personnelType || 'employee') === type).length}</span>
            <span className="mt-2 block text-sm text-slate-600 dark:text-slate-300">{type === 'employee' ? 'Employee profiles and employment details' : 'Intern profiles, duration and stipend details'}</span>
          </button>)}
        </div>
        {!!employees.length && <label className="block text-sm font-semibold">Search people<input type="search" value={employeeSearch} onChange={event => setEmployeeSearch(event.target.value)} placeholder="Name, ID, role, department or location" className="mt-2 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-4 dark:border-slate-700 dark:bg-slate-900"/></label>}
        {visiblePeople.length ? <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{visiblePeople.map(person => <article key={person.employeeId} className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2"><span className="rounded-lg bg-slate-100 px-2 py-1 text-xs font-semibold dark:bg-slate-800">{person.personnelType === 'intern' ? 'Intern' : 'Employee'}</span><span className="text-sm font-mono text-slate-500 dark:text-slate-400">{person.employeeId}</span></div>
          <h2 className="mt-4 break-words text-lg font-bold">{person.employeeName}</h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{[person.designation, person.department].filter(Boolean).join(' · ') || 'Role not added'}</p>
          {person.location && <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">{person.location}</p>}
          {person.email && <p className="mt-1 break-all text-sm text-slate-500 dark:text-slate-400">{person.email}</p>}
          {person.phone && <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{person.phone}</p>}
          {person.dateOfJoining && <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Joined {person.dateOfJoining}</p>}
          <div className="mt-auto flex flex-wrap items-center gap-2 pt-5">
            <button type="button" onClick={() => { setEditingProfile(person); setShowEmployeeModal(true); }} className="studio-button studio-button-secondary" aria-label={`Edit ${person.employeeName}`}><Edit size={16}/>Edit profile</button>
            {confirmDeleteId === person.employeeId ? <div className="flex flex-wrap items-center gap-2"><span className="text-sm">Move profile to archive?</span><button type="button" disabled={savingProfile} className="studio-button studio-button-secondary text-rose-600" onClick={async () => {
              if (profileSaveRef.current) return;
              profileSaveRef.current = true; setSavingProfile(true);
              try { if (await onSaveEmployees(employees.filter(row => row.employeeId !== person.employeeId))) setConfirmDeleteId(null); }
              finally { profileSaveRef.current = false; setSavingProfile(false); }
            }}>{savingProfile ? 'Archiving…' : 'Archive'}</button><button type="button" disabled={savingProfile} onClick={() => setConfirmDeleteId(null)} className="studio-button studio-button-secondary">Cancel</button></div> : <button type="button" aria-label={`Archive ${person.employeeName}`} onClick={() => setConfirmDeleteId(person.employeeId)} className="studio-button studio-button-secondary text-rose-600"><Trash2 size={16}/></button>}
          </div>
        </article>)}</div> : <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-slate-900"><Users className="mx-auto mb-3 text-slate-400"/><h2 className="font-semibold">{peopleQuery ? 'No matching people' : 'No people added yet'}</h2><p className="mt-2 text-sm text-slate-500 dark:text-slate-400">{peopleQuery ? 'Try another name, ID or role.' : 'Choose Create new profile to add an employee or intern.'}</p></div>}
      </section>}
      {!profilesOnly && <div>
      
      {/* Top Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center space-x-3">
          <div>
            <h1 className="text-2xl font-black text-gray-900 dark:text-white tracking-tight flex items-center gap-2">
              <Receipt className="h-6 w-6 text-teal-500" />
              <span>{editingPayslip ? 'Edit payslip' : 'Create payslip'}</span>
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Enter employee details and salary amounts, then preview and save.
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          {/* View Switchers for Mobile */}
          <div className="flex lg:hidden bg-gray-100 dark:bg-slate-800 p-1 rounded-xl">
            <button
              onClick={() => setActiveTab('form')}
              className={`px-3 py-1.5 text-xs font-extrabold uppercase tracking-wider rounded-lg transition-colors ${activeTab === 'form' ? 'bg-white dark:bg-slate-700 text-gray-900 dark:text-white shadow-xs' : 'text-gray-500'}`}
            >
              Form
            </button>
            <button
              onClick={() => setActiveTab('preview')}
              className={`px-3 py-1.5 text-xs font-extrabold uppercase tracking-wider rounded-lg transition-colors ${activeTab === 'preview' ? 'bg-white dark:bg-slate-700 text-gray-900 dark:text-white shadow-xs' : 'text-gray-500'}`}
            >
              Preview
            </button>
          </div>

          <button
            onClick={monthlyRange ? handleBulkSave : handleSave}
            disabled={bulkSaving}
            className="studio-button studio-button-primary text-sm"
          >
            <Save className="h-4 w-4" />
            <span>{bulkSaving ? 'Saving…' : monthlyRange ? months.length ? `Save ${months.length} monthly payslips` : 'Save monthly payslips' : 'Save Payslip'}</span>
          </button>
        </div>
      </div>

      {/* Two Column Forms Grid */}
      <div className={`grid grid-cols-1 md:grid-cols-2 gap-6 ${activeTab === 'form' ? 'grid' : 'hidden lg:grid'}`}>
        
        {/* COLUMN 1: EMPLOYEE DETAILS BLOCK */}
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 shadow-sm space-y-5 text-left h-full">
            
            <div className="flex items-center border-b border-gray-150 dark:border-slate-800 pb-3 mb-4">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">
                Employee & Salary Month Meta
              </span>
            </div>

            {!editingPayslip && <div className="rounded-xl border border-teal-200 bg-teal-50/60 p-3 dark:border-teal-900 dark:bg-teal-950/20">
              <p className="mb-2 text-xs font-bold text-slate-700 dark:text-slate-200">Generate for</p>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Payslip period">
                <button type="button" aria-pressed={!monthlyRange} onClick={() => setMonthlyRange(false)}
                  className={`rounded-lg px-3 py-2 text-xs font-bold ${!monthlyRange ? 'bg-teal-700 text-white' : 'border border-slate-300 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'}`}>One month</button>
                <button type="button" aria-pressed={monthlyRange} onClick={() => setMonthlyRange(true)}
                  className={`rounded-lg px-3 py-2 text-xs font-bold ${monthlyRange ? 'bg-teal-700 text-white' : 'border border-slate-300 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'}`}>Monthly range</button>
              </div>
            </div>}

            <div className="grid grid-cols-1 gap-4">
              <EmployeeProfileSelect employees={employees} value={employeeId} onSelect={selectEmployee} />
              
              {/* Field: Employee Name */}
              <div className="space-y-1.5">
                <label className="text-xs font-extrabold text-gray-700 dark:text-gray-300 uppercase tracking-wider flex items-center gap-1.5">
                  <User className="h-3.5 w-3.5 text-slate-400" />
                  <span>Employee Name</span>
                </label>
                <input
                  type="text"
                  required
                  value={employeeName}
                  onChange={(e) => setEmployeeName(e.target.value)}
                  placeholder="Employee name"
                  className="w-full px-4 py-2.5 text-sm rounded-xl border border-gray-250 dark:border-slate-700 bg-transparent text-gray-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-teal-500/20"
                />
              </div>

              {/* Grid block: ID & Role */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-extrabold text-gray-700 dark:text-gray-300 uppercase tracking-wider">Employee ID</label>
                  <input
                    type="text"
                    required
                    value={employeeId}
                    readOnly
                    placeholder="Assigned when saved (TL-101)"
                    className="w-full px-3 py-2.5 text-sm rounded-xl border border-gray-250 dark:border-slate-700 bg-transparent text-gray-900 dark:text-white focus:outline-hidden"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-extrabold text-gray-700 dark:text-gray-300 uppercase tracking-wider flex items-center gap-1.5">
                    <Briefcase className="h-3.5 w-3.5 text-slate-400" />
                    <span>Role / Designation</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={designation}
                    onChange={(e) => setDesignation(e.target.value)}
                    placeholder="Senior Web Developer"
                    className="w-full px-3 py-2.5 text-sm rounded-xl border border-gray-250 dark:border-slate-700 bg-transparent text-gray-900 dark:text-white focus:outline-hidden"
                  />
                </div>
              </div>

              {/* Grid block: Dept & Month */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className={`space-y-1.5 ${monthlyRange ? 'sm:col-span-2' : ''}`}>
                  <label className="text-xs font-extrabold text-gray-700 dark:text-gray-300 uppercase tracking-wider flex items-center gap-1.5">
                    <Building className="h-3.5 w-3.5 text-slate-400" />
                    <span>Department</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    placeholder="Web Development"
                    className="w-full px-3 py-2.5 text-sm rounded-xl border border-gray-250 dark:border-slate-700 bg-transparent text-gray-900 dark:text-white focus:outline-hidden"
                  />
                </div>
                {!monthlyRange && <div className="space-y-1.5">
                  <label htmlFor="payslip-salary-month" className="text-xs font-extrabold text-gray-700 dark:text-gray-300 uppercase tracking-wider">Salary month & year *</label>
                  <input
                    id="payslip-salary-month"
                    ref={salaryMonthRef}
                    type="month"
                    min="1900-01"
                    required
                    value={payslipMonthInput(monthAndYear)}
                    onChange={(e) => {
                      const month = getPayslipMonths(e.target.value, e.target.value, 1)[0];
                      setMonthAndYear(month?.monthAndYear || '');
                      if (month) {
                        setDaysInMonth(month.daysInMonth);
                        setEffectiveWorkDays(Math.max(0, month.daysInMonth - lop));
                      }
                    }}
                    className="w-full px-3 py-2.5 text-sm rounded-xl border border-gray-250 dark:border-slate-700 bg-transparent text-gray-900 dark:text-white focus:outline-hidden"
                  />
                  <p className="text-xs text-slate-500 dark:text-slate-400">The month this salary is for; it can differ from the payment date.</p>
                </div>}
              </div>

              {monthlyRange && <div className="rounded-xl border border-gray-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-950/40">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="space-y-1.5 text-xs font-bold text-slate-700 dark:text-slate-200">From month
                    <input type="month" value={fromMonth} onChange={event => setFromMonth(event.target.value)}
                      className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
                  </label>
                  <label className="space-y-1.5 text-xs font-bold text-slate-700 dark:text-slate-200">To month
                    <input type="month" value={toMonth} min={fromMonth || undefined} onChange={event => setToMonth(event.target.value)}
                      className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
                  </label>
                </div>
                <p className="mt-3 text-xs text-slate-600 dark:text-slate-300">One payslip is saved for every month in the range. Salary amounts and loss-of-pay days are copied; calendar days and paid days are calculated for each month. Edit an individual payslip later if its pay differs.</p>
                {months.length > 0 && <p className="mt-2 text-xs font-bold text-teal-800 dark:text-teal-300">{months.length} payslip{months.length === 1 ? '' : 's'}: {months[0].monthAndYear}{months.length > 1 ? ` – ${months[months.length - 1].monthAndYear}` : ''}</p>}
                {fromMonth && toMonth && !months.length && <p className="mt-2 text-xs font-bold text-rose-700" role="alert">Choose an end month on or after the start, within 60 months.</p>}
                {duplicateMonths.length > 0 && <p className="mt-2 text-xs font-bold text-rose-700" role="alert">Already saved: {duplicateMonths.map(month => month.monthAndYear).join(', ')}. Edit those records or choose another range.</p>}
              </div>}


              {/* Additional Employee Details */}
              <div className="border-t border-gray-100 dark:border-slate-800 pt-4 mt-2 space-y-4">
                <span className="text-xxs font-black text-slate-400 uppercase tracking-widest block">
                  Additional Employee Information
                </span>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xxs font-extrabold text-gray-700 dark:text-gray-300 uppercase tracking-wider">PAN Card</label>
                    <input
                      type="text"
                      value={pan}
                      onChange={(e) => setPan(e.target.value)}
                      placeholder="ACDPW1234F"
                      className="w-full px-3 py-2 text-xs rounded-lg border border-gray-250 dark:border-slate-700 bg-transparent text-gray-900 dark:text-white"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xxs font-extrabold text-gray-700 dark:text-gray-300 uppercase tracking-wider">Date of Joining</label>
                    <input
                      type="text"
                      value={dateOfJoining}
                      onChange={(e) => setDateOfJoining(e.target.value)}
                      placeholder="15/06/2023"
                      className="w-full px-3 py-2 text-xs rounded-lg border border-gray-250 dark:border-slate-700 bg-transparent text-gray-900 dark:text-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xxs font-extrabold text-gray-700 dark:text-gray-300 uppercase tracking-wider">Bank Acc/Name</label>
                    <input
                      type="text"
                      value={bankAccName}
                      onChange={(e) => setBankAccName(e.target.value)}
                      placeholder="98765432101/HDFC"
                      className="w-full px-3 py-2 text-xs rounded-lg border border-gray-250 dark:border-slate-700 bg-transparent text-gray-900 dark:text-white"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xxs font-extrabold text-gray-700 dark:text-gray-300 uppercase tracking-wider">Location</label>
                    <input
                      type="text"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      placeholder="Mumbai"
                      className="w-full px-3 py-2 text-xs rounded-lg border border-gray-250 dark:border-slate-700 bg-transparent text-gray-900 dark:text-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xxs font-extrabold text-gray-700 dark:text-gray-300 uppercase tracking-wider">PF Account No.</label>
                    <input
                      type="text"
                      value={pfAccountNumber}
                      onChange={(e) => setPfAccountNumber(e.target.value)}
                      placeholder="NA"
                      className="w-full px-3 py-2 text-xs rounded-lg border border-gray-250 dark:border-slate-700 bg-transparent text-gray-900 dark:text-white"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xxs font-extrabold text-gray-700 dark:text-gray-300 uppercase tracking-wider">UAN</label>
                    <input
                      type="text"
                      value={uan}
                      onChange={(e) => setUan(e.target.value)}
                      placeholder="NA"
                      className="w-full px-3 py-2 text-xs rounded-lg border border-gray-250 dark:border-slate-700 bg-transparent text-gray-900 dark:text-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-xxs font-extrabold text-gray-700 dark:text-gray-300 uppercase tracking-wider">Days in Mo.</label>
                    <input
                      type="number"
                      value={monthlyRange ? firstMonth?.daysInMonth ?? '' : daysInMonth || ''}
                      onChange={(e) => setDaysInMonth(Number(e.target.value))}
                      placeholder={monthlyRange ? 'Auto' : '30'}
                      disabled={monthlyRange}
                      className="w-full px-2 py-2 text-xs rounded-lg border border-gray-250 dark:border-slate-700 bg-transparent text-gray-900 dark:text-white disabled:opacity-60"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xxs font-extrabold text-gray-700 dark:text-gray-300 uppercase tracking-wider">Eff. Days</label>
                    <input
                      type="number"
                      value={monthlyRange ? firstMonth ? Math.max(0, firstMonth.daysInMonth - lop) : '' : effectiveWorkDays || ''}
                      onChange={(e) => setEffectiveWorkDays(Number(e.target.value))}
                      placeholder={monthlyRange ? 'Auto' : '30'}
                      disabled={monthlyRange}
                      className="w-full px-2 py-2 text-xs rounded-lg border border-gray-250 dark:border-slate-700 bg-transparent text-gray-900 dark:text-white disabled:opacity-60"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xxs font-extrabold text-gray-700 dark:text-gray-300 uppercase tracking-wider">LOP</label>
                    <input
                      type="number"
                      value={lop !== undefined ? lop : ''}
                      onChange={(e) => setLop(Number(e.target.value))}
                      placeholder="0"
                      className="w-full px-2 py-2 text-xs rounded-lg border border-gray-250 dark:border-slate-700 bg-transparent text-gray-900 dark:text-white"
                    />
                  </div>
                </div>
              </div>

            </div>
          </div>
        </div>

        {/* COLUMN 2: SALARY BREAKDOWN & CALCULATION */}
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 shadow-sm space-y-5 text-left h-full">
            
            <div className="flex items-center justify-between border-b border-gray-150 dark:border-slate-800 pb-3 mb-2">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">
                Salary Breakdown & Breakup
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4">

              {/* DYNAMIC SALARY EARNINGS BLOCK */}
              <div className="border border-teal-500/15 bg-teal-500/5 rounded-2xl p-4 sm:p-5 mt-3 space-y-4">
                <span className="text-xxs font-black text-teal-600 dark:text-teal-400 uppercase tracking-wider flex items-center gap-1">
                  <Plus className="h-3.5 w-3.5" />
                  <span>Earnings (A)</span>
                </span>
                
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xxs font-extrabold text-slate-500 uppercase">Basic Salary</label>
                    <input
                      type="number"
                      value={basicSalary || ''}
                      onChange={(e) => setBasicSalary(Math.max(0, Number(e.target.value)))}
                      placeholder="25000"
                      className="w-full px-3 py-2 text-xs rounded-lg border border-gray-200 dark:border-slate-700 bg-transparent text-gray-900 dark:text-white font-mono"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xxs font-extrabold text-slate-500 uppercase">HRA</label>
                    <input
                      type="number"
                      value={hra || ''}
                      onChange={(e) => setHra(Math.max(0, Number(e.target.value)))}
                      placeholder="0"
                      className="w-full px-3 py-2 text-xs rounded-lg border border-gray-200 dark:border-slate-700 bg-transparent text-gray-900 dark:text-white font-mono"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xxs font-extrabold text-slate-500 uppercase">Allowances</label>
                    <input
                      type="number"
                      value={allowances || ''}
                      onChange={(e) => setAllowances(Math.max(0, Number(e.target.value)))}
                      placeholder="0"
                      className="w-full px-3 py-2 text-xs rounded-lg border border-gray-200 dark:border-slate-700 bg-transparent text-gray-900 dark:text-white font-mono"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xxs font-extrabold text-slate-500 uppercase">Bonus / Incentives</label>
                    <input
                      type="number"
                      value={bonus || ''}
                      onChange={(e) => setBonus(Math.max(0, Number(e.target.value)))}
                      placeholder="0"
                      className="w-full px-3 py-2 text-xs rounded-lg border border-gray-200 dark:border-slate-700 bg-transparent text-gray-900 dark:text-white font-mono"
                    />
                  </div>
                </div>
              </div>

              {/* DYNAMIC SALARY DEDUCTIONS BLOCK */}
              <div className="border border-rose-500/15 bg-rose-500/5 rounded-2xl p-4 sm:p-5 space-y-4">
                <span className="text-xxs font-black text-rose-600 dark:text-rose-400 uppercase tracking-wider flex items-center gap-1">
                  <Minus className="h-3.5 w-3.5" />
                  <span>Deductions (B)</span>
                </span>
                
                <div className="grid grid-cols-3 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-xxs font-extrabold text-slate-500 uppercase">Provident Fund</label>
                    <input
                      type="number"
                      value={pf || ''}
                      onChange={(e) => setPf(Math.max(0, Number(e.target.value)))}
                      placeholder="0"
                      className="w-full px-2 py-2 text-xs rounded-lg border border-gray-200 dark:border-slate-700 bg-transparent text-gray-900 dark:text-white font-mono"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xxs font-extrabold text-slate-500 uppercase">Professional Tax (fixed)</label>
                    <input
                      type="number"
                      value={professionalTax}
                      readOnly
                      className="w-full px-2 py-2 text-xs rounded-lg border border-gray-200 dark:border-slate-700 bg-transparent text-gray-900 dark:text-white font-mono"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xxs font-extrabold text-slate-500 uppercase">Other Deducts</label>
                    <input
                      type="number"
                      value={deductions || ''}
                      onChange={(e) => setDeductions(Math.max(0, Number(e.target.value)))}
                      placeholder="0"
                      className="w-full px-2 py-2 text-xs rounded-lg border border-gray-200 dark:border-slate-700 bg-transparent text-gray-900 dark:text-white font-mono"
                    />
                  </div>
                </div>
              </div>

              {/* Live Calculator Feedback Board */}
              <div className="bg-slate-50 dark:bg-slate-950 p-4 rounded-xl text-xs space-y-2.5 border border-gray-150 dark:border-slate-800">
                <div className="flex justify-between font-bold text-slate-600">
                  <span>Gross Salary (A):</span>
                  <span className="text-slate-950 font-extrabold">₹ {grossSalary.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between font-bold text-slate-600">
                  <span>Total Deductions (B):</span>
                  <span className="text-rose-600 font-extrabold">₹ {totalDeductions.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between font-extrabold text-gray-900 dark:text-white pt-2 border-t border-dashed border-gray-200 dark:border-slate-850 text-sm">
                  <span>NET SALARY PAYABLE:</span>
                  <span className="text-teal-600 dark:text-teal-400 font-black">₹ {netSalary.toLocaleString('en-IN')}</span>
                </div>
              </div>

            </div>
          </div>
        </div>

      </div>

      {/* REAL-TIME PREVIEW WORKSPACE BELOW THE FORMS */}
      <div className={`w-full overflow-x-auto p-4 sm:p-6 bg-slate-50 dark:bg-slate-900/30 rounded-2xl border border-gray-150 dark:border-slate-850/80 ${activeTab === 'preview' ? 'flex' : 'hidden lg:flex'} justify-center mt-6`}>
        <div className="min-w-[800px] lg:min-w-0 w-full flex justify-center">
          <PayslipPreview 
            payslip={previewPayslip}
            settings={settings}
            showActions={false}
          />
        </div>
      </div>

      </div>
      }
      {/* Select Employee Modal */}
      {showEmployeeModal && createPortal(
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-[9999] animate-fade-in" style={{ margin: 0 }}>
          <div role="dialog" aria-modal="true" aria-labelledby="people-profile-title" className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl w-full max-w-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90dvh]" onClick={(e) => e.stopPropagation()}>
            {/* Modal Header */}
            <div className="p-6 border-b border-gray-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-950/20">
              <div className="flex items-center space-x-2.5">
                <div className="h-9 w-9 rounded-lg bg-teal-500/10 text-teal-600 flex items-center justify-center">
                  <Users className="h-5 w-5" />
                </div>
                <div>
                  <h3 id="people-profile-title" className="text-lg font-bold text-gray-900 dark:text-white leading-tight">
                    {editingProfile ? `${editingProfile.employeeId ? 'Edit' : 'New'} ${editingProfile.personnelType === 'intern' ? 'intern' : 'employee'} profile` : 'People profiles'}
                  </h3>
                  <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                    {editingProfile ? 'Start with the basics. Add optional details when needed.' : 'Select a person or create a new profile.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close People profiles"
                disabled={savingProfile}
                onClick={() => {
                  setEditingProfile(null);
                  setShowEmployeeModal(false);
                }}
                className="min-h-11 min-w-11 flex items-center justify-center hover:bg-gray-100 dark:hover:bg-slate-800 rounded-lg text-slate-500 hover:text-gray-600 dark:hover:text-gray-200 cursor-pointer transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Modal Body / Switch between Grid and Editor Form */}
            {editingProfile ? (
              <div className="min-h-0 p-4 sm:p-6 space-y-5 overflow-y-auto flex-1 text-left bg-slate-50/60 dark:bg-slate-950/30">
                {!editingProfile.employeeId && <fieldset className="min-w-0 space-y-4 rounded-xl border border-slate-200 p-4 dark:border-slate-700">
                  <legend className="px-1 text-base font-bold">Start your profile</legend>
                  <div className="flex flex-wrap gap-4">
                    <label className="flex min-h-11 items-center gap-2 text-sm"><input type="radio" name="profile-source" checked={profileSource === 'manual'} disabled={savingProfile} onChange={() => { setProfileSource('manual'); setEditingProfile(emptyEmployeeProfile()); }}/>Create manually</label>
                    <label className="flex min-h-11 items-center gap-2 text-sm"><input type="radio" name="profile-source" checked={profileSource === 'offer'} disabled={savingProfile} onChange={() => { setProfileSource('offer'); setEditingProfile(emptyEmployeeProfile()); }}/>From offer letter</label>
                  </div>
                  {profileSource === 'offer' && <div className="space-y-2">
                    <label htmlFor="profile-offer" className="block text-sm font-semibold">Select accepted offer</label>
                    <select id="profile-offer" value={editingProfile.sourceOfferId || ''} disabled={savingProfile} onChange={event => {
                      const offer = availableOffers.find(offer => offer.id === event.target.value);
                      setEditingProfile(offer ? employeeProfileFromOffer(offer) : emptyEmployeeProfile());
                    }} className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900">
                      <option value="">Choose a job or internship offer</option>
                      {availableOffers.map(offer => <option key={offer.id} value={offer.id}>{offer.candidateName} — {offer.letterType} — {offer.referenceNo || offer.issueDate} — {offer.designation}</option>)}
                    </select>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Select an offer after acceptance. Review and edit the details below, then save to assign the employee ID. Offers already linked to a profile are excluded.</p>
                    {!availableOffers.length && <p role="status" className="text-sm text-amber-700 dark:text-amber-400">No unlinked offers available. Create a job or internship offer first, or use Create manually.</p>}
                  </div>}
                </fieldset>}
                {editingProfile.employeeId && editingProfile.sourceOfferId && <p className="text-sm text-slate-500">Created from offer: {offers.find(offer => offer.id === editingProfile.sourceOfferId)?.referenceNo || editingProfile.sourceOfferId}</p>}
                <PersonProfileFields profile={editingProfile} onChange={setEditingProfile} onPayChange={updateProfilePay} disabled={savingProfile}/>
              </div>
            ) : (
              <div className="p-6 space-y-6 overflow-y-auto flex-1 text-left">
                {/* Search Bar and Custom Control Buttons */}
                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="relative flex-1">
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Search by name, role, department or location..."
                      value={employeeSearch}
                      onChange={(e) => setEmployeeSearch(e.target.value)}
                      className="w-full pl-10 pr-4 py-2.5 text-xs rounded-xl border border-gray-250 dark:border-slate-700 bg-transparent text-gray-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-teal-500/20"
                    />
                  </div>
                  
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setProfileSource('manual');
                        setEditingProfile(emptyEmployeeProfile());
                      }}
                      className="px-3 py-2.5 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xxs font-extrabold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer transition-all shrink-0 shadow-sm"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>New Profile</span>
                    </button>
                  </div>
                </div>

                {/* Profile Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {employees.filter(emp => {
                    const query = employeeSearch.toLowerCase();
                    return emp.employeeName.toLowerCase().includes(query) ||
                           emp.designation.toLowerCase().includes(query) ||
                           emp.department.toLowerCase().includes(query) ||
                           emp.location.toLowerCase().includes(query) ||
                           emp.employeeId.toLowerCase().includes(query);
                  }).map((emp, idx) => (
                    <div
                      key={idx}
                      className="group border border-gray-200 dark:border-slate-800 hover:border-teal-500/80 dark:hover:border-teal-500/80 rounded-xl p-4 bg-white dark:bg-slate-900 hover:shadow-md transition-all text-left flex flex-col justify-between"
                    >
                      {/* Clickable Select Area */}
                      <div
                        onClick={() => {
                          if (profilesOnly) { setEditingProfile(emp); return; }
                          setEmployeeName(emp.employeeName);
                          setEmployeeId(emp.employeeId);
                          setDesignation(emp.designation);
                          setDepartment(emp.department);
                          setPan(emp.pan);
                          setDateOfJoining(emp.dateOfJoining);
                          setBankAccName(emp.bankAccName);
                          setLocation(emp.location);
                          setPfAccountNumber(emp.pfAccountNumber);
                          setUan(emp.uan);
                          setDaysInMonth(emp.daysInMonth);
                          setEffectiveWorkDays(emp.effectiveWorkDays);
                          setLop(emp.lop);
                          setBasicSalary(emp.basicSalary);
                          setHra(emp.hra);
                          setAllowances(emp.allowances);
                          setPf(emp.pf);
                          setShowEmployeeModal(false);
                        }}
                        className="space-y-2.5 w-full cursor-pointer flex-1"
                      >
                        <div className="flex justify-between items-start">
                          <div>
                            <h4 className="text-sm font-black text-slate-900 dark:text-white group-hover:text-teal-600 dark:group-hover:text-teal-400 transition-colors">
                              {emp.employeeName}
                            </h4>
                            <div className="flex items-center text-[10px] font-bold text-slate-500 uppercase tracking-wider mt-0.5">
                              <Briefcase className="h-3 w-3 mr-1 text-slate-400" />
                              {emp.designation} • {emp.department}
                            </div>
                          </div>
                          <span className="text-[10px] font-mono font-black text-slate-400 bg-slate-50 dark:bg-slate-950 px-2 py-0.5 rounded border border-slate-100 dark:border-slate-800/50">
                            {emp.employeeId}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[10px] text-slate-500 dark:text-slate-400 border-t border-slate-50 dark:border-slate-800/30 pt-2">
                          <div>
                            <span className="font-bold text-slate-400">PAN:</span> {emp.pan}
                          </div>
                          <div>
                            <span className="font-bold text-slate-400">Location:</span> {emp.location}
                          </div>
                          <div>
                            <span className="font-bold text-slate-400">Salary:</span> ₹{(emp.basicSalary + emp.hra + emp.allowances).toLocaleString('en-IN')}/mo
                          </div>
                          <div>
                            <span className="font-bold text-slate-400">Joined:</span> {emp.dateOfJoining}
                          </div>
                        </div>
                      </div>

                      {/* Action buttons (Edit & Delete) */}
                      <div className="flex items-center justify-end gap-2 mt-3 pt-2 border-t border-slate-50 dark:border-slate-800/40 min-h-[32px]">
                        {confirmDeleteId === emp.employeeId ? (
                          <div className="flex items-center gap-1.5 bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/40 p-1 px-2 rounded-lg animate-fade-in">
                            <span className="text-[9px] font-black uppercase text-rose-700 dark:text-rose-400">Are you sure?</span>
                            <button
                              type="button"
                              onClick={async (e) => {
                                e.stopPropagation();
                                const updated = employees.filter(item => item.employeeId !== emp.employeeId);
                                if (!await onSaveEmployees(updated)) return;
                                setConfirmDeleteId(null);
                              }}
                              className="px-1.5 py-0.5 bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-[9px] uppercase rounded-md cursor-pointer transition-colors"
                            >
                              Yes
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setConfirmDeleteId(null);
                              }}
                              className="px-1.5 py-0.5 bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-extrabold text-[9px] uppercase rounded-md cursor-pointer transition-colors"
                            >
                              No
                            </button>
                          </div>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditingProfile(emp);
                              }}
                              className="p-1 px-2.5 bg-slate-50 hover:bg-teal-50 dark:bg-slate-950 dark:hover:bg-teal-950/30 border border-slate-150 dark:border-slate-800 text-slate-500 hover:text-teal-600 dark:text-slate-400 dark:hover:text-teal-400 rounded-lg text-[10px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
                            >
                              <Edit className="h-3 w-3" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setConfirmDeleteId(emp.employeeId);
                              }}
                              className="p-1 px-2.5 bg-slate-50 hover:bg-rose-50 dark:bg-slate-950 dark:hover:bg-rose-950/30 border border-slate-150 dark:border-slate-800 text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 rounded-lg text-[10px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
                            >
                              <Trash2 className="h-3 w-3" />
                              <span>Delete</span>
                            </button>
                          </>
                        )}
                      </div>

                    </div>
                  ))}
                  
                  {employees.filter(emp => {
                    const query = employeeSearch.toLowerCase();
                    return emp.employeeName.toLowerCase().includes(query) ||
                           emp.designation.toLowerCase().includes(query) ||
                           emp.department.toLowerCase().includes(query) ||
                           emp.location.toLowerCase().includes(query) ||
                           emp.employeeId.toLowerCase().includes(query);
                  }).length === 0 && (
                    <div className="col-span-1 md:col-span-2 py-8 text-center text-xs text-slate-400 font-bold uppercase tracking-wider">
                      No matching employee profiles found.
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Modal Footer */}
            <div className="shrink-0 p-4 border-t border-gray-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/20 text-right flex items-center justify-end gap-2.5">
              {editingProfile ? (
                <>
                  <button
                    type="button"
                    disabled={savingProfile}
                    onClick={() => {
                      setEditingProfile(null);
                      if (profilesOnly) setShowEmployeeModal(false);
                    }}
                    className="min-h-11 px-4 py-2 border border-slate-300 dark:border-slate-700 hover:bg-gray-50 dark:hover:bg-slate-800 rounded-xl text-sm font-semibold text-slate-600 dark:text-slate-300 transition-colors cursor-pointer disabled:opacity-60"
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      if (profileSaveRef.current) return;
                      if (!editingProfile.employeeId && profileSource === 'offer' && !availableOffers.some(offer => offer.id === editingProfile.sourceOfferId)) {
                        showWarning('Select an available accepted offer first.'); return;
                      }
                      if (!editingProfile.employeeName.trim()) {
                        showWarning("Employee Name is required!");
                        return;
                      }

                      // Check if we are updating an existing employee (by searching matching array ID or matching employeeId)
                      const exists = employees.some(emp => emp.employeeId.toLowerCase().trim() === editingProfile.employeeId.toLowerCase().trim());
                      
                      let updatedList: EmployeeProfile[];
                      if (exists) {
                        updatedList = employees.map(emp => 
                          emp.employeeId.toLowerCase().trim() === editingProfile.employeeId.toLowerCase().trim() ? editingProfile : emp
                        );
                      } else {
                        updatedList = [editingProfile, ...employees];
                      }

                      profileSaveRef.current = true; setSavingProfile(true);
                      try {
                        if (!await onSaveEmployees(updatedList)) return;
                        setEditingProfile(null);
                        if (profilesOnly) setShowEmployeeModal(false);
                      } finally { profileSaveRef.current = false; setSavingProfile(false); }
                    }}
                    disabled={savingProfile}
                    className="min-h-11 px-5 py-2 bg-teal-700 hover:bg-teal-800 text-white rounded-xl text-sm font-semibold flex items-center gap-2 cursor-pointer transition-colors disabled:opacity-60"
                  >
                    <Check className="h-4 w-4" />
                    <span>{savingProfile ? 'Saving…' : 'Save Profile'}</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setEditingProfile(null);
                    setShowEmployeeModal(false);
                  }}
                  className="px-4 py-2 border border-gray-250 dark:border-slate-700 hover:bg-gray-50 dark:hover:bg-slate-800 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
                >
                  Close
                </button>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}

    </div>
  );
}
