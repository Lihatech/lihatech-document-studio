import { ArrowUpRight, Award, FileText, FolderOpen, Mail, Plus, Receipt, Settings } from 'lucide-react';
import type { StudioData } from '../lib/documentStudio';
import { StudioLink } from '../components/layout/DocumentNavigation';

interface HomeProps { navigate: (path: string) => void; data: StudioData }
const tools = [
  { collection: 'invoices', title: 'Invoices', detail: 'Create invoices, track payments, and manage billing records.', icon: FileText, base: '/invoice', action: 'Create invoice', tone: 'bg-teal-50 text-teal-700 dark:bg-teal-950/30 dark:text-teal-300', surface: 'from-teal-50/80 to-white dark:from-teal-950/20 dark:to-slate-900' },
  { collection: 'certificates', title: 'Certificates', detail: 'Issue individual or bulk certificates with your saved branding.', icon: Award, base: '/certificate', action: 'Create certificate', tone: 'bg-sky-50 text-sky-700 dark:bg-sky-950/30 dark:text-sky-300', surface: 'from-sky-50/80 to-white dark:from-sky-950/20 dark:to-slate-900' },
  { collection: 'letters', title: 'Letters', detail: 'Prepare letters of intent, offer, experience, and relieving letters for your team.', icon: Mail, base: '/letter', action: 'Create letter', tone: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/30 dark:text-indigo-300', surface: 'from-indigo-50/80 to-white dark:from-indigo-950/20 dark:to-slate-900' },
  { collection: 'payslips', title: 'Payslips', detail: 'Generate monthly payslips using your saved employee profiles.', icon: Receipt, base: '/payslip', action: 'Create payslip', tone: 'bg-amber-50 text-amber-800 dark:bg-amber-950/30 dark:text-amber-300', surface: 'from-amber-50/80 to-white dark:from-amber-950/20 dark:to-slate-900' },
] as const;

export default function Home({ navigate, data }: HomeProps) {
  return <div className="space-y-6" id="home-dashboard">
    <section className="relative flex flex-col gap-4 overflow-hidden rounded-[1.25rem] border border-[#0b6474] bg-gradient-to-r from-[#073e5a] via-[#08657a] to-[#087d80] p-7 text-white shadow-[0_20px_45px_rgba(4,54,78,.16)] sm:flex-row sm:items-center sm:justify-between sm:p-9">
      <div>
        <p className="mb-2 text-xs font-extrabold uppercase tracking-[.14em] text-teal-200">Operations / Documents</p>
        <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">Documents</h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-sky-100">Review student requests, create documents, and manage saved records in one place.</p>
      </div>
      <StudioLink navigate={navigate} href="/settings" className="studio-button relative z-10 inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/50 bg-white/10 px-4 text-sm font-bold text-white transition hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"><Settings size={16} />Document settings</StudioLink>
    </section>
    <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"><h2 className="text-lg font-bold">Student document requests</h2><p className="mt-2 text-sm text-slate-600 dark:text-slate-300">Review certificates and offer letters requested by students, then prepare the approved documents.</p><StudioLink navigate={navigate} href="/document-requests" className="studio-button studio-button-primary mt-4 inline-flex">Review student requests <ArrowUpRight size={16}/></StudioLink></section>
    <section className="grid grid-cols-2 gap-3 xl:grid-cols-4" aria-label="Saved document totals">
      {tools.map(tool => {
        const Icon = tool.icon;
        return <StudioLink key={tool.collection} navigate={navigate} href={`${tool.base}/old`} className={`studio-stat rounded-2xl border border-slate-200 bg-gradient-to-br ${tool.surface} p-5 shadow-[0_7px_25px_rgba(5,46,73,.05)] transition-all hover:-translate-y-0.5 hover:border-teal-300 hover:shadow-[0_14px_28px_rgba(5,46,73,.1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:border-slate-800`}>
          <div className="flex items-center justify-between"><span className={`flex h-10 w-10 items-center justify-center rounded-xl ${tool.tone}`}><Icon size={19} /></span><ArrowUpRight size={16} className="text-slate-500" /></div>
          <p className="mt-4 text-2xl font-extrabold tabular-nums text-slate-950 dark:text-white">{data[tool.collection].length.toLocaleString()}</p>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">Saved {tool.title.toLowerCase()}</p>
        </StudioLink>;
      })}
    </section>
    <section aria-labelledby="document-tools-title">
      <div className="mb-4"><h2 id="document-tools-title" className="text-lg font-bold text-slate-950 dark:text-white">Create a document</h2><p className="mt-1 text-sm text-slate-600 dark:text-slate-300">Choose a tool to start, or open its saved records.</p></div>
      <div className="grid gap-4 md:grid-cols-2">
        {tools.map(tool => {
          const Icon = tool.icon;
          return <article key={tool.collection} id={`${tool.collection}-tool`} className={`rounded-2xl border border-slate-200 bg-gradient-to-br ${tool.surface} p-5 shadow-[0_7px_25px_rgba(5,46,73,.05)] dark:border-slate-800 sm:p-6`}>
            <div className="flex items-start gap-4"><span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${tool.tone}`}><Icon size={20} /></span><div><h3 className="text-base font-bold text-slate-950 dark:text-white">{tool.title}</h3><p className="mt-1 text-sm leading-6 text-slate-600 dark:text-slate-300">{tool.detail}</p></div></div>
            <div className="mt-5 flex flex-wrap gap-2">
              {tool.collection === 'letters' ? <StudioLink navigate={navigate} href="/letter/old" className="studio-button studio-button-primary text-xs"><Mail size={16}/>Open letters</StudioLink> : <><StudioLink navigate={navigate} href={`${tool.base}/new`} className="studio-button studio-button-primary text-xs"><Plus size={16} />{tool.action}</StudioLink><StudioLink navigate={navigate} href={`${tool.base}/old`} className="studio-button studio-button-secondary text-xs"><FolderOpen size={16} />View records</StudioLink></>}
              {tool.collection === 'certificates' && <StudioLink navigate={navigate} href="/certificate/bulk" className="studio-button studio-button-secondary text-xs">Bulk generation<ArrowUpRight size={15} /></StudioLink>}
            </div>
          </article>;
        })}
      </div>
    </section>
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6" aria-labelledby="document-activity-title">
      <h2 id="document-activity-title" className="text-lg font-bold text-slate-950 dark:text-white">Recent document activity</h2>
      {data.activities.length ? <ul className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">{data.activities.slice(0, 5).map(item => <li key={item.id} className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-6"><p className="text-sm text-slate-700 dark:text-slate-200">{item.description}</p><time dateTime={item.timestamp} className="shrink-0 text-xs text-slate-500 dark:text-slate-400">{new Date(item.timestamp).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</time></li>)}</ul> : <p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-300">No activity yet. Create your first document to get started.</p>}
    </section>
  </div>;
}
