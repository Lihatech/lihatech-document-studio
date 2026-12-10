import type { Letter } from '../types';

export function getLetterReference(letter: Letter): string {
  if (letter.referenceNo) return letter.referenceNo;
  if (letter.id.startsWith('temp')) return 'Assigned when saved';
  // Preserve the reference printed on older documents created before stored references.
  return `LT/HR/${new Date(letter.startDate || letter.issueDate || Date.now()).getFullYear()}/${letter.id.slice(-4).toUpperCase()}`;
}
