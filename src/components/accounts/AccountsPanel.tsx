'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { phoneAccounts, switchToAccount, type PhoneAccount } from '@/lib/device';

/** Homepage: "Add new account" (for kids without a phone) and one-tap switching between accounts on this phone. */
export function AccountsPanel({ currentUid }: { currentUid: string }) {
  const [others, setOthers] = useState<PhoneAccount[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    const load = () => setOthers(phoneAccounts().filter((a) => a.uid !== currentUid));
    load();
    const t = setTimeout(load, 1500);   // after this account is remembered
    return () => clearTimeout(t);
  }, [currentUid]);

  const go = async (a: PhoneAccount) => {
    setBusy(a.uid); setMsg(null);
    if (await switchToAccount(a.uid)) { window.location.assign('/'); return; }
    setBusy(null);
    setMsg(`Couldn’t switch to ${a.name}. Log in with their name and PIN instead.`);
    setOthers(phoneAccounts().filter((x) => x.uid !== currentUid));
  };

  return (
    <section className="accounts-panel" aria-label="Accounts on this phone">
      {others.length > 0 && (
        <div className="accounts-switch">
          <span className="accounts-label">Accounts on this phone:</span>
          {others.map((a) => (
            <button key={a.uid} type="button" className="btn btn-ghost" disabled={!!busy} onClick={() => go(a)}>
              {busy === a.uid ? 'Switching…' : `🔄 Switch to ${a.name}`}
            </button>
          ))}
        </div>
      )}
      <Link href="/add-account" className="btn btn-festive">➕ Add new account</Link>
      <span className="accounts-help">For the little munchkins that aren’t ready for the poisonous screens of humanity</span>
      {msg && <p className="field-error" role="alert">{msg}</p>}
    </section>
  );
}
