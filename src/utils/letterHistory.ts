import type { Letter } from '../types';

export type LetterHistoryEntry = { id: string; batch: boolean; name: string; letters: Letter[] };

export function groupLetterHistory(letters: Letter[], search = ''): LetterHistoryEntry[] {
  const entries = new Map<string, LetterHistoryEntry>();
  for (const letter of [...letters].sort((a,b)=>(b.createdAt || b.issueDate).localeCompare(a.createdAt || a.issueDate))) {
    const id = letter.bulkGroupId ? `batch:${letter.bulkGroupId}` : `letter:${letter.id}`;
    const entry = entries.get(id);
    if (entry) entry.letters.push(letter);
    else entries.set(id, { id, batch: !!letter.bulkGroupId, name: letter.bulkGroupName || 'Bulk upload', letters: [letter] });
  }
  const query = search.trim().toLowerCase();
  return [...entries.values()].filter(entry => !query || (entry.batch && entry.name.toLowerCase().includes(query)) || entry.letters.some(letter =>
    [letter.candidateName,letter.employeeId,letter.referenceNo,letter.designation,letter.department].some(value=>value?.toLowerCase().includes(query))));
}
