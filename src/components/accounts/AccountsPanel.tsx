'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Modal } from '@/components/Modal';
import { deletePhoneAccount, phoneAccounts, removeFromPhone, switchToAccount, type PhoneAccount } from '@/lib/device';

/**
 * Homepage: "Add new account" (for kids without a phone), and under it a bar of every
 * account on this phone (a parent and their kids). Tap a name to switch to it.
 */
export function AccountsPanel({ currentUid }: { currentUid: string }) {
  const [accounts, setAccounts] = useState<PhoneAccount[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [removing, setRemoving] = useState(false);            // "Delete an account" mode
  const [picked, setPicked] = useState<PhoneAccount | null>(null);
  const [working, setWorking] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    const load = () => setAccounts(phoneAccounts());
    load();
    const t = setTimeout(load, 1500);   // after this account is remembered
    return () => clearTimeout(t);
  }, [currentUid]);

  const close = () => { setPicked(null); setProblem(null); setWorking(false); };
  const deleteForGood = async () => {
    if (!picked) return;
    setWorking(true); setProblem(null);
    const r = await deletePhoneAccount(picked.uid);
    setWorking(false);
    if (!r.ok) { setProblem(r.message ?? 'Couldn’t delete that account.'); return; }
    window.location.assign('/');   // fresh homepage: they're gone from the family too
  };
  const justRemove = () => {
    if (!picked) return;
    removeFromPhone(picked.uid);
    setMsg(`${picked.name} was taken off this phone.`);
    close();
    const left = phoneAccounts();
    setAccounts(left);
    if (left.filter((a) => a.uid !== currentUid).length === 0) setRemoving(false);
  };

  const go = async (a: PhoneAccount) => {
    if (a.uid === currentUid || busy) return;
    if (removing) { setPicked(a); return; }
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
                  {busy === a.uid ? 'Switching…' : on ? `${a.name} (you)` : removing ? `🗑 ${a.name}` : a.name}
                </button>
              );
            })}
          </div>
          <button type="button" className={`btn btn-sm ${removing ? 'btn-primary' : 'btn-ghost'} accounts-remove-toggle`} onClick={() => { setRemoving(!removing); setMsg(null); }}>
            {removing ? 'Done' : '🗑 Delete an account'}
          </button>
          {removing && <span className="accounts-help">Tap the account you want to delete. You can’t delete the one you’re in.</span>}
        </div>
      )}
      {msg && <p className="field-note" role="status">{msg}</p>}
      <Modal open={Boolean(picked)} onClose={close} title={`Delete ${picked?.name ?? ''}’s account?`} size="sm"
        footer={<>
          <button type="button" className="btn btn-ghost" data-autofocus onClick={close} disabled={working}>Cancel</button>
          <button type="button" className="btn btn-ghost" onClick={justRemove} disabled={working}>Just take off this phone</button>
          <button type="button" className="btn btn-danger" onClick={deleteForGood} disabled={working}>{working ? 'Deleting…' : 'Delete for good'}</button>
        </>}>
        <p className="confirm-msg">
          <strong>Delete for good</strong> removes {picked?.name ?? 'their'}’s account, wishlist and character, and takes them out of every family. Any gifts they claimed go back to unclaimed. This can’t be undone.
        </p>
        <p className="confirm-msg"><strong>Just take off this phone</strong> keeps the account. It only disappears from this phone’s list.</p>
        {problem && <p className="field-error" role="alert">{problem}</p>}
      </Modal>
    </section>
  );
}
