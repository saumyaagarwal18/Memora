import { supabase } from './supabase';

export function generateShortId(): string {
  return Math.random().toString(36).substring(2, 8);
}

export async function uploadMediaFile(file: File): Promise<string> {
  const ext = file.name.split('.').pop() || 'bin';
  const fileName = `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;

  const { error } = await supabase.storage
    .from('museum-media')
    .upload(fileName, file, { upsert: false });

  if (error) throw error;

  const { data } = supabase.storage
    .from('museum-media')
    .getPublicUrl(fileName);

  return data.publicUrl;
}

export async function createShareableLink(museumData: unknown): Promise<string> {
  const id = generateShortId();

  const { error } = await supabase
    .from('museums')
    .insert([{ id, data: museumData }]);

  if (error) throw error;

  return `${window.location.origin}/?m=${id}`;
}

export async function loadSharedMuseum(id: string) {
  const { data, error } = await supabase
    .from('museums')
    .select('data')
    .eq('id', id)
    .single();

  if (error || !data) return null;
  return data.data;
}
export function buildMuseumShareUrl(museum: { id?: string; slug?: string }): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  return `${origin}/?museum=${museum.slug || museum.id || ''}`;
}