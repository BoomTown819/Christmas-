'use client';
import { useState, type FormEvent } from 'react';
import { PinField, PIN_HINT } from '@/components/PinField';
import { nameStatus, pinError, setPin, signInWithNamePin } from '@/lib/pin';
import { supabaseBrowser } from '@/lib/supabase/client';

export function StartForm() {
  const [name, setName] = useState('');
  const [pin, setPinValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [taken, setTaken] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const go = () => { window.location.assign('/my-list'); };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const nm = name.trim();
    if (!nm) return setError('Add your name so everyone knows whose birthday it is.');
    const pe = pinError(pin);
    if (pe) return setError(pe);
    setBusy(true);
    const status = await nameStatus(nm);
    if (status === 'error') { setBusy(false); return setError('Couldn’t reach the server. Try again in a moment.'); }
    if (status === 'taken') {
      const r = await signInWithNamePin(nm, pin);
      if (r.ok) return go();
      setBusy(false); setTaken(nm);
      return setError(r.message);
    }
    const db = supabaseBrowser();
    const { error: e1 } = await db.auth.signInAnonymously({ options: { data: { display_name: nm, avatar: 'gift', avatar_color: 'berry' } } });
    if (e1) { setBusy(false); return setError('Couldn’t make your list right now. Try again in a moment.'); }
    const problem = await setPin(pin);
    if (problem) { setBusy(false); return setError(problem); }
    go();
  };

  return (
    <form className="form" onSubmit={submit} noValidate>
      <div className="field"><label htmlFor="st-name">Your name</label>
        <input id="st-name" value={name} maxLength={40} autoComplete="given-name" placeholder="e.g. Sonny"
          onChange={(e) => { setName(e.target.value); setTaken(null); setError(null); }} /></div>
      <PinField id="st-pin" label="Your PIN" value={pin} onChange={(v) => { setPinValue(v); setError(null); }} autoComplete="new-password" hint={PIN_HINT} />
      {taken && (
        <div className="notice" role="status">
          <strong>“{taken}” already has an account.</strong>
          <span className="muted">If it’s you, type your PIN above. If it’s someone else, add a last initial, like “{taken} G.”</span>
        </div>
      )}
      {error && <p className="field-error" role="alert">{error}</p>}
      <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={busy}>{busy ? 'One moment…' : taken ? 'Get back into my list' : '🎉 Start my birthday list'}</button>
      <p className="field-note">No email needed. On another phone, type the same name and PIN.</p>
    </form>
  );
}
