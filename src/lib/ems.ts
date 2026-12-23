import { supabase } from './supabase';

export type EmsSession = { role: 'admin' } | {
  role: 'employee' | 'intern'; person_id: string; person_code: string; full_name: string;
};

/** Call after Firebase Google sign-in in the separate EMS frontend. */
export async function loadEmsSession(): Promise<EmsSession> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase.rpc('ems_session');
  if (error) throw error;
  return data as EmsSession;
}
