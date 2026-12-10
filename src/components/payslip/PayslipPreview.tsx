import React, { useRef, useState, useEffect } from 'react';
import { 
  Download, 
  Printer, 
  X,
  Receipt,
  Check
} from 'lucide-react';
import { Payslip, CompanySettings } from '../../types';
import { amountToWords } from '../../utils/amountToWords';
import html2canvas from '../../lib/html2canvas-patch';
import { jsPDF } from 'jspdf';
import { saveAs } from 'file-saver';
import companyWatermark from '../../../only_logo-removebg-preview.png';

interface PayslipPreviewProps {
  payslip: Payslip;
  settings: CompanySettings;
  onClose?: () => void;
  showActions?: boolean;
}

export default function PayslipPreview({ payslip, settings, onClose, showActions = true }: PayslipPreviewProps) {
  const payslipRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const offscreenPayslipRef = useRef<HTMLDivElement>(null);
  const [exporting, setExporting] = useState(false);
  const [scale, setScale] = useState(showActions ? 1.0 : 0.8);

  useEffect(() => {
    if (showActions) {
      setScale(1.0);
    }
  }, [showActions]);

  // Handle Ctrl + Scroll to zoom when inside the modal (showActions is true)
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const handleWheel = (e: WheelEvent) => {
      if (e.ctrlKey) {
        e.preventDefault();
        setScale(prev => {
          const delta = e.deltaY < 0 ? 0.05 : -0.05;
          const newScale = prev + delta;
          return Math.min(Math.max(newScale, 0.25), 3.0);
        });
      }
    };

    container.addEventListener('wheel', handleWheel, { passive: false });
    return () => {
      container.removeEventListener('wheel', handleWheel);
    };
  }, []);

  useEffect(() => {
    // Only register resize observer if not showActions (embedded inline, where it needs to auto-fit)
    if (showActions) return;

    const updateScale = () => {
      if (!containerRef.current) return;
      
      const rect = containerRef.current.getBoundingClientRect();
      const containerWidth = rect.width;
      const padding = 32;
      const baseWidth = 800;

      // Inline/embedded: scale based on width only
      const availableWidth = containerWidth - padding;
      const finalScale = availableWidth / baseWidth;
      setScale(Math.min(Math.max(finalScale, 0.15), 1.05));
    };

    window.addEventListener('resize', updateScale);
    const observer = new ResizeObserver(updateScale);
    if (containerRef.current) {
      observer.observe(containerRef.current);
    }

    updateScale();

    return () => {
      window.removeEventListener('resize', updateScale);
      observer.disconnect();
    };
  }, [showActions]);

  // Math safety
  const basic = Number(payslip.basicSalary || 0);
  const hra = Number(payslip.hra || 0);
  const allowances = Number(payslip.allowances || 0);
  const bonus = Number(payslip.bonus || 0);
  const pf = Number(payslip.pf || 0);
  const pt = Number(payslip.professionalTax || 0);
  const deductions = Number(payslip.deductions || 0);

  const grossSalary = basic + hra + allowances + bonus;
  const totalDeductions = pf + pt + deductions;
  const netSalary = grossSalary - totalDeductions;

  const formatDate = (dateStr: string) => {
    if (!dateStr) return '';
    const parts = dateStr.split('-');
    if (parts.length === 3) {
      const date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
      return date.toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' });
    }
    return dateStr;
  };

  const formatAddress = (addressStr: string) => {
    if (!addressStr) return [];
    const parts = addressStr.split(',').map(s => s.trim()).filter(s => s.length > 0);
    if (parts.length <= 2) return parts;
    
    // Group into 2 lines nicely
    const mid = Math.ceil(parts.length / 2);
    const line1 = parts.slice(0, mid).join(', ');
    const line2 = parts.slice(mid).join(', ');
    return [line1, line2];
  };

  const handleDownloadPDF = async () => {
    const element = offscreenPayslipRef.current || payslipRef.current;
    if (!element) return;
    
    try {
      setExporting(true);
      
      const canvas = await html2canvas(element, {
        scale: 2.5,
        useCORS: true,
        allowTaint: true,
        backgroundColor: '#FFFFFF',
        logging: false,
      });
      
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4'
      });
      
      const imgWidth = 210;
      const pageHeight = 297;
      const imgHeight = (canvas.height * imgWidth) / canvas.width;
      
      let heightLeft = imgHeight;
      let position = 0;
      
      pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight, undefined, 'FAST');
      heightLeft -= pageHeight;
      
      while (heightLeft >= 0) {
        position = heightLeft - imgHeight;
        pdf.addPage();
        pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight, undefined, 'FAST');
        heightLeft -= pageHeight;
      }
      
      const fileName = `TechLiha_Payslip_${payslip.employeeId}_${payslip.employeeName.replace(/\s+/g, '_')}_${payslip.monthAndYear.replace(/\s+/g, '_')}.pdf`;
      const pdfBlob = pdf.output('blob');
      saveAs(pdfBlob, fileName);
    } catch (err) {
      console.error('Failed to generate PDF', err);
    } finally {
      setExporting(false);
    }
  };

  const money = (value: number) => value.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const reference = payslip.referenceNo || (payslip.id.startsWith('temp') ? 'Assigned when saved' : `TL-PAY-${payslip.id.slice(-8).toUpperCase()}`);
  const employeeDetails = [
    ['Employee name', payslip.employeeName], ['Employee ID', payslip.employeeId],
    ['Designation', payslip.designation], ['Date of joining', formatDate(payslip.dateOfJoining)],
    ['Department', payslip.department], ['Payment date', formatDate(payslip.paymentDate)],
    ['Work location', payslip.location], ['PAN', payslip.pan],
    ['Bank account / bank', payslip.bankAccName], ['UAN', payslip.uan],
    ['PF account number', payslip.pfAccountNumber],
  ];
  const earnings: [string, number][] = [['Basic salary', basic], ['House rent allowance', hra], ['Allowances', allowances], ...(bonus ? [['Bonus / incentives', bonus] as [string, number]] : [])];
  const deductionRows: [string, number][] = [['Provident fund', pf], ['Professional tax', pt], ...(deductions ? [['Other deductions', deductions] as [string, number]] : [])];

  const renderPayslipContent = () => (
    <div style={{ width: 800, minHeight: 1130, boxSizing: 'border-box', padding: '48px 48px 32px', background: '#fff', color: '#182630', fontFamily: 'Arial, sans-serif', fontSize: 13, lineHeight: 1.5, display: 'flex', flexDirection: 'column' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', gap: 28, paddingBottom: 24, borderBottom: '2px solid #193b4a' }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          {settings.logoUrl && <img src={settings.logoUrl} alt="" referrerPolicy="no-referrer" style={{ maxWidth: 160, height: 48, objectFit: 'contain', objectPosition: 'left', marginBottom: 12 }}/>}
          <div style={{ fontSize: 21, fontWeight: 700, color: '#193b4a' }}>{settings.name}</div>
          {formatAddress(settings.address).map((line, index) => <div key={index} style={{ color: '#586772', fontSize: 11, marginTop: 3 }}>{line}</div>)}
          <div style={{ color: '#586772', fontSize: 11, marginTop: 6 }}>{settings.email} · {settings.website}</div>
        </div>
        <div style={{ textAlign: 'right', maxWidth: 240, overflowWrap: 'anywhere' }}>
          <h1 style={{ margin: '0 0 8px', fontSize: 25, letterSpacing: 2, fontWeight: 700 }}>PAYSLIP</h1>
          <div style={{ color: '#586772', fontSize: 11 }}>Pay period</div>
          <div style={{ fontSize: 16, fontWeight: 700 }}>{payslip.monthAndYear}</div>
          <div style={{ marginTop: 14, fontSize: 10, color: '#586772' }}>Document reference</div>
          <div style={{ fontSize: 11 }}>{reference}</div>
        </div>
      </header>
      <section style={{ marginTop: 26 }}>
        <h2 style={{ fontSize: 11, letterSpacing: 1.3, color: '#193b4a', margin: '0 0 14px', fontWeight: 700 }}>EMPLOYEE DETAILS</h2>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', columnGap: 28, rowGap: 12 }}>
          {employeeDetails.map(([label, value]) => <div key={label} style={{ display: 'grid', gridTemplateColumns: '112px minmax(0,1fr)', gap: 8, overflowWrap: 'anywhere' }}>
            <span style={{ fontSize: 11, color: '#586772' }}>{label}</span>
            <span style={{ fontSize: 12, fontWeight: label === 'Employee name' ? 700 : 400 }}>{value || '—'}</span>
          </div>)}
        </div>
      </section>
      <section style={{ margin: '24px 0', padding: '14px 18px', border: '1px solid #dce3e7', display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', background: '#f7f9fa' }}>
        {[['Days in month', payslip.daysInMonth], ['Paid days', payslip.effectiveWorkDays], ['Loss of pay days', payslip.lop]].map(([label, value]) => <div key={label} style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 10, color: '#586772' }}>{label}</div><div style={{ fontSize: 17, fontWeight: 700, marginTop: 3 }}>{value ?? '—'}</div>
        </div>)}
      </section>
      <section style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', border: '1px solid #cbd5dc' }}>
        {[{ title: 'EARNINGS', rows: earnings, total: grossSalary, totalLabel: 'Gross earnings (A)' }, { title: 'DEDUCTIONS', rows: deductionRows, total: totalDeductions, totalLabel: 'Total deductions (B)' }].map((group, index) => <div key={group.title} style={{ display: 'flex', flexDirection: 'column', borderLeft: index ? '1px solid #cbd5dc' : undefined }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '12px 16px', background: '#f0f4f6', borderBottom: '1px solid #cbd5dc', fontSize: 11, fontWeight: 700 }}>
            <span>{group.title}</span><span>AMOUNT (₹)</span>
          </div>
          <div style={{ padding: '8px 16px', minHeight: 160, flex: 1 }}>
            {group.rows.map(([label, value]) => <div key={label} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '10px 0', borderBottom: '1px solid #edf0f2', fontSize: 12 }}>
              <span>{label}</span><span style={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{money(value)}</span>
            </div>)}
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, padding: '13px 16px', borderTop: '1px solid #cbd5dc', fontSize: 12, fontWeight: 700 }}>
            <span>{group.totalLabel}</span><span style={{ whiteSpace: 'nowrap' }}>{money(group.total)}</span>
          </div>
        </div>)}
      </section>
      <section style={{ marginTop: 24, borderTop: '2px solid #193b4a', borderBottom: '1px solid #cbd5dc', padding: '18px 0' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 20 }}>
          <div><h2 style={{ fontSize: 12, margin: 0, fontWeight: 700 }}>NET PAYABLE</h2><div style={{ fontSize: 11, color: '#586772', marginTop: 3 }}>Gross earnings (A) − Total deductions (B)</div></div>
          <div style={{ fontSize: 16, color: '#193b4a', fontWeight: 600, whiteSpace: 'nowrap' }}>₹ {money(netSalary)}</div>
        </div>
        <div style={{ marginTop: 14, fontSize: 11, color: '#586772' }}>Amount in words</div>
        <div style={{ fontSize: 12, marginTop: 3 }}>{amountToWords(Math.round(netSalary))} Rupees Only</div>
      </section>
      <footer style={{ marginTop: 'auto', paddingTop: 28, color: '#687780', fontSize: 10 }}>
        <div style={{ borderTop: '1px solid #dce3e7', paddingTop: 12, display: 'flex', justifyContent: 'space-between' }}><span>Confidential · For the named employee</span><span>Page 1 of 1</span></div>
        <p style={{ margin: '8px 0 0', textAlign: 'center' }}>This payslip is electronically generated and does not require a physical signature.</p>
      </footer>
    </div>
  );

  return (
    <div 
      className={`border border-gray-200 dark:border-slate-800 rounded-2xl overflow-hidden flex flex-col shadow-2xl transition-all duration-300 ${
        showActions 
          ? 'fixed inset-6 z-50 bg-white dark:bg-slate-900' 
          : 'bg-slate-900/5 dark:bg-slate-900/40 max-w-4xl w-full mx-auto'
      }`}
    >
      
      {/* Top action control bar */}
      {showActions && (
        <div className="px-6 py-4 bg-slate-50 dark:bg-slate-950/40 border-b border-gray-150 dark:border-slate-800 flex items-center justify-between flex-shrink-0">
          <div className="flex items-center space-x-2 text-slate-700 dark:text-slate-300">
            <Receipt className="h-5 w-5 text-teal-500" />
            <span className="text-xs font-extrabold uppercase tracking-wider">Salary Slip Preview</span>
          </div>
          <div className="flex items-center space-x-2">
            <button
              onClick={handleDownloadPDF}
              disabled={exporting}
              className="inline-flex items-center space-x-1.5 px-4 py-2 bg-teal-700 hover:bg-teal-800 text-white font-extrabold text-xs uppercase tracking-wider rounded-xl cursor-pointer shadow-xs transition-colors disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{exporting ? 'Compiling PDF...' : 'Download PDF'}</span>
            </button>
            <button
              onClick={() => window.print()}
              className="inline-flex items-center space-x-1.5 px-4 py-2 bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-750 text-slate-700 dark:text-slate-200 hover:bg-gray-50 font-extrabold text-xs uppercase tracking-wider rounded-xl cursor-pointer transition-colors"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Print</span>
            </button>
            {onClose && (
              <button
                onClick={onClose}
                className="p-2 bg-gray-100 hover:bg-gray-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-400 rounded-xl cursor-pointer transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Screen Interactive Render View with custom centering on grey stage */}
      <div 
        ref={containerRef}
        className="flex-1 overflow-y-auto overflow-x-auto rounded-b-2xl bg-slate-100 dark:bg-slate-950 p-6 flex justify-center items-start cursor-zoom-out"
        style={!showActions ? { maxHeight: 'calc(100vh - 160px)' } : undefined}
        onClick={(e) => {
          if (e.target === e.currentTarget && onClose) {
            onClose();
          }
        }}
      >
        <div 
          style={{ 
            width: `${800 * scale}px`,
            height: `${1130 * scale}px`,
            overflow: 'hidden',
          }}
          className="flex-shrink-0"
        >
          <div 
            ref={payslipRef} 
            className="shadow-2xl rounded-sm overflow-hidden bg-white cursor-default" 
            style={{ 
              width: '800px', 
              height: '1130px',
              boxSizing: 'border-box',
              transform: `scale(${scale})`,
              transformOrigin: 'top left',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {renderPayslipContent()}
          </div>
        </div>
      </div>

      {/* Off-screen high quality canvas capture node */}
      <div 
        style={{ 
          position: 'fixed',
          top: '-9999px',
          left: '-9999px',
          width: '800px',
          height: '1130px',
          overflow: 'hidden',
          zIndex: -9999,
          pointerEvents: 'none'
        }}
      >
        <div ref={offscreenPayslipRef}>
          {renderPayslipContent()}
        </div>
      </div>

    </div>
  );
}
