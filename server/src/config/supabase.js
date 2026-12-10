
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config();

const supabaseUrl = process.env.SUPABASE_URL;

const publishableKey =
  process.env.SUPABASE_PUBLISHABLE_KEY ||
  process.env.SUPABASE_ANON_KEY;

const secretKey =
  process.env.SUPABASE_SECRET_KEY ||
  process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl) {
  throw new Error('Set SUPABASE_URL in server/.env.');
}

if (!publishableKey) {
  throw new Error(
    'Set SUPABASE_PUBLISHABLE_KEY (or legacy SUPABASE_ANON_KEY) in server/.env.'
  );
}

if (!secretKey) {
  throw new Error(
    'Set SUPABASE_SECRET_KEY (or legacy SUPABASE_SERVICE_ROLE_KEY) in server/.env.'
  );
}

if (publishableKey === secretKey) {
  throw new Error(
    'SUPABASE_PUBLISHABLE_KEY and the server secret key must be different credentials.'
  );
}

const authOptions = {
  persistSession: false,
  autoRefreshToken: false,
};

export const supabaseAdmin = createClient(supabaseUrl, secretKey, {
  auth: authOptions,
});

// Legacy B6 services use this server-side client for database access.
export const supabase = supabaseAdmin;

export const createAuthClient = () =>
  createClient(supabaseUrl, publishableKey, { auth: authOptions });
