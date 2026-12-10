import type { Letter } from '../types';

export const LETTER_TYPES: { type: Letter['letterType']; slug: string; description: string }[] = [
  { type: 'Internship Offer', slug: 'internship', description: 'Internship terms, duration and stipend.' },
  { type: 'Job Offer', slug: 'job-offer', description: 'Employment offers and salary packages.' },
  { type: 'Letter of Intent', slug: 'intent', description: 'Internship intent, acceptance and required documents.' },
  { type: 'Experience Certificate', slug: 'experience', description: 'Confirm a person’s role and service period.' },
  { type: 'Relieving Letter', slug: 'relieving', description: 'Formal release at the end of employment.' },
];
export const letterTypeFromPath = (path: string) => LETTER_TYPES.find(item => item.slug === path.split('/')[3])?.type;
export const letterHistoryPath = (type?: Letter['letterType']) => {
  const item = LETTER_TYPES.find(item => item.type === type);
  return item ? `/letter/old/${item.slug}` : '/letter/old';
};
