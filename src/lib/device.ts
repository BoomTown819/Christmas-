import { supabaseBrowser } from './supabase/client';

/**
 * "Remember this phone". After signing in, this device keeps its own long random key
 * (in localStorage). The key never changes, so unlike the normal sign-in it can't go
 * stale when a phone closes the app. If the normal sign-in is lost, the key gets a
 * fresh one. Logging out forgets the key on this device.
 */
const KEY = 'our-christmas:device';
type Saved = { uid: string; key: string };

export function savedDevice(): Saved | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || 'null') as Saved | null;
    return v && typeof v.key === 'string' && typeof v.uid === 'string' ? v : null;
  } catch { return null; }
}

/** Make (or replace) this device's key for the signed-in person. */
export async function rememberThisDevice(uid: string): Promise<void> {
  const { data, error } = await supabaseBrowser().rpc('remember_device');
  if (error || typeof data !== 'string') return;
  try { localStorage.setItem(KEY, JSON.stringify({ uid, key: data })); } catch { /* storage blocked */ }
}

/** Use this device's key to sign back in. True if it worked. */
export async function signInWithDevice(): Promise<boolean> {
  const saved = savedDevice();
  if (!saved) return false;
  const db = supabaseBrowser();
  const { data, error } = await db.rpc('device_login', { p_key: saved.key });
  if (error) return false;
  if (!data?.ok) { forgetThisDevice(false); return false; }   // key no longer valid
  const { error: e2 } = await db.auth.signInWithPassword({ email: data.email, password: data.password });
  return !e2;
}

/** On log out: this device stops signing in by itself. */
export function forgetThisDevice(alsoOnServer = true): void {
  const saved = savedDevice();
  try { localStorage.removeItem(KEY); } catch { /* */ }
  if (saved && alsoOnServer) void supabaseBrowser().rpc('forget_device', { p_key: saved.key });
}
