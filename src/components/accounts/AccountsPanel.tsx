'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { phoneAccounts, switchToAccount, type PhoneAccount } from '@/lib/device';

/**
 * Homepage: "Add new account" (for kids without a phone), and under it a bar of every
 * account on this phone (a parent and their kids). Tap a name to switch to it.
 */
export function AccountsPanel({ currentUid }: { currentUid: string }) {
  const [accounts, setAccounts] = useState<PhoneAccount[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    const load = () => setAccounts(phoneAccounts());
    load();
    const t = setTimeout(load, 1500);   // after this account is remembered
    return () => clearTimeout(t);
  }, [currentUid]);

  const go = async (a: PhoneAccount) => {
    if (a.uid === currentUid || busy) return;
    setBusy(a.uid); setMsg(null);
    if (await switchToAccount(a.uid)) { window.location.assign('/'); return; }
    setBusy(null);
    setMsg(`Couldn’t switch to ${a.name}. Log in with their name and PIN instead.`);
    setAccounts(phoneAccounts());
  };

  const showBar = accounts.length > 1 || (accounts.length === 1 && accounts[0].uid !== currentUid);

  return (
    <section className="accounts-panel" aria-label="Accounts on this phone">
      <div className="accounts-add">
        <Link href="/add-account" className="btn btn-festive">➕ Add new account</Link>
        <span className="accounts-help">For the little munchkins that aren’t ready for the poisonous screens of humanity</span>
      </div>
      {showBar && (
        <div className="accounts-switch">
          <span className="accounts-label">Switch account:</span>
          <div className="family-tabs accounts-tabs" role="tablist" aria-label="Accounts on this phone">
            {accounts.map((a) => {
              const on = a.uid === currentUid;
              return (
                <button key={a.uid} type="button" role="tab" aria-selected={on} disabled={!!busy && !on}
                  className={`fchip${on ? ' is-on' : ''}`} onClick={() => go(a)}>
                  {busy === a.uid ? 'Switching…' : on ? `${a.name} (you)` : a.name}
                </button>
              );
            })}
          </div>
        </div>
      )}
      {msg && <p className="field-error" role="alert">{msg}</p>}
    </section>
  );
}
