import React from 'react';
import { Letter, CompanySettings } from '../../types';
import JobOfferLetterPDF from './JobOfferLetterPDF';
import InternshipOfferLetterPDF from './InternshipOfferLetterPDF';
import ExperienceLetterPDF from './ExperienceLetterPDF';
import LetterOfIntentPDF from './LetterOfIntentPDF';
import RelievingLetterPDF from './RelievingLetterPDF';
import { LETTER_CONTACT } from '../../utils/letterContact';

interface OfferLetterPDFProps {
  letter: Letter;
  settings: CompanySettings;
}

export default function OfferLetterPDF({ letter, settings }: OfferLetterPDFProps) {
  settings = { ...settings, ...LETTER_CONTACT, stampUrl: letter.includeStamp === false ? '' : settings.stampUrl, signatureUrl: letter.includeSignature === false ? '' : settings.signatureUrl };
  if (letter.letterType === 'Letter of Intent') return <LetterOfIntentPDF letter={letter} settings={settings}/>;
  if (letter.letterType === 'Job Offer') {
    return <JobOfferLetterPDF letter={letter} settings={settings} />;
  }
  if (letter.letterType === 'Internship Offer') {
    return <InternshipOfferLetterPDF letter={letter} settings={settings} />;
  }
  if (letter.letterType === 'Relieving Letter') {
    return <RelievingLetterPDF letter={letter} settings={settings} />;
  }
  // Experience certificates use the single-page letterhead.
  return <ExperienceLetterPDF letter={letter} settings={settings} />;
}
