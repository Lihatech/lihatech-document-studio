import { showWarning } from '../lib/dialogs';
import { getOfferSalaryBreakdown } from '../utils/compensation';
import { INTENT_DEFAULTS, intentDate } from '../utils/letterOfIntent';
import EmployeeProfileSelect from '../components/EmployeeProfileSelect';
import type { EmployeeProfile } from '../lib/documentStudio';
import React, { useState, useEffect, useRef } from 'react';
import { 
  Save, 
  Mail, 
  Sparkles, 
  FileText,
  Building,
  Calendar,
  DollarSign,
  User,
  Briefcase
} from 'lucide-react';
import { Letter, CompanySettings } from '../types';
import LetterPreview from '../components/letter/LetterPreview';
import type { DocumentRequest } from '../lib/documentRequests';

interface LetterBuilderProps {
  initialLetterType?: Letter['letterType'];
  employees?: EmployeeProfile[];
  onBack: () => void;
  settings: CompanySettings;
  onSaveLetter: (letter: Letter) => Promise<boolean>;
  editingLetter?: Letter | null;
  requestDraft?: DocumentRequest | null;
  reviewMode?: boolean;
  navigate: (path: string) => void;
}

export default function LetterBuilder({
  initialLetterType,
  employees = [],
  onBack,
  settings,
  onSaveLetter,
  editingLetter = null,
  requestDraft = null,
  reviewMode = false,
  navigate
}: LetterBuilderProps) {
  
  // Selection or Editing State
  const [letterType, setLetterType] = useState<Letter['letterType'] | null>(
    editingLetter ? editingLetter.letterType : requestDraft?.offer_type || initialLetterType || null
  );

  const [showDetails,setShowDetails]=useState(false);
  const [submitting,setSubmitting]=useState(false);
  const submitRef=useRef(false);
  // Form Fields State
  const [referenceNo, setReferenceNo] = useState('');
  const [employeeId, setEmployeeId] = useState(editingLetter?.employeeId || '');
  const [personnelType, setPersonnelType] = useState<'employee' | 'intern'>(editingLetter?.personnelType || 'employee');
  const [candidateName, setCandidateName] = useState('');
  const [studentId,setStudentId]=useState('');
  const [designation, setDesignation] = useState('');
  const [department, setDepartment] = useState('');
  const [startDate, setStartDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [endDate, setEndDate] = useState('');
  const [companyName, setCompanyName] = useState(settings.name || 'TechLiha Solutions Private Limited');
  const [issueDate, setIssueDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [authorizedSignatory, setAuthorizedSignatory] = useState(settings.directorName);
  const [includeStamp, setIncludeStamp] = useState(editingLetter?.includeStamp ?? true);
  const [includeSignature, setIncludeSignature] = useState(editingLetter?.includeSignature ?? true);
  
  // Custom conditional fields
  const [stipend, setStipend] = useState(''); // Stipend or Salary
  const [noStipend, setNoStipend] = useState(false); // No stipend flag for internship offer letters
  const [mode, setMode] = useState('Hybrid'); // Internship mode
  const [reportingInstructions, setReportingInstructions] = useState(''); // Internship reporting info
  const [employmentType, setEmploymentType] = useState('Full-time'); // Job employment type
  const [location, setLocation] = useState(''); // Job office location
  const [conductStatement, setConductStatement] = useState(''); // Experience certificate review statement
  const [intentTerms, setIntentTerms] = useState('');
  const [intentGreetingName, setIntentGreetingName] = useState('');
  const [intentAcceptanceDate, setIntentAcceptanceDate] = useState(issueDate);
  const [intentAcceptanceTime, setIntentAcceptanceTime] = useState(INTENT_DEFAULTS.acceptanceTime);
  const [intentSignatoryDesignation, setIntentSignatoryDesignation] = useState(INTENT_DEFAULTS.signatoryDesignation);
  const [collegeName, setCollegeName] = useState(''); // College name for interns
  const [duration, setDuration] = useState(''); // Duration for interns (e.g. "6 months")
  const [addressTo, setAddressTo] = useState<'college' | 'candidate'>('college'); // Add addressTo state

  // Job Offer Candidate Particulars fields
  const [dob, setDob] = useState('');
  const [parentName, setParentName] = useState('');
  const [aadhaar, setAadhaar] = useState('');
  const [uanEsic, setUanEsic] = useState('');
  const [skillCategory, setSkillCategory] = useState('');
  const [reportingTo, setReportingTo] = useState('');
  const [probation, setProbation] = useState('');
  const [workingDays, setWorkingDays] = useState('');
  const [workingHours, setWorkingHours] = useState('');
  const [noticePeriod, setNoticePeriod] = useState('');

  // Custom Salary Breakdown fields
  const [customSalaryEnabled, setCustomSalaryEnabled] = useState(true);
  const [customBasicMonthly, setCustomBasicMonthly] = useState<string | null>(null);
  const [customHraMonthly, setCustomHraMonthly] = useState<string | null>(null);
  const [customSpecialMonthly, setCustomSpecialMonthly] = useState<string | null>(null);
  const [customOtherMonthly, setCustomOtherMonthly] = useState('0');
  const [customEmployerPFMonthly, setCustomEmployerPFMonthly] = useState('0');
  const [customEmployerESICMonthly, setCustomEmployerESICMonthly] = useState('0');
  const [customOtherBenefitsMonthly, setCustomOtherBenefitsMonthly] = useState('0');

  const salaryInput = {
    stipend, customSalaryEnabled: true,
    salaryAutoBasic: customBasicMonthly === null, salaryAutoHra: customHraMonthly === null, salaryAutoSpecial: customSpecialMonthly === null,
    customBasicMonthly: customBasicMonthly === null ? undefined : Number(customBasicMonthly),
    customHraMonthly: customHraMonthly === null ? undefined : Number(customHraMonthly),
    customSpecialMonthly: customSpecialMonthly === null ? undefined : Number(customSpecialMonthly),
    customOtherMonthly: Number(customOtherMonthly), customEmployerPFMonthly: Number(customEmployerPFMonthly),
    customEmployerESICMonthly: Number(customEmployerESICMonthly), customOtherBenefitsMonthly: Number(customOtherBenefitsMonthly),
  };
  const salary = getOfferSalaryBreakdown(salaryInput);
  const salaryDraftIncomplete = [customBasicMonthly, customHraMonthly, customSpecialMonthly].some(value => value === '');
  const calculatedBasicMonthly = salary.basicPay;

  // Active Tab for form vs preview (for small screens)
  const [activeTab, setActiveTab] = useState<'form' | 'preview'>(reviewMode?'preview':'form');

  // Prefill default templates based on selection
  const initializeDefaults = (type: Letter['letterType']) => {
    setLetterType(type);
    setEmployeeId(''); setPersonnelType(type === 'Internship Offer' || type === 'Letter of Intent' ? 'intern' : 'employee');
    
    const defaults = settings.letterDefaults?.[type] || {};
    setIncludeStamp(defaults.includeStamp ?? true);
    setIncludeSignature(defaults.includeSignature ?? true);
    setIntentTerms(defaults.intentTerms || '');
    setIntentGreetingName(''); setIntentAcceptanceDate(defaults.intentAcceptanceDate || issueDate);
    setIntentAcceptanceTime(defaults.intentAcceptanceTime || INTENT_DEFAULTS.acceptanceTime);
    setIntentSignatoryDesignation(defaults.intentSignatoryDesignation || INTENT_DEFAULTS.signatoryDesignation);
    setDesignation(defaults.designation || (type === 'Letter of Intent' ? INTENT_DEFAULTS.designation : '')); setDepartment(defaults.department || '');
    setStipend(defaults.stipend || ''); setLocation(defaults.location || (type === 'Letter of Intent' ? INTENT_DEFAULTS.location : ''));
    setCollegeName(''); setDuration(defaults.duration || (type === 'Letter of Intent' ? INTENT_DEFAULTS.duration : ''));
    setDob(''); setParentName(''); setAadhaar(''); setUanEsic('');
    setSkillCategory(defaults.skillCategory || '');
    setReportingTo(defaults.reportingTo || ''); setProbation(defaults.probation || '');
    setWorkingDays(defaults.workingDays || ''); setWorkingHours(defaults.workingHours || '');
    setNoticePeriod(defaults.noticePeriod || '');
    setEmploymentType(defaults.employmentType || 'Full-time'); setMode(defaults.mode || 'Hybrid');
    setAuthorizedSignatory(defaults.authorizedSignatory || (type === 'Letter of Intent' ? INTENT_DEFAULTS.signatoryName : settings.directorName));
    setReportingInstructions(defaults.reportingInstructions || ''); setConductStatement(defaults.conductStatement || '');
    setStartDate(''); setEndDate(''); setNoStipend(Boolean(defaults.noStipend));
    setCustomSalaryEnabled(true); setCustomBasicMonthly(null);
    setCustomHraMonthly(null); setCustomSpecialMonthly(null); setCustomOtherMonthly('0');
    setCustomEmployerPFMonthly('0'); setCustomEmployerESICMonthly('0'); setCustomOtherBenefitsMonthly('0');

  };

  // Load editing letter
  useEffect(() => {
    setStudentId(requestDraft?.student_code || editingLetter?.studentId || '');
    if (editingLetter) {
      setLetterType(editingLetter.letterType);
      setEmployeeId(editingLetter.employeeId || '');
      setPersonnelType(editingLetter.personnelType || (editingLetter.letterType === 'Internship Offer' ? 'intern' : 'employee'));
      setReferenceNo(editingLetter.referenceNo || '');
      setCandidateName(editingLetter.candidateName);
      setDesignation(editingLetter.designation);
      setDepartment(editingLetter.department);
      setStartDate(editingLetter.startDate || '');
      setEndDate(editingLetter.endDate || '');
      setCompanyName(editingLetter.companyName || settings.name);
      setIssueDate(editingLetter.issueDate || '');
      setAuthorizedSignatory(editingLetter.authorizedSignatory || settings.directorName);
      setIncludeStamp(editingLetter.includeStamp ?? true);
      setIncludeSignature(editingLetter.includeSignature ?? true);
      setStipend(editingLetter.stipend || '');
      setNoStipend(editingLetter.noStipend || false);
      setMode(editingLetter.mode || 'Hybrid');
      setReportingInstructions(editingLetter.reportingInstructions || '');
      setEmploymentType(editingLetter.employmentType || 'Full-time');
      setLocation(editingLetter.location || '');
      setConductStatement(editingLetter.conductStatement || '');
      setIntentTerms(editingLetter.intentTerms || '');
      setIntentGreetingName(editingLetter.intentGreetingName || '');
      setIntentAcceptanceDate(editingLetter.intentAcceptanceDate || editingLetter.issueDate);
      setIntentAcceptanceTime(editingLetter.intentAcceptanceTime || INTENT_DEFAULTS.acceptanceTime);
      setIntentSignatoryDesignation(editingLetter.intentSignatoryDesignation || INTENT_DEFAULTS.signatoryDesignation);
      setCollegeName(editingLetter.collegeName || '');
      setDuration(editingLetter.duration || '');
      setAddressTo(editingLetter.addressTo || 'college');
      setDob(editingLetter.dob || '');
      setParentName(editingLetter.parentName || '');
      setAadhaar(editingLetter.aadhaar || '');
      setUanEsic(editingLetter.uanEsic || '');
      setSkillCategory(editingLetter.skillCategory || '');
      setReportingTo(editingLetter.reportingTo || '');
      setProbation(editingLetter.probation || '');
      setWorkingDays(editingLetter.workingDays || '');
      setWorkingHours(editingLetter.workingHours || '');
      setNoticePeriod(editingLetter.noticePeriod || '');
      setCustomSalaryEnabled(editingLetter.customSalaryEnabled !== undefined ? editingLetter.customSalaryEnabled : true);
      setCustomBasicMonthly(editingLetter.salaryAutoBasic || !editingLetter.customSalaryEnabled ? null : editingLetter.customBasicMonthly !== undefined ? String(editingLetter.customBasicMonthly) : null);
      setCustomHraMonthly(editingLetter.salaryAutoHra || !editingLetter.customSalaryEnabled ? null : String(editingLetter.customHraMonthly ?? 0));
      setCustomSpecialMonthly(editingLetter.salaryAutoSpecial || !editingLetter.customSalaryEnabled ? null : String(editingLetter.customSpecialMonthly ?? 0));
      setCustomOtherMonthly(editingLetter.customOtherMonthly !== undefined ? String(editingLetter.customOtherMonthly) : '0');
      setCustomEmployerPFMonthly(editingLetter.customEmployerPFMonthly !== undefined ? String(editingLetter.customEmployerPFMonthly) : '0');
      setCustomEmployerESICMonthly(editingLetter.customEmployerESICMonthly !== undefined ? String(editingLetter.customEmployerESICMonthly) : '0');
      setCustomOtherBenefitsMonthly(editingLetter.customOtherBenefitsMonthly !== undefined ? String(editingLetter.customOtherBenefitsMonthly) : '0');
    } else if (requestDraft?.kind === 'offer_letter' && requestDraft.offer_type) {
      initializeDefaults(requestDraft.offer_type);
      setCandidateName(requestDraft.candidate_name);
      setDesignation(requestDraft.designation);
      setDepartment(requestDraft.department || requestDraft.student_department || '');
      setStartDate(requestDraft.requested_start_date || requestDraft.start_date || '');
      setEndDate(requestDraft.requested_end_date || requestDraft.end_date || '');
      setCollegeName(requestDraft.college_name || '');
      setAddressTo(requestDraft.college_name ? 'college' : 'candidate');
      setDuration(requestDraft.start_date && requestDraft.end_date ? `${Math.round((Date.parse(requestDraft.end_date)-Date.parse(requestDraft.start_date))/86400000)+1} days` : '');
    } else if (initialLetterType) initializeDefaults(initialLetterType);
  }, [editingLetter, settings, requestDraft, initialLetterType]);

  const selectEmployee = (profile: EmployeeProfile | null) => {
    setEmployeeId(profile?.employeeId || '');
    if (!profile) {
      if (letterType) initializeDefaults(letterType);
      setCandidateName(''); setStudentId(''); return;
    }
    setPersonnelType(profile.personnelType || 'employee');
    setCandidateName(profile.employeeName); setDesignation(profile.designation); setDepartment(profile.department);
    setStudentId(profile.studentId || ''); setStartDate(profile.dateOfJoining || ''); setEndDate(profile.endDate || '');
    setLocation(profile.location || ''); setCollegeName(profile.address || ''); setDuration(profile.duration || '');
    setMode(profile.mode || 'Hybrid'); setEmploymentType(profile.employmentType || 'Full-time');
    setSkillCategory(profile.skillCategory || ''); setReportingInstructions(profile.reportingInstructions || '');
    setAddressTo(profile.addressTo || 'candidate');
    setDob(profile.dob || ''); setParentName(profile.parentName || ''); setAadhaar(profile.aadhaar || ''); setUanEsic(profile.uan || '');
    setReportingTo(profile.reportingTo || ''); setProbation(profile.probation || ''); setWorkingDays(profile.workingDays || '');
    setWorkingHours(profile.workingHours || ''); setNoticePeriod(profile.noticePeriod || '');
    setNoStipend(profile.noStipend ?? (profile.personnelType === 'intern' && !profile.basicSalary));
    setStipend(letterType === 'Job Offer' ? String(profile.annualCTC || (profile.basicSalary + profile.hra + profile.allowances + (profile.employerPF || 0) + (profile.employerESIC || 0) + (profile.otherBenefits || 0)) * 12) : profile.stipend || String(profile.basicSalary || ''));
    setCustomBasicMonthly(profile.salaryAutoBasic ? null : String(profile.basicSalary));
    setCustomHraMonthly(profile.salaryAutoHra ? null : String(profile.hra));
    setCustomSpecialMonthly(profile.salaryAutoSpecial ? null : String(profile.specialAllowance ?? profile.allowances));
    setCustomOtherMonthly(String(profile.otherAllowance || 0));
    setCustomEmployerPFMonthly(String(profile.employerPF || 0)); setCustomEmployerESICMonthly(String(profile.employerESIC || 0));
    setCustomOtherBenefitsMonthly(String(profile.otherBenefits || 0));
  };

  const handleSave = async () => {
    if(submitRef.current)return;
    if(studentId.trim()&&!/^LT-STU-[0-9]+$/.test(studentId.trim())){showWarning('Enter the student ID shown in Batches & students, or leave it empty for a document without a registered student.');return;}
    if (!candidateName.trim()) {
      showWarning('Candidate/Employee Name is required!');
      return;
    }
    if (!designation.trim()) {
      showWarning('Designation/Role is required!');
      return;
    }
    if (letterType !== 'Letter of Intent' && !department.trim()) {
      showWarning('Department/Domain is required!');
      return;
    }
    if (!letterType) return;
    if (letterType === 'Job Offer' && (!salary.valid || salaryDraftIncomplete || salary.annualCTC <= 0)) {
      showWarning('Salary components must be non-negative and add up to the monthly CTC. Use automatic Special Allowance to balance the package.'); return;
    }
    if ((!startDate && letterType !== 'Letter of Intent') || !issueDate) { showWarning('Start date and issue date are required.'); return; }
    if (letterType === 'Letter of Intent' && (!intentDate(intentAcceptanceDate) || intentAcceptanceDate < issueDate || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(intentAcceptanceTime))) {
      showWarning('Choose a valid acceptance date on or after the issue date and a valid acceptance time.'); return;
    }
    if ((letterType === 'Job Offer' || (letterType === 'Internship Offer' && !noStipend)) && !stipend.trim()) {
      if(reviewMode){setShowDetails(true);setActiveTab('form');}
      showWarning('Enter the agreed compensation, or select no stipend for an unpaid internship.'); return;
    }

    const savedLetter: Letter = {
      includeStamp,
      includeSignature,
      bulkGroupId: editingLetter?.bulkGroupId,
      bulkGroupName: editingLetter?.bulkGroupName,
      employeeId: employeeId || undefined, personnelType: letterType === 'Internship Offer' ? 'intern' : personnelType,
      requestId: requestDraft?.id || editingLetter?.requestId,
      studentId:studentId.trim()||undefined,
      id: editingLetter ? editingLetter.id : crypto.randomUUID(),
      referenceNo: referenceNo.trim() || undefined,
      letterType,
      candidateName,
      designation,
      department,
      startDate,
      endDate: (reviewMode || letterType === 'Internship Offer' || letterType === 'Experience Certificate' || letterType === 'Relieving Letter') ? endDate : undefined,
      companyName,
      issueDate,
      authorizedSignatory,
      stipend: (letterType === 'Internship Offer' || letterType === 'Job Offer' || letterType === 'Letter of Intent') ? stipend : undefined,
      mode: letterType === 'Internship Offer' ? mode : undefined,
      reportingInstructions: letterType === 'Internship Offer' ? reportingInstructions : undefined,
      employmentType: letterType === 'Job Offer' ? employmentType : undefined,
      location: (letterType === 'Job Offer' || letterType === 'Internship Offer' || letterType === 'Letter of Intent') ? location : undefined,
      intentTerms: letterType === 'Letter of Intent' ? intentTerms.trim() : undefined,
      intentGreetingName: letterType === 'Letter of Intent' ? intentGreetingName.trim() : undefined,
      intentAcceptanceDate: letterType === 'Letter of Intent' ? intentAcceptanceDate : undefined,
      intentAcceptanceTime: letterType === 'Letter of Intent' ? intentAcceptanceTime : undefined,
      intentSignatoryDesignation: letterType === 'Letter of Intent' ? intentSignatoryDesignation.trim() : undefined,
      conductStatement: letterType === 'Experience Certificate' ? conductStatement : undefined,
      collegeName: (letterType === 'Internship Offer' || letterType === 'Job Offer') ? collegeName : undefined,
      duration: letterType === 'Internship Offer' || letterType === 'Letter of Intent' ? duration : undefined,
      addressTo: letterType === 'Internship Offer' ? addressTo : undefined,
      dob: letterType === 'Job Offer' ? dob : undefined,
      parentName: letterType === 'Job Offer' ? parentName : undefined,
      aadhaar: letterType === 'Job Offer' ? aadhaar : undefined,
      uanEsic: letterType === 'Job Offer' ? uanEsic : undefined,
      skillCategory: letterType === 'Job Offer' ? skillCategory : undefined,
      reportingTo: letterType === 'Job Offer' ? reportingTo : undefined,
      probation: (letterType === 'Job Offer' || letterType === 'Internship Offer') ? probation : undefined,
      workingDays: letterType === 'Job Offer' ? workingDays : undefined,
      workingHours: letterType === 'Job Offer' ? workingHours : undefined,
      noticePeriod: (letterType === 'Job Offer' || letterType === 'Internship Offer') ? noticePeriod : undefined,
      customSalaryEnabled: letterType === 'Job Offer' ? true : undefined,
      salaryAutoBasic: letterType === 'Job Offer' ? salaryInput.salaryAutoBasic : undefined,
      salaryAutoHra: letterType === 'Job Offer' ? salaryInput.salaryAutoHra : undefined,
      salaryAutoSpecial: letterType === 'Job Offer' ? salaryInput.salaryAutoSpecial : undefined,
      customBasicMonthly: letterType === 'Job Offer' ? calculatedBasicMonthly : undefined,
      customHraMonthly: letterType === 'Job Offer' ? salary.hra : undefined,
      customSpecialMonthly: letterType === 'Job Offer' ? salary.specialAllowance : undefined,
      customOtherMonthly: letterType === 'Job Offer' ? (Number(customOtherMonthly) || 0) : undefined,
      customEmployerPFMonthly: letterType === 'Job Offer' ? (Number(customEmployerPFMonthly) || 0) : undefined,
      customEmployerESICMonthly: letterType === 'Job Offer' ? (Number(customEmployerESICMonthly) || 0) : undefined,
      customOtherBenefitsMonthly: letterType === 'Job Offer' ? (Number(customOtherBenefitsMonthly) || 0) : undefined,
      noStipend: letterType === 'Internship Offer' ? noStipend : undefined,
      createdAt: editingLetter ? editingLetter.createdAt : new Date().toISOString()
    };

    submitRef.current=true;setSubmitting(true);
    try {await onSaveLetter(savedLetter);} finally {submitRef.current=false;setSubmitting(false);}
  };

  // Current temporary letter state for preview
  const currentLetter: Letter = {
    includeStamp,
    includeSignature,
    employeeId: employeeId || undefined, personnelType,
    studentId:studentId.trim()||undefined,
    id: editingLetter ? editingLetter.id : 'temp_id',
    referenceNo: referenceNo.trim() || undefined,
    letterType: letterType || 'Internship Offer',
    candidateName: candidateName || '[Candidate Name]',
    designation: designation || '[Designation / Role]',
    department: department || '[Department / Division]',
    startDate: letterType === 'Letter of Intent' ? startDate : startDate || new Date().toISOString().split('T')[0],
    endDate,
    companyName: companyName || settings.name,
    issueDate,
    authorizedSignatory,
    stipend,
    mode,
    reportingInstructions,
    employmentType,
    location,
    conductStatement,
    intentTerms,
    intentGreetingName, intentAcceptanceDate, intentAcceptanceTime, intentSignatoryDesignation,
    collegeName,
    duration,
    addressTo,
    dob,
    parentName,
    aadhaar,
    uanEsic,
    skillCategory,
    reportingTo,
    probation,
    workingDays,
    workingHours,
    noticePeriod,
    customSalaryEnabled: letterType === 'Job Offer' ? true : undefined,
    salaryAutoBasic: letterType === 'Job Offer' ? salaryInput.salaryAutoBasic : undefined,
    salaryAutoHra: letterType === 'Job Offer' ? salaryInput.salaryAutoHra : undefined,
    salaryAutoSpecial: letterType === 'Job Offer' ? salaryInput.salaryAutoSpecial : undefined,
    customBasicMonthly: letterType === 'Job Offer' ? calculatedBasicMonthly : undefined,
    customHraMonthly: letterType === 'Job Offer' ? salary.hra : undefined,
    customSpecialMonthly: letterType === 'Job Offer' ? salary.specialAllowance : undefined,
    customOtherMonthly: letterType === 'Job Offer' ? (Number(customOtherMonthly) || 0) : undefined,
    customEmployerPFMonthly: letterType === 'Job Offer' ? (Number(customEmployerPFMonthly) || 0) : undefined,
    customEmployerESICMonthly: letterType === 'Job Offer' ? (Number(customEmployerESICMonthly) || 0) : undefined,
    customOtherBenefitsMonthly: letterType === 'Job Offer' ? (Number(customOtherBenefitsMonthly) || 0) : undefined,
    noStipend: letterType === 'Internship Offer' ? noStipend : undefined,
    createdAt: new Date().toISOString()
  };

  return (
    <div className={`space-y-6 animate-fade-in py-2 ${reviewMode?'request-inline-editor':''} ${showDetails?'show-details':''}`} id="letter-builder-workspace">
      
      {/* Top Title Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center space-x-3">
          <div>
            <h1 className="text-2xl font-black text-gray-900 dark:text-white tracking-tight flex items-center gap-2">
              <Mail className="h-6 w-6 text-indigo-500" />
              <span>{reviewMode ? 'Document preview' : editingLetter ? 'Edit letter' : 'Create letter'}</span>
            </h1>
            <p hidden={reviewMode} className="text-xs text-slate-500 dark:text-slate-400">
              {editingLetter ? 'Modify details and regenerate corporate legal letters.' : 'Select a document layout to draft official HR communication.'}
            </p>
          </div>
        </div>

        {letterType && (
          <div className="flex items-center space-x-2">
            {/* View Switching Tabs for Mobile */}
            <div hidden={reviewMode} className="flex lg:hidden bg-gray-100 dark:bg-slate-800 p-1 rounded-xl">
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
              disabled={submitting}
          onClick={handleSave}
              className="studio-button studio-button-primary text-sm"
            >
              <Save className="h-4 w-4" />
              <span>{submitting?'Sending…':reviewMode?'Approve and send':'Save letter'}</span>
            </button>
          </div>
        )}
      </div>

      {reviewMode&&<button type="button" className="request-detail-toggle" aria-expanded={showDetails} onClick={()=>setShowDetails(!showDetails)}>{showDetails?'Done editing':'Edit document details'}</button>}
      {/* THREE ACTION CARDS SELECTION GRID (Visible when starting new letter and no type is selected yet) */}
      {!letterType && (
        <div className="space-y-6">
          <div className="text-center py-6">
            <h2 className="text-lg font-extrabold text-gray-900 dark:text-white">Choose a letter type</h2>
            <p className="text-xs text-slate-500 max-w-md mx-auto mt-1">Select the document you need, then enter the recipient's details.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            
            {/* Option 1: Internship Offer Letter */}
            <button
              onClick={() => initializeDefaults('Internship Offer')}
              className="group text-left relative overflow-hidden rounded-2xl border-2 border-gray-200 dark:border-slate-800 hover:border-indigo-500 dark:hover:border-indigo-500 bg-white dark:bg-slate-900 p-6 shadow-sm hover:shadow-md transition-all cursor-pointer"
            >
              <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-bl from-indigo-500/5 to-transparent pointer-events-none group-hover:scale-110 transition-transform" />
              <div className="bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-400 p-3 rounded-xl w-fit mb-4">
                <Mail className="h-6 w-6" />
              </div>
              <h3 className="text-base font-extrabold text-gray-900 dark:text-white group-hover:text-indigo-600 transition-colors">
                Internship Offer Letter
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 leading-relaxed">
                Draft an official internship offer detailing role duration, hybrid/remote mode, monthly stipends, and mentor instructions.
              </p>
              <span className="inline-flex items-center text-[10px] font-black uppercase tracking-wider text-indigo-600 mt-4">
                Configure Layout &rarr;
              </span>
            </button>

            {/* Option 2: Job Offer Letter */}
            <button
              onClick={() => initializeDefaults('Job Offer')}
              className="group text-left relative overflow-hidden rounded-2xl border-2 border-gray-200 dark:border-slate-800 hover:border-indigo-500 dark:hover:border-indigo-500 bg-white dark:bg-slate-900 p-6 shadow-sm hover:shadow-md transition-all cursor-pointer"
            >
              <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-bl from-indigo-500/5 to-transparent pointer-events-none group-hover:scale-110 transition-transform" />
              <div className="bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-400 p-3 rounded-xl w-fit mb-4">
                <FileText className="h-6 w-6" />
              </div>
              <h3 className="text-base font-extrabold text-gray-900 dark:text-white group-hover:text-indigo-600 transition-colors">
                Job Offer Letter
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 leading-relaxed">
                Generate official full-time or contract employment offerings with compensation details, office locations, and compliance parameters.
              </p>
              <span className="inline-flex items-center text-[10px] font-black uppercase tracking-wider text-indigo-600 mt-4">
                Configure Layout &rarr;
              </span>
            </button>

            <button
              type="button"
              onClick={() => initializeDefaults('Letter of Intent')}
              className="group text-left rounded-2xl border-2 border-gray-200 dark:border-slate-800 hover:border-indigo-500 dark:hover:border-indigo-500 bg-white dark:bg-slate-900 p-6 shadow-sm hover:shadow-md transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              <div className="bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-400 p-3 rounded-xl w-fit mb-4"><Mail className="h-6 w-6" /></div>
              <h3 className="text-base font-extrabold text-gray-900 dark:text-white">Letter of Intent</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 leading-relaxed">Create an internship Letter of Intent using your approved template and acceptance requirements.</p>
              <span className="inline-flex text-[10px] font-black uppercase tracking-wider text-indigo-600 mt-4">Configure Layout &rarr;</span>
            </button>

            {/* Option 3: Experience Certificate */}
            <button
              onClick={() => initializeDefaults('Experience Certificate')}
              className="group text-left relative overflow-hidden rounded-2xl border-2 border-gray-200 dark:border-slate-800 hover:border-indigo-500 dark:hover:border-indigo-500 bg-white dark:bg-slate-900 p-6 shadow-sm hover:shadow-md transition-all cursor-pointer"
            >
              <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-bl from-indigo-500/5 to-transparent pointer-events-none group-hover:scale-110 transition-transform" />
              <div className="bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-400 p-3 rounded-xl w-fit mb-4">
                <Sparkles className="h-6 w-6" />
              </div>
              <h3 className="text-base font-extrabold text-gray-900 dark:text-white group-hover:text-indigo-600 transition-colors">
                Experience Certificate
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 leading-relaxed">
                Approve work history statements confirming employee working timelines, specific role designations, and corporate conduct praise.
              </p>
              <span className="inline-flex items-center text-[10px] font-black uppercase tracking-wider text-indigo-600 mt-4">
                Configure Layout &rarr;
              </span>
            </button>

            {/* Option 4: Relieving Letter */}
            <button
              onClick={() => initializeDefaults('Relieving Letter')}
              className="group text-left relative overflow-hidden rounded-2xl border-2 border-gray-200 dark:border-slate-800 hover:border-indigo-500 dark:hover:border-indigo-500 bg-white dark:bg-slate-900 p-6 shadow-sm hover:shadow-md transition-all cursor-pointer"
            >
              <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-bl from-indigo-500/5 to-transparent pointer-events-none group-hover:scale-110 transition-transform" />
              <div className="bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-400 p-3 rounded-xl w-fit mb-4">
                <FileText className="h-6 w-6" />
              </div>
              <h3 className="text-base font-extrabold text-gray-900 dark:text-white group-hover:text-indigo-600 transition-colors">
                Relieving Letter
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 leading-relaxed">
                Draft an official company relieving letter confirming accept of resignation, employee designation, and relieve date.
              </p>
              <span className="inline-flex items-center text-[10px] font-black uppercase tracking-wider text-indigo-600 mt-4">
                Configure Layout &rarr;
              </span>
            </button>

          </div>
        </div>
      )}

      {/* TWO COLUMN INTERACTIVE FORM WORKSPACE */}
      {letterType && (
        <div className="request-editor-columns grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* LEFT: Configuration Input Form */}
          <div className={`request-editor-fields lg:col-span-5 space-y-6 ${activeTab === 'form' ? 'block' : 'hidden lg:block'}`}>
            <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm space-y-6">
              
              <div className="flex justify-between items-center border-b border-gray-100 dark:border-slate-800 pb-4">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">Document Meta</span>
                <button
                  type="button"
                  onClick={() => {
                    if (editingLetter || initialLetterType) {
                      onBack();
                    } else {
                      setLetterType(null);
                    }
                  }}
                  className="text-xxs font-extrabold text-indigo-600 hover:text-indigo-700 uppercase tracking-widest cursor-pointer"
                >
                  Change Layout &rarr;
                </button>
              </div>

              <div className="grid grid-cols-1 gap-5">
                
                <EmployeeProfileSelect employees={employees} value={employeeId} onSelect={selectEmployee} disabled={!!requestDraft} emptyLabel={['Job Offer','Internship Offer','Letter of Intent'].includes(letterType) ? 'New candidate — create their People profile after acceptance' : undefined} />
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block text-sm font-semibold">Employee / Intern ID
                    <input readOnly value={employeeId} placeholder={['Job Offer','Internship Offer','Letter of Intent'].includes(letterType) ? 'Assigned when the People profile is saved' : 'Assigned when saved (TL-101)'} className="mt-2 min-h-11 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800" />
                  </label>
                  <label className="block text-sm font-semibold">Document Reference
                    <input readOnly value={referenceNo} placeholder="Assigned when saved (TL-LET-YYYY-0001)" className="mt-2 min-h-11 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800" />
                  </label>
                </div>
                {letterType !== 'Internship Offer' && <label className="block text-sm font-semibold">Personnel Type
                  <select value={personnelType} onChange={event => setPersonnelType(event.target.value as 'employee' | 'intern')} className="mt-2 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 dark:border-slate-700 dark:bg-slate-900"><option value="employee">Employee</option><option value="intern">Intern</option></select>
                </label>}
                <p className="text-xs text-slate-500 dark:text-slate-400">{['Job Offer','Internship Offer','Letter of Intent'].includes(letterType) ? 'Select an existing profile to reuse details, or enter a new candidate. Create their People profile after acceptance to assign an employee ID.' : 'Select a profile to fill the details. Saving for a new person creates a reusable profile and assigns a unique ID.'} Each letter receives a separate reference.</p>

                {/* Field: Candidate Name */}
                <div className="space-y-1.5 text-left">
                  <label className="text-xs font-extrabold text-gray-700 dark:text-gray-300 uppercase tracking-wider flex items-center gap-1.5">
                    <User className="h-3.5 w-3.5 text-slate-400" />
                    <span>Candidate / Employee Name</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={candidateName}
                    onChange={(e) => setCandidateName(e.target.value)}
                    placeholder="Shahid Himmat Shaikh"
                    className="w-full px-4 py-2.5 text-sm rounded-xl border border-gray-250 dark:border-slate-700 bg-transparent text-gray-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  />
                </div>

                {/* Field: Designation/Role */}
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">Student ID (optional)<input value={studentId} readOnly={!!requestDraft} onChange={event=>setStudentId(event.target.value)} placeholder="LT-STU-100001" className="mt-2 block w-full rounded-xl border border-slate-300 bg-transparent px-4 py-2.5 text-sm font-mono"/></label>
                <div className="space-y-1.5 text-left">
                  <label className="text-xs font-extrabold text-gray-700 dark:text-gray-300 uppercase tracking-wider flex items-center gap-1.5">
                    <Briefcase className="h-3.5 w-3.5 text-slate-400" />
                    <span>Designation / Role</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={designation}
                    onChange={(e) => setDesignation(e.target.value)}
                    placeholder="Associate Software Engineer"
                    className="w-full px-4 py-2.5 text-sm rounded-xl border border-gray-250 dark:border-slate-700 bg-transparent text-gray-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  />
                </div>

                {letterType !== 'Letter of Intent' && <>
                {/* Field: Department */}
                <div className="space-y-1.5 text-left">
                  <label className="text-xs font-extrabold text-gray-700 dark:text-gray-300 uppercase tracking-wider flex items-center gap-1.5">
                    <Building className="h-3.5 w-3.5 text-slate-400" />
                    <span>Department / Domain</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    placeholder="Engineering"
                    className="w-full px-4 py-2.5 text-sm rounded-xl border border-gray-250 dark:border-slate-700 bg-transparent text-gray-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  />
                </div>

                </>}
                {/* Fields side by side Dates */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5 text-left">
                    <label className="text-xs font-extrabold text-gray-700 dark:text-gray-300 uppercase tracking-wider flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-slate-400" />
                      <span>{letterType === 'Letter of Intent' ? 'Date of Joining (optional)' : 'Start Date'}</span>
                    </label>
                    <input
                      type="date"
                      required={letterType !== 'Letter of Intent'}
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="w-full px-3 py-2.5 text-sm rounded-xl border border-gray-250 dark:border-slate-700 bg-transparent text-gray-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                    />
                  </div>

                  {/* End date is hidden for Job Offer Letters */}
                  {(letterType === 'Internship Offer' || letterType === 'Experience Certificate' || letterType === 'Relieving Letter') && (
                    <div className="space-y-1.5 text-left">
                      <label className="text-xs font-extrabold text-gray-700 dark:text-gray-300 uppercase tracking-wider flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 text-slate-400" />
                        <span>End Date</span>
                      </label>
                      <input
                        type="date"
                        value={endDate}
                        onChange={(e) => setEndDate(e.target.value)}
                        className="w-full px-3 py-2.5 text-sm rounded-xl border border-gray-250 dark:border-slate-700 bg-transparent text-gray-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                      />
                    </div>
                  )}
                </div>

                {/* Compensation/Salary Row */}
                {(letterType === 'Internship Offer' || letterType === 'Job Offer') && (
                  <div className="space-y-4 text-left">
                    <div className="space-y-1.5">
                      <label className="text-xs font-extrabold text-gray-700 dark:text-gray-300 uppercase tracking-wider flex items-center gap-1.5">
                        <DollarSign className="h-3.5 w-3.5 text-slate-400" />
                        <span>{letterType === 'Internship Offer' ? 'Stipend Offered' : 'Annual Salary Package'}</span>
                      </label>
                      <input
                        type="text"
                        value={stipend}
                        disabled={letterType === 'Internship Offer' && noStipend}
                        onChange={(e) => setStipend(e.target.value)}
                        placeholder={letterType === 'Internship Offer' ? '₹15,000 / month' : '₹4,50,000 / annum'}
                        className={`w-full px-4 py-2.5 text-sm rounded-xl border border-gray-250 dark:border-slate-700 bg-transparent text-gray-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 ${(letterType === 'Internship Offer' && noStipend) ? 'opacity-60 bg-slate-50 dark:bg-slate-800 cursor-not-allowed' : ''}`}
                      />
                    </div>

                    {letterType === 'Internship Offer' && (
                      <div className="flex items-center space-x-3 bg-slate-50 dark:bg-slate-800/40 p-3.5 rounded-xl border border-gray-200 dark:border-slate-800">
                        <input
                          id="no-stipend-toggle"
                          type="checkbox"
                          checked={noStipend}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setNoStipend(checked);
                            if (checked) {
                              setStipend('No-Stipend');
                            } else {
                              setStipend('₹12,500 / month');
                            }
                          }}
                          className="h-4.5 w-4.5 rounded-md text-indigo-600 focus:ring-indigo-500 border-gray-300 cursor-pointer"
                        />
                        <label htmlFor="no-stipend-toggle" className="text-xs font-extrabold text-gray-700 dark:text-gray-300 uppercase tracking-wider cursor-pointer">
                          No-Stipend Internship Format (Changes Page 2 Terms)
                        </label>
                      </div>
                    )}

                    {letterType === 'Job Offer' && (
                      <div className="border border-slate-200 dark:border-slate-800 rounded-2xl p-5 bg-slate-50/50 dark:bg-slate-900/30 space-y-4">
                        <div className="space-y-1">
                          <h4 className="text-sm font-bold text-indigo-600 dark:text-indigo-400 flex items-center gap-1.5">
                            <Sparkles className="h-4 w-4" />
                            Compensation Component Breakdown
                          </h4>
                          <p className="text-sm font-semibold">Monthly CTC: ₹{salary.monthlyCTC.toLocaleString('en-IN')} · Gross: ₹{salary.monthlyGross.toLocaleString('en-IN')}</p>
                          {(!salary.valid || salaryDraftIncomplete) && <p role="alert" className="text-sm text-rose-600">Enter an amount or restore automatic calculation. Components must be non-negative and total the monthly CTC.</p>}
                          <p className="text-xs text-slate-500">
                            Monthly gross = monthly CTC less employer costs. Automatic defaults: Basic 50% of gross, HRA 40% of Basic, Special Allowance as the balance. Edit any amount or restore its automatic calculation.
                          </p>
                        </div>

                        <div className="space-y-4 pt-3 border-t border-slate-200 dark:border-slate-800">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div className="space-y-1">
                              <label htmlFor="offer-basic" className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                                Basic Salary (Monthly ₹)
                              </label>
                              <input id="offer-basic" type="text" inputMode="decimal" min="0" step="0.01" value={customBasicMonthly ?? calculatedBasicMonthly} onChange={event => { if (/^\d*(?:\.\d{0,2})?$/.test(event.target.value)) setCustomBasicMonthly(event.target.value); }} className="min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3 text-sm dark:border-slate-700" />
                              <button type="button" onClick={() => setCustomBasicMonthly(null)} className="min-h-11 text-xs font-semibold text-indigo-600 dark:text-indigo-400">{customBasicMonthly === null ? 'Automatic: 50% of gross' : 'Use automatic Basic (50%)'}</button>
                            </div>
                            
                            <div className="space-y-1">
                              <label htmlFor="offer-hra" className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">House Rent Allowance (Monthly ₹)</label>
                              <input 
                                id="offer-hra" min="0" step="0.01"
                                type="text" inputMode="decimal"
                                value={customHraMonthly ?? salary.hra}
                                onChange={e => { if (/^\d*(?:\.\d{0,2})?$/.test(e.target.value)) setCustomHraMonthly(e.target.value); }}
                                placeholder="e.g. 7500"
                                className="w-full px-3 py-2 text-sm rounded-xl border border-gray-200 dark:border-slate-700 bg-transparent text-gray-900 dark:text-white focus:outline-hidden"
                              />
                              <button type="button" onClick={() => setCustomHraMonthly(null)} className="min-h-11 text-xs font-semibold text-indigo-600 dark:text-indigo-400">{customHraMonthly === null ? 'Automatic: 40% of Basic' : 'Use automatic HRA (40%)'}</button>
                            </div>

                            <div className="space-y-1">
                              <label htmlFor="offer-special" className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Special Allowance (Monthly ₹)</label>
                              <input 
                                id="offer-special" min="0" step="0.01"
                                type="text" inputMode="decimal"
                                value={customSpecialMonthly ?? salary.specialAllowance}
                                onChange={e => { if (/^\d*(?:\.\d{0,2})?$/.test(e.target.value)) setCustomSpecialMonthly(e.target.value); }}
                                placeholder="e.g. 10000"
                                className="w-full px-3 py-2 text-sm rounded-xl border border-gray-200 dark:border-slate-700 bg-transparent text-gray-900 dark:text-white focus:outline-hidden"
                              />
                              <button type="button" onClick={() => setCustomSpecialMonthly(null)} className="min-h-11 text-xs font-semibold text-indigo-600 dark:text-indigo-400">{customSpecialMonthly === null ? 'Automatic: remaining balance' : 'Use automatic balance'}</button>
                            </div>

                            <div className="space-y-1">
                              <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Other Allowance (Monthly ₹)</label>
                              <input 
                                type="text" inputMode="decimal"
                                value={customOtherMonthly}
                                onChange={e => { if (/^\d*(?:\.\d{0,2})?$/.test(e.target.value)) setCustomOtherMonthly(e.target.value); }}
                                placeholder="e.g. 0"
                                className="w-full px-3 py-2 text-sm rounded-xl border border-gray-200 dark:border-slate-700 bg-transparent text-gray-900 dark:text-white focus:outline-hidden"
                              />
                            </div>

                            <div className="space-y-1">
                              <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Employer PF (Monthly ₹)</label>
                              <input 
                                type="text" inputMode="decimal"
                                value={customEmployerPFMonthly}
                                onChange={e => { if (/^\d*(?:\.\d{0,2})?$/.test(e.target.value)) setCustomEmployerPFMonthly(e.target.value); }}
                                placeholder="e.g. 1800"
                                className="w-full px-3 py-2 text-sm rounded-xl border border-gray-200 dark:border-slate-700 bg-transparent text-gray-900 dark:text-white focus:outline-hidden"
                              />
                            </div>

                            <div className="space-y-1">
                              <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Employer ESIC (Monthly ₹)</label>
                              <input 
                                type="text" inputMode="decimal"
                                value={customEmployerESICMonthly}
                                onChange={e => { if (/^\d*(?:\.\d{0,2})?$/.test(e.target.value)) setCustomEmployerESICMonthly(e.target.value); }}
                                placeholder="e.g. 0"
                                className="w-full px-3 py-2 text-sm rounded-xl border border-gray-200 dark:border-slate-700 bg-transparent text-gray-900 dark:text-white focus:outline-hidden"
                              />
                            </div>

                            <div className="space-y-1 sm:col-span-2">
                              <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Other Benefits / Gratuity Provision (Monthly ₹)</label>
                              <input 
                                type="text" inputMode="decimal"
                                value={customOtherBenefitsMonthly}
                                onChange={e => { if (/^\d*(?:\.\d{0,2})?$/.test(e.target.value)) setCustomOtherBenefitsMonthly(e.target.value); }}
                                placeholder="e.g. 1500"
                                className="w-full px-3 py-2 text-sm rounded-xl border border-gray-200 dark:border-slate-700 bg-transparent text-gray-900 dark:text-white focus:outline-hidden"
                              />
                            </div>
                          </div>

                          {/* Informative real-time totals */}
                          <div className="bg-slate-100 dark:bg-slate-800/80 p-3.5 rounded-xl border border-slate-200/60 dark:border-slate-700/60 text-xs flex flex-col gap-1 text-slate-700 dark:text-slate-300">
                            <div className="flex justify-between">
                              <span>Calculated Monthly Gross Salary:</span>
                              <span className="font-extrabold text-slate-900 dark:text-white">
                                ₹{salary.grossFixedEarnings.toLocaleString('en-IN')}
                              </span>
                            </div>
                            <div className="flex justify-between pt-1 border-t border-dashed border-slate-300 dark:border-slate-700 font-extrabold text-indigo-600 dark:text-indigo-400">
                              <span>Calculated Monthly Total CTC:</span>
                              <span>
                                ₹{salary.calcMonthlyCTC.toLocaleString('en-IN')}
                              </span>
                            </div>
                            <div className="flex justify-between font-extrabold text-indigo-600 dark:text-indigo-400">
                              <span>Calculated Annual Total CTC:</span>
                              <span>
                                ₹{salary.calcAnnualCTC.toLocaleString('en-IN')}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Additional conditional blocks based on types */}
                {letterType === 'Internship Offer' && (
                  <>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1.5 text-left">
                        <label className="text-xs font-extrabold text-gray-700 dark:text-gray-300 uppercase tracking-wider">Internship Mode</label>
                        <select
                          value={mode}
                          onChange={(e) => setMode(e.target.value)}
                          className="w-full px-3 py-2.5 text-sm rounded-xl border border-gray-250 dark:border-slate-700 bg-white text-gray-900 dark:bg-slate-900 dark:text-white focus:outline-hidden"
                        >
                          <option value="Hybrid">Hybrid</option>
                          <option value="Remote">Remote</option>
                          <option value="Onsite">Onsite</option>
                        </select>
                      </div>
                      <div className="space-y-1.5 text-left">
                        <label className="text-xs font-extrabold text-gray-700 dark:text-gray-300 uppercase tracking-wider">Issue Date</label>
                        <input
                          type="date"
                          value={issueDate}
                          onChange={(e) => setIssueDate(e.target.value)}
                          className="w-full px-3 py-2.5 text-sm rounded-xl border border-gray-250 dark:border-slate-700 bg-transparent text-gray-900 dark:text-white focus:outline-hidden"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                      <div className="space-y-1.5 text-left">
                        <label className="text-xs font-extrabold text-gray-700 dark:text-gray-300 uppercase tracking-wider">Address Letter To</label>
                        <select
                          value={addressTo}
                          onChange={(e) => setAddressTo(e.target.value as 'college' | 'candidate')}
                          className="w-full px-3 py-2.5 text-sm rounded-xl border border-gray-250 dark:border-slate-700 bg-white text-gray-900 dark:bg-slate-900 dark:text-white focus:outline-hidden"
                        >
                          <option value="college">College / Institution</option>
                          <option value="candidate">Candidate Directly</option>
                        </select>
                      </div>
                      <div className="space-y-1.5 text-left">
                        <label className="text-xs font-extrabold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                          {addressTo === 'college' ? "Candidate's College Name" : "College Name (Optional)"}
                        </label>
                        <input
                          type="text"
                          value={collegeName}
                          onChange={(e) => setCollegeName(e.target.value)}
                          placeholder="e.g. Bharati Vidyapeeth’s College of Engineering"
                          className="w-full px-4 py-2.5 text-sm rounded-xl border border-gray-250 dark:border-slate-700 bg-transparent text-gray-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                        />
                      </div>
                      <div className="space-y-1.5 text-left">
                        <label className="text-xs font-extrabold text-gray-700 dark:text-gray-300 uppercase tracking-wider">Internship Duration</label>
                        <input
                          type="text"
                          value={duration}
                          onChange={(e) => setDuration(e.target.value)}
                          placeholder="e.g. 6 months"
                          className="w-full px-4 py-2.5 text-sm rounded-xl border border-gray-250 dark:border-slate-700 bg-transparent text-gray-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                        />
                      </div>
                      <div className="space-y-1.5 text-left">
                        <label className="text-xs font-extrabold text-gray-700 dark:text-gray-300 uppercase tracking-wider">Location / City</label>
                        <input
                          type="text"
                          value={location}
                          onChange={(e) => setLocation(e.target.value)}
                          placeholder="e.g. Kolhapur"
                          className="w-full px-4 py-2.5 text-sm rounded-xl border border-gray-250 dark:border-slate-700 bg-transparent text-gray-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1.5 text-left">
                        <label className="text-xs font-extrabold text-gray-700 dark:text-gray-300 uppercase tracking-wider">Probation Period</label>
                        <input
                          type="text"
                          value={probation}
                          onChange={(e) => setProbation(e.target.value)}
                          placeholder="e.g. 90 days"
                          className="w-full px-4 py-2.5 text-sm rounded-xl border border-gray-250 dark:border-slate-700 bg-transparent text-gray-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                        />
                      </div>
                      <div className="space-y-1.5 text-left">
                        <label className="text-xs font-extrabold text-gray-700 dark:text-gray-300 uppercase tracking-wider">Notice Period</label>
                        <input
                          type="text"
                          value={noticePeriod}
                          onChange={(e) => setNoticePeriod(e.target.value)}
                          placeholder="e.g. 30 days"
                          className="w-full px-4 py-2.5 text-sm rounded-xl border border-gray-250 dark:border-slate-700 bg-transparent text-gray-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                        />
                      </div>
                    </div>
                    <div className="space-y-1.5 text-left">
                      <label className="text-xs font-extrabold text-gray-700 dark:text-gray-300 uppercase tracking-wider">Reporting Instructions</label>
                      <textarea
                        value={reportingInstructions}
                        onChange={(e) => setReportingInstructions(e.target.value)}
                        rows={3}
                        className="w-full px-4 py-2.5 text-sm rounded-xl border border-gray-250 dark:border-slate-700 bg-transparent text-gray-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                      />
                    </div>
                  </>
                )}

                {letterType === 'Job Offer' && (
                  <>
                    <div className="space-y-1.5 text-left text-indigo-900">
                      <label className="text-xs font-extrabold text-gray-700 dark:text-gray-300 uppercase tracking-wider">Candidate's Address</label>
                      <textarea
                        value={collegeName}
                        onChange={(e) => setCollegeName(e.target.value)}
                        placeholder="e.g.&#10;Flat 402, Royal Enclave&#10;Nagala Park&#10;Kolhapur, Maharashtra - 416003"
                        rows={3}
                        className="w-full px-4 py-2.5 text-sm rounded-xl border border-gray-250 dark:border-slate-700 bg-transparent text-gray-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1.5 text-left">
                        <label htmlFor="offer-employment-type" className="text-xs font-extrabold text-gray-700 dark:text-gray-300 uppercase tracking-wider">Employment Type</label>
                        <select
                          id="offer-employment-type"
                          value={employmentType}
                          onChange={(e) => setEmploymentType(e.target.value)}
                          className="w-full px-3 py-2.5 text-sm rounded-xl border border-gray-250 dark:border-slate-700 bg-white text-gray-900 dark:bg-slate-900 dark:text-white focus:outline-hidden"
                        >
                          <option value="Full-time">Full-time</option>
                          <option value="Part-time">Part-time</option>
                          <option value="Contract">Contract</option>
                        </select>
                      </div>
                      <div className="space-y-1.5 text-left">
                        <label className="text-xs font-extrabold text-gray-700 dark:text-gray-300 uppercase tracking-wider">Location</label>
                        <input
                          type="text"
                          value={location}
                          onChange={(e) => setLocation(e.target.value)}
                          placeholder="Kolhapur Office"
                          className="w-full px-3 py-2.5 text-sm rounded-xl border border-gray-250 dark:border-slate-700 bg-transparent text-gray-900 dark:text-white focus:outline-hidden"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1.5 text-left">
                        <label className="text-xs font-extrabold text-gray-700 dark:text-gray-300 uppercase tracking-wider">Date of Birth</label>
                        <input
                          type="text"
                          value={dob}
                          onChange={(e) => setDob(e.target.value)}
                          placeholder="e.g. 15/08/1998"
                          className="w-full px-3 py-2.5 text-sm rounded-xl border border-gray-250 dark:border-slate-700 bg-transparent text-gray-900 dark:text-white focus:outline-hidden"
                        />
                      </div>
                      <div className="space-y-1.5 text-left">
                        <label className="text-xs font-extrabold text-gray-700 dark:text-gray-300 uppercase tracking-wider">Father's/Mother's Name</label>
                        <input
                          type="text"
                          value={parentName}
                          onChange={(e) => setParentName(e.target.value)}
                          placeholder="e.g. Himmat Shaikh"
                          className="w-full px-3 py-2.5 text-sm rounded-xl border border-gray-250 dark:border-slate-700 bg-transparent text-gray-900 dark:text-white focus:outline-hidden"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1.5 text-left">
                        <label className="text-xs font-extrabold text-gray-700 dark:text-gray-300 uppercase tracking-wider">Aadhaar Number (Masked)</label>
                        <input
                          type="text"
                          value={aadhaar}
                          onChange={(e) => setAadhaar(e.target.value)}
                          placeholder="e.g. xxxx-xxxx-1234 or Masked"
                          className="w-full px-3 py-2.5 text-sm rounded-xl border border-gray-250 dark:border-slate-700 bg-transparent text-gray-900 dark:text-white focus:outline-hidden"
                        />
                      </div>
                      <div className="space-y-1.5 text-left">
                        <label className="text-xs font-extrabold text-gray-700 dark:text-gray-300 uppercase tracking-wider">UAN / ESIC Number</label>
                        <input
                          type="text"
                          value={uanEsic}
                          onChange={(e) => setUanEsic(e.target.value)}
                          placeholder="e.g. NA or Number"
                          className="w-full px-3 py-2.5 text-sm rounded-xl border border-gray-250 dark:border-slate-700 bg-transparent text-gray-900 dark:text-white focus:outline-hidden"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1.5 text-left">
                        <label className="text-xs font-extrabold text-gray-700 dark:text-gray-300 uppercase tracking-wider">Skill Category</label>
                        <input
                          type="text"
                          value={skillCategory}
                          onChange={(e) => setSkillCategory(e.target.value)}
                          placeholder="e.g. Highly Skilled"
                          className="w-full px-3 py-2.5 text-sm rounded-xl border border-gray-250 dark:border-slate-700 bg-transparent text-gray-900 dark:text-white focus:outline-hidden"
                        />
                      </div>
                      <div className="space-y-1.5 text-left">
                        <label className="text-xs font-extrabold text-gray-700 dark:text-gray-300 uppercase tracking-wider">Reporting To</label>
                        <input
                          type="text"
                          value={reportingTo}
                          onChange={(e) => setReportingTo(e.target.value)}
                          placeholder="e.g. Director|Business Operations"
                          className="w-full px-3 py-2.5 text-sm rounded-xl border border-gray-250 dark:border-slate-700 bg-transparent text-gray-900 dark:text-white focus:outline-hidden"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1.5 text-left">
                        <label className="text-xs font-extrabold text-gray-700 dark:text-gray-300 uppercase tracking-wider">Probation Period</label>
                        <input
                          type="text"
                          value={probation}
                          onChange={(e) => setProbation(e.target.value)}
                          placeholder="e.g. 6 months"
                          className="w-full px-3 py-2.5 text-sm rounded-xl border border-gray-250 dark:border-slate-700 bg-transparent text-gray-900 dark:text-white focus:outline-hidden"
                        />
                      </div>
                      <div className="space-y-1.5 text-left">
                        <label className="text-xs font-extrabold text-gray-700 dark:text-gray-300 uppercase tracking-wider">Notice Period</label>
                        <input
                          type="text"
                          value={noticePeriod}
                          onChange={(e) => setNoticePeriod(e.target.value)}
                          placeholder="e.g. 45 days"
                          className="w-full px-3 py-2.5 text-sm rounded-xl border border-gray-250 dark:border-slate-700 bg-transparent text-gray-900 dark:text-white focus:outline-hidden"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1.5 text-left">
                        <label className="text-xs font-extrabold text-gray-700 dark:text-gray-300 uppercase tracking-wider">Working Days</label>
                        <input
                          type="text"
                          value={workingDays}
                          onChange={(e) => setWorkingDays(e.target.value)}
                          placeholder="e.g. 6 days"
                          className="w-full px-3 py-2.5 text-sm rounded-xl border border-gray-250 dark:border-slate-700 bg-transparent text-gray-900 dark:text-white focus:outline-hidden"
                        />
                      </div>
                      <div className="space-y-1.5 text-left">
                        <label className="text-xs font-extrabold text-gray-700 dark:text-gray-300 uppercase tracking-wider">Working Hours</label>
                        <input
                          type="text"
                          value={workingHours}
                          onChange={(e) => setWorkingHours(e.target.value)}
                          placeholder="e.g. 9:00 AM - 6:00 PM"
                          className="w-full px-3 py-2.5 text-sm rounded-xl border border-gray-250 dark:border-slate-700 bg-transparent text-gray-900 dark:text-white focus:outline-hidden"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5 text-left">
                      <label className="text-xs font-extrabold text-gray-700 dark:text-gray-300 uppercase tracking-wider">Issue Date</label>
                      <input
                        type="date"
                        value={issueDate}
                        onChange={(e) => setIssueDate(e.target.value)}
                        className="w-full px-3 py-2.5 text-sm rounded-xl border border-gray-250 dark:border-slate-700 bg-transparent text-gray-900 dark:text-white focus:outline-hidden"
                      />
                    </div>
                  </>
                )}

                {letterType === 'Letter of Intent' && (
                  <div className="space-y-5">
                    <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300">Issue Date
                      <input type="date" required value={issueDate} onChange={event => setIssueDate(event.target.value)} className="mt-2 block min-h-11 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2" />
                    </label>
                    <p className="text-sm text-slate-600 dark:text-slate-300">Uses your supplied Word template. The online/unpaid terms, documentation requirements and acceptance wording remain fixed.</p>
                    <label className="block text-sm font-semibold">Greeting name<input value={intentGreetingName} onChange={event => setIntentGreetingName(event.target.value)} placeholder={candidateName.trim().split(/\s+/)[0] || 'First name'} className="mt-2 min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3 dark:border-slate-700"/></label>
                    <label className="block text-sm font-semibold">Internship duration<input value={duration} onChange={event => setDuration(event.target.value)} placeholder={INTENT_DEFAULTS.duration} className="mt-2 min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3 dark:border-slate-700"/></label>
                    <label className="block text-sm font-semibold">Office location<input value={location} onChange={event => setLocation(event.target.value)} placeholder={INTENT_DEFAULTS.location} className="mt-2 min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3 dark:border-slate-700"/></label>
                    <div className="grid gap-4 sm:grid-cols-2"><label className="block text-sm font-semibold">Acceptance deadline<input type="date" value={intentAcceptanceDate} min={issueDate} onChange={event => setIntentAcceptanceDate(event.target.value)} className="mt-2 min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3 dark:border-slate-700"/></label><label className="block text-sm font-semibold">Acceptance time (IST)<input type="time" value={intentAcceptanceTime} onChange={event => setIntentAcceptanceTime(event.target.value)} className="mt-2 min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3 dark:border-slate-700"/></label></div>
                    <label className="block text-sm font-semibold">Signatory designation<input value={intentSignatoryDesignation} onChange={event => setIntentSignatoryDesignation(event.target.value)} placeholder="CEO" className="mt-2 min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3 dark:border-slate-700"/></label>
                  </div>
                )}

                {letterType === 'Experience Certificate' && (
                  <>
                    <div className="space-y-1.5 text-left">
                      <label className="text-xs font-extrabold text-gray-700 dark:text-gray-300 uppercase tracking-wider">Issue Date</label>
                      <input
                        type="date"
                        value={issueDate}
                        onChange={(e) => setIssueDate(e.target.value)}
                        className="w-full px-3 py-2.5 text-sm rounded-xl border border-gray-250 dark:border-slate-700 bg-transparent text-gray-900 dark:text-white focus:outline-hidden"
                      />
                    </div>
                    <div className="space-y-1.5 text-left">
                      <label className="text-xs font-extrabold text-gray-700 dark:text-gray-300 uppercase tracking-wider">Performance & Conduct Review</label>
                      <textarea
                        value={conductStatement}
                        onChange={(e) => setConductStatement(e.target.value)}
                        rows={4}
                        className="w-full px-4 py-2.5 text-sm rounded-xl border border-gray-250 dark:border-slate-700 bg-transparent text-gray-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                      />
                    </div>
                  </>
                )}

                {letterType === 'Relieving Letter' && (
                  <>
                    <div className="space-y-1.5 text-left">
                      <label className="text-xs font-extrabold text-gray-700 dark:text-gray-300 uppercase tracking-wider">Issue Date</label>
                      <input
                        type="date"
                        value={issueDate}
                        onChange={(e) => setIssueDate(e.target.value)}
                        className="w-full px-3 py-2.5 text-sm rounded-xl border border-gray-250 dark:border-slate-700 bg-transparent text-gray-900 dark:text-white focus:outline-hidden"
                      />
                    </div>
                  </>
                )}

                <div className="border-t border-gray-100 dark:border-slate-800 pt-5">
                  <label className="mb-4 flex min-h-11 cursor-pointer items-center gap-3 text-sm font-semibold text-gray-700 dark:text-gray-300">
                    <input type="checkbox" checked={includeSignature} onChange={event => setIncludeSignature(event.target.checked)} className="h-4 w-4 accent-indigo-600" />
                    Include signature
                  </label>
                  <label className="mb-4 flex min-h-11 cursor-pointer items-center gap-3 text-sm font-semibold text-gray-700 dark:text-gray-300">
                    <input type="checkbox" checked={includeStamp} onChange={event => setIncludeStamp(event.target.checked)} className="h-4 w-4 accent-indigo-600" />
                    Include company stamp
                  </label>
                  {!settings.stampUrl && <p className="mb-4 text-xs text-slate-500">{letterType === 'Letter of Intent' ? 'Uses the company stamp from your supplied template when selected.' : 'Upload a stamp in Document settings to use it on letters.'}</p>}
                  <div className="space-y-1.5 text-left">
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Authorized Signatory</label>
                    <input
                      type="text"
                      value={authorizedSignatory}
                      onChange={(e) => setAuthorizedSignatory(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-gray-200 dark:border-slate-700 bg-transparent text-gray-900 dark:text-white focus:outline-hidden"
                    />
                  </div>
                </div>

              </div>
            </div>
          </div>

          {/* RIGHT: Letterhead document preview */}
          <div className={`request-editor-preview lg:col-span-7 ${activeTab === 'preview' ? 'block' : 'hidden lg:block'}`}>
            <LetterPreview 
              letter={currentLetter}
              settings={settings}
              showActions={false}
            />
          </div>

        </div>
      )}

    </div>
  );
}
