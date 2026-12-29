import { supabaseBrowser } from './supabase/client';

/**
 * "Remember this phone". After signing in, this device keeps its own long random key
 * (in localStorage). The key never changes, so unlike the normal sign-in it can't go
 * stale when a phone closes the app. If the normal sign-in is lost, the key gets a
 * fresh one. Logging out forgets the key on this device.
 *
 * A phone can also remember several accounts (a parent and their kids), so it can
 * switch between them with one tap.
 */
const KEY = 'our-christmas:device';
const ACCOUNTS = 'our-christmas:accounts';
const SWITCHING = 'our-christmas:switching';
type Saved = { uid: string; key: string };
export type PhoneAccount = { uid: string; key: string; name: string };

function read<T>(k: string, fallback: T): T {
  try { return (JSON.parse(localStorage.getItem(k) || 'null') as T) ?? fallback; } catch { return fallback; }
}
function write(k: string, v: unknown) {
  try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage blocked */ }
}

export function savedDevice(): Saved | null {
  const v = read<Saved | null>(KEY, null);
  return v && typeof v.key === 'string' && typeof v.uid === 'string' ? v : null;
}

/** Every account this phone remembers. */
export function phoneAccounts(): PhoneAccount[] {
  const list = read<PhoneAccount[]>(ACCOUNTS, []);
  return Array.isArray(list) ? list.filter((a) => a && typeof a.uid === 'string' && typeof a.key === 'string') : [];
}

/** True while we're deliberately switching accounts (so nothing signs the old one back in). */
export function isSwitching(): boolean {
  try { return Number(sessionStorage.getItem(SWITCHING) || 0) > Date.now(); } catch { return false; }
}
function setSwitching(on: boolean) {
  try { if (on) sessionStorage.setItem(SWITCHING, String(Date.now() + 60_000)); else sessionStorage.removeItem(SWITCHING); } catch { /* */ }
}

/** Make (or replace) this device's key for the signed-in person. */
export async function rememberThisDevice(uid: string): Promise<void> {
  const db = supabaseBrowser();
  const [{ data, error }, { data: prof }] = await Promise.all([
    db.rpc('remember_device'),
    db.from('profiles').select('display_name').eq('id', uid).maybeSingle(),
  ]);
  if (error || typeof data !== 'string') return;
  write(KEY, { uid, key: data });
  const name = (prof as { display_name?: string } | null)?.display_name || 'Me';
  write(ACCOUNTS, [...phoneAccounts().filter((a) => a.uid !== uid), { uid, key: data, name }]);
}

/** Does this phone remember the signed-in account under its current name? */
export function needsRemembering(uid: string): boolean {
  const saved = savedDevice();
  return !saved || saved.uid !== uid || !phoneAccounts().some((a) => a.uid === uid);
}

async function loginWithKey(key: string): Promise<'ok' | 'bad' | 'error'> {
  const db = supabaseBrowser();
  const { data, error } = await db.rpc('device_login', { p_key: key });
  if (error) return 'error';
  if (!data?.ok) return 'bad';
  const { error: e2 } = await db.auth.signInWithPassword({ email: data.email, password: data.password });
  return e2 ? 'error' : 'ok';
}

/** Use this device's key to sign back in. True if it worked. */
export async function signInWithDevice(): Promise<boolean> {
  const saved = savedDevice();
  if (!saved) return false;
  const r = await loginWithKey(saved.key);
  if (r === 'bad') forgetThisDevice(false);
  return r === 'ok';
}

/** Sign out of this phone only, without the app signing the same account straight back in. */
export async function signOutForSwitch(): Promise<void> {
  setSwitching(true);
  try { localStorage.removeItem(KEY); } catch { /* */ }
  await supabaseBrowser().auth.signOut({ scope: 'local' });
}

/** Switch to another account this phone remembers. True if it worked. */
export async function switchToAccount(uid: string): Promise<boolean> {
  const acct = phoneAccounts().find((a) => a.uid === uid);
  if (!acct) return false;
  const back = savedDevice();
  await signOutForSwitch();
  const r = await loginWithKey(acct.key);
  if (r === 'ok') { write(KEY, { uid: acct.uid, key: acct.key }); setSwitching(false); return true; }
  if (r === 'bad') write(ACCOUNTS, phoneAccounts().filter((a) => a.uid !== uid));
  if (back) { write(KEY, back); await loginWithKey(back.key); }   // couldn't switch: stay as before
  setSwitching(false);
  return false;
}

export function doneSwitching() { setSwitching(false); }

/** On log out: this device stops signing in by itself (for this account). */
export function forgetThisDevice(alsoOnServer = true): void {
  const saved = savedDevice();
  try { localStorage.removeItem(KEY); } catch { /* */ }
  if (saved) write(ACCOUNTS, phoneAccounts().filter((a) => a.uid !== saved.uid));
  if (saved && alsoOnServer) void supabaseBrowser().rpc('forget_device', { p_key: saved.key });
}

/** Take an account off this phone's list (the account itself stays). */
export function removeFromPhone(uid: string): void {
  const acct = phoneAccounts().find((a) => a.uid === uid);
  write(ACCOUNTS, phoneAccounts().filter((a) => a.uid !== uid));
  if (acct) void supabaseBrowser().rpc('forget_device', { p_key: acct.key });
}

/** Delete an account that lives on this phone, for good (not the one you're in). */
export async function deletePhoneAccount(uid: string): Promise<{ ok: boolean; message?: string }> {
  const acct = phoneAccounts().find((a) => a.uid === uid);
  if (!acct) return { ok: false, message: 'That account isn’t on this phone anymore.' };
  const { data, error } = await supabaseBrowser().rpc('delete_phone_account', { p_key: acct.key });
  if (error) return { ok: false, message: 'Couldn’t reach the server. Try again in a moment.' };
  if (data?.ok || data?.message === 'That account isn’t on this phone anymore.') {
    write(ACCOUNTS, phoneAccounts().filter((a) => a.uid !== uid));
  }
  return { ok: !!data?.ok, message: data?.message };
}
