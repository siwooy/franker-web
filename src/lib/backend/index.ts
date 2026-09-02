import { createLocalBackend } from './local';
import { createSupabaseBackend } from './supabase';
import type { Backend } from './types';

export type { Backend, BackendMode, FilePurpose, ImportSummary, SignUpInput } from './types';

/* The deploy writes VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY into
   .env.production next to the server it built against. Without them — a dev
   server, a build on a box whose stack is not up yet — everything stays on
   the device, exactly as before there was a server. */
const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim();
const key = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();

export const backend: Backend = url && key ? createSupabaseBackend(url, key) : createLocalBackend();
