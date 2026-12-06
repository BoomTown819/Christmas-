'use client';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { AvatarPicker } from '@/components/auth/AvatarPicker';
import { PinField } from '@/components/auth/PinField';
import { doneSwitching, needsRemembering, rememberThisDevice, signOutForSwitch, switchToAccount } from '@/lib/device';
import { nameStatus, pinError, setPin } from '@/lib/pin';
import { supabaseBrowser } from '@/lib/supabase/client';

export function AddAccountForm({ parentId, parentName }: { parentId: string; parentName: string }) {
  const router = useRouter();
  const [name, setName] = useState('');
  const [pin, setPinValue] = useState('');
  const [avatar, setAvatar] = useState('elf');
  const [color, setColor] = useState('green');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const nm = name.trim();
    if (!nm) return setError('Add their name so family knows whose list this is.');
    const pe = pinError(pin);
    if (pe) return setError(pe);
    setBusy(true);
    const db = supabaseBrowser();

    // Still signed in as you: check the name, keep you on this phone, and get a family pass.
    const status = await nameStatus(nm);
    if (status === 'taken') { setBusy(false); return setError(`“${nm}” already has a list. Add a last initial, like “${nm} G.”`); }
    if (status === 'error') { setBusy(false); return setError('Couldn’t reach the server. Try again in a moment.'); }
    if (needsRemembering(parentId)) await rememberThisDevice(parentId);
    const { data: pass } = await db.rpc('make_family_pass');

    // Now make their account.
    await signOutForSwitch();
    const { data: made, error: e1 } = await db.auth.signInAnonymously({
      options: { data: { display_name: nm, avatar, avatar_color: color } },
    });
    if (e1 || !made.user) {
      await switchToAccount(parentId);
      setBusy(false);
      return setError('Couldn’t make the account. Try again in a moment.');
    }
    const pinProblem = await setPin(pin);
    if (typeof pass === 'string') await db.rpc('use_family_pass', { p_token: pass });
    if (!pinProblem) await rememberThisDevice(made.user.id);
    doneSwitching();
    router.replace(pinProblem ? '/profile?pin=retry#pin' : '/character?new=1');
    router.refresh();
  };

  return (
    <form className="form" onSubmit={submit} noValidate>
      <div className="maker-note" data-testid="maker-note">
        <span className="maker-label">Made by</span>
        <strong className="maker-name">{parentName} 🎅</strong>
        <span className="maker-cheese">So no peeking at what you’re getting! Santa’s watching, and so is this app. 👀</span>
      </div>
      <div className="field"><label htmlFor="aa-name">Their name</label>
        <input id="aa-name" value={name} maxLength={40} autoComplete="off" placeholder="e.g. Mia"
          onChange={(e) => { setName(e.target.value); setError(null); }} /></div>
      <PinField id="aa-pin" label="Choose a PIN for them" value={pin} onChange={(v) => { setPinValue(v); setError(null); }} autoComplete="new-password"
        hint="4 to 6 numbers. Pick one you’ll remember. On this phone you can switch to their account without it." />
      <div className="field"><span className="label">Pick their avatar</span>
        <AvatarPicker avatar={avatar} color={color} onChange={(a, c) => { setAvatar(a); setColor(c); }} /></div>
      {error && <p className="field-error" role="alert">{error}</p>}
      <button type="submit" className="btn btn-primary btn-lg" disabled={busy}>{busy ? 'Making their account…' : 'Make their account'}</button>
      <p className="field-note">Your own account stays saved on this phone. To get back to it, tap <strong>Switch to</strong> on the homepage.</p>
    </form>
  );
}
