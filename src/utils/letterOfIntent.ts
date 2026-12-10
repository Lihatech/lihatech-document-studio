import type { Letter } from '../types';
import template from '../templates/letterOfIntent.json';
import { getLetterReference } from './letterReference';

export const INTENT_DEFAULTS = {
  designation: 'Software Engineer Intern', duration: '3 Months - 6 months',
  location: '2nd Floor, DRS Towers, Jawahar Nagar, Kolhapur, Maharashtra',
  signatoryName: 'Yameen Hakim', signatoryDesignation: 'CEO', acceptanceTime: '18:00',
};

export function intentDate(value: string, padded = false) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return '';
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0,10) !== value) return '';
  return new Intl.DateTimeFormat('en-GB', {day:padded?'2-digit':'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(date);
}

export function getLetterOfIntentPages(letter: Letter): string[][] {
  const time = /^(\d{2}):(\d{2})$/.exec(letter.intentAcceptanceTime || INTENT_DEFAULTS.acceptanceTime);
  const hour = Number(time?.[1] ?? 18);
  const values: Record<string,string> = {
    candidateName: letter.candidateName || '[Candidate name]',
    greetingName: letter.intentGreetingName?.trim() || letter.candidateName.trim().split(/\s+/)[0] || '[Name]',
    issueDate: intentDate(letter.issueDate,true) || '[Issue date]', referenceNo: getLetterReference(letter),
    designation: letter.designation || INTENT_DEFAULTS.designation, duration: letter.duration || INTENT_DEFAULTS.duration,
    joiningDate: intentDate(letter.startDate) || 'To be communicated', location: letter.location || INTENT_DEFAULTS.location,
    acceptanceDate: intentDate(letter.intentAcceptanceDate || letter.issueDate) || '[Acceptance date]',
    acceptanceTime: `${hour % 12 || 12}:${time?.[2] || '00'} ${hour >= 12 ? 'PM' : 'AM'}`,
    signatoryName: letter.authorizedSignatory || INTENT_DEFAULTS.signatoryName,
    signatoryDesignation: letter.intentSignatoryDesignation || INTENT_DEFAULTS.signatoryDesignation,
  };
  // Only explicitly marked details are substituted; every other character is from the DOCX.
  return template.pages.map(page => page.map(text => text.replace(/\{\{(\w+)\}\}/g, (_,key:string) => values[key])));
}

export const getLetterOfIntentParagraphs = (letter: Letter, _companyName?: string) => getLetterOfIntentPages(letter).flat();
export const INTENT_FOOTER = template.footer;
export type IntentBlock = {kind:'paragraph';text:string;style:'body'|'title'|'subtitle'|'meta'|'recipient'|'subject'|'heading'|'signatory';marker?:string} | {kind:'table';rows:string[][]};

export function getLetterOfIntentBlocks(letter: Letter): IntentBlock[][] {
  return getLetterOfIntentPages(letter).map((page,pageIndex) => {
    const blocks: IntentBlock[] = [];
    for (let i=pageIndex===0?2:0;i<page.length;i++) {
      const text=page[i];
      if (pageIndex===0 && i===12) {
        blocks.push({kind:'table',rows:Array.from({length:8},(_,row)=>page.slice(12+row*2,14+row*2))}); i=27; continue;
      }
      const style = pageIndex===0 && i===2 ? 'title' : pageIndex===0 && i===3 ? 'subtitle' : pageIndex===0 && i===4 ? 'meta' : pageIndex===0 && i===5 ? 'recipient' : text.startsWith('Subject:') ? 'subject' : /^\d\. |^CANDIDATE ACCEPTANCE$/.test(text) ? 'heading' : text.startsWith('Authorised Signatory') ? 'signatory' : 'body';
      const marker = (pageIndex===0 && i>=29) || (pageIndex===1 && i<=1) ? '•' : pageIndex===1 && i>=4 && i<=7 ? `${i-3}.` : undefined;
      blocks.push({kind:'paragraph',text,style,marker});
    }
    return blocks;
  });
}
