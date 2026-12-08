import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config();

const supabaseUrl = process.env.SUPABASE_URL;
const secretKey = process.env.SUPABASE_SECRET_KEY;
const publishableKey =
  process.env.SUPABASE_PUBLISHABLE_KEY ||
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  secretKey;

if (!supabaseUrl || !secretKey) {
  throw new Error('Set SUPABASE_URL and SUPABASE_SECRET_KEY in server/.env.');
}

const authOptions = { persistSession: false, autoRefreshToken: false };

export const supabase = createClient(supabaseUrl, publishableKey, { auth: authOptions });
export const supabaseAdmin = createClient(supabaseUrl, secretKey, { auth: authOptions });

export const createAuthClient = () => createClient(supabaseUrl, publishableKey, { auth: authOptions });
