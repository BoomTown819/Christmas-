'use client';
import { useEffect, useState } from 'react';
import { GiftEditor, type GiftValues } from './GiftEditor';
import { StarRating } from '@/components/StarRating';
import { countdownLine, prettyDate } from '@/lib/birthday';
import { formatUSD } from '@/lib/money';
import { supabaseBrowser } from '@/lib/supabase/client';

export interface BdayList { id: string; slug: string; title: string; birthday: string | null; turning: number | null; note: string }
export interface Gift extends GiftValues { id: string; position: number; created_at: string }

export function BirthdayListApp({ list: start, gifts: startGifts, myName }: { list: BdayList; gifts: Gift[]; myName: string }) {
  const db = supabaseBrowser();
  const [list, setList] = useState(start);
  const [gifts, setGifts] = useState(startGifts);
  const [editing, setEditing] = useState<Gift | 'new' | null>(null);
  const [details, setDetails] = useState(!start.birthday);
  const [toast, setToast] = useState<string | null>(null);
  const [origin, setOrigin] = useState('');
  const link = `${origin}/birthday/b/${list.slug}`;

  useEffect(() => {
    setOrigin(window.location.origin);
    // This phone belongs to the birthday person: their own link shows the "no peeking" screen here.
    try { localStorage.setItem(`bday:mine:${list.slug}`, '1'); } catch { /* */ }
  }, [list.slug]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 2600); return () => clearTimeout(t); }, [toast]);

  const sorted = [...gifts].sort((a, b) => b.rating - a.rating || a.position - b.position);

  const save = async (v: GiftValues): Promise<string | null> => {
    if (editing === 'new') {
      const { data, error } = await db.from('bday_items').insert({ ...v, list_id: list.id, position: gifts.length }).select().single();
      if (error || !data) return 'Couldn’t save that gift. Try again.';
      setGifts((g) => [...g, data as Gift]);
      setToast('🎁 Added to your list!');
    } else if (editing) {
      const { data, error } = await db.from('bday_items').update({ ...v, updated_at: new Date().toISOString() }).eq('id', editing.id).select().single();
      if (error || !data) return 'Couldn’t save your changes. Try again.';
      setGifts((g) => g.map((x) => (x.id === editing.id ? (data as Gift) : x)));
      setToast('Saved ✨');
    }
    setEditing(null);
    return null;
  };

  const remove = async (g: Gift) => {
    if (!window.confirm(`Take “${g.name}” off your list?`)) return;
    const { error } = await db.from('bday_items').delete().eq('id', g.id);
    if (error) return setToast('Couldn’t remove it. Try again.');
    setGifts((all) => all.filter((x) => x.id !== g.id));
    setToast('Removed from your list');
  };

  const share = async () => {
    const text = `🎂 Here’s my birthday wishlist! Tap “I’ll get this” on a gift so nobody doubles up. (I can’t see who picks what!)`;
    if (navigator.share) {
      try { await navigator.share({ title: list.title, text, url: link }); return; } catch { /* closed */ }
    }
    copy();
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(link); setToast('📋 Link copied! Paste it in a text or email.'); }
    catch { setToast('Press and hold the link to copy it.'); }
  };


  return (
    <>
      <main className="bd-wrap">
        <section className="bd-banner">
          <h1>{list.title || `${myName}’s Birthday`}</h1>
          <p className="bd-banner-count">{countdownLine(myName, list.birthday, list.turning)}</p>
          {list.birthday && <p className="bd-banner-note">🗓 {prettyDate(list.birthday)}{list.note ? ` · ${list.note}` : ''}</p>}
          <span className="bd-banner-cake" aria-hidden="true">🎂</span>
        </section>

        {details ? (
          <DetailsForm list={list} myName={myName} onSaved={(l) => { setList(l); setDetails(false); setToast('Birthday details saved 🎉'); }} onCancel={list.birthday ? () => setDetails(false) : undefined} />
        ) : (
          <div style={{ marginBottom: 18 }}><button type="button" className="bd-btn bd-btn-ghost bd-btn-sm" onClick={() => setDetails(true)}>✏️ Edit birthday details</button></div>
        )}

        <section className="bd-card bd-panel" aria-labelledby="share-h">
          <h2 id="share-h">📤 Send your list</h2>
          <p className="bd-muted" style={{ marginTop: 0 }}>Send this link to everyone you want. They don’t need an account.</p>
          <div className="bd-share-link">
            <input readOnly value={origin ? link : ''} aria-label="Your list’s link" onFocus={(e) => e.currentTarget.select()} />
          </div>
          <div className="bd-share-actions">
            <button type="button" className="bd-btn bd-btn-primary" onClick={share}>📤 Send my list</button>
            <button type="button" className="bd-btn bd-btn-ghost" onClick={copy}>📋 Copy link</button>
            <a className="bd-btn bd-btn-ghost" href={origin ? `/birthday/b/${list.slug}?preview=1` : '#'} target="_blank" rel="noreferrer">👀 See what guests see</a>
          </div>
          <p className="bd-promise" style={{ marginTop: 14, marginBottom: 0 }}>🤫 You’ll never see who claimed what. Every gift stays a surprise.</p>
        </section>

        <div className="bd-list-head">
          <h2>My wishlist {gifts.length > 0 && <span className="bd-muted" style={{ fontSize: '1.1rem' }}>({gifts.length})</span>}</h2>
          <button type="button" className="bd-btn bd-btn-sun bd-btn-lg" onClick={() => setEditing('new')}>➕ Add a gift</button>
        </div>

        {gifts.length === 0 ? (
          <div className="bd-card bd-empty">
            <div className="bd-empty-emoji">🎁</div>
            <h3 style={{ fontSize: '1.5rem', margin: '8px 0' }}>Your list is empty</h3>
            <p className="bd-muted">Paste a link from any store and we’ll fill in the rest.</p>
            <button type="button" className="bd-btn bd-btn-primary bd-btn-lg" onClick={() => setEditing('new')}>➕ Add my first gift</button>
          </div>
        ) : (
          <div className="bd-gifts">
            {sorted.map((g) => (
              <article key={g.id} className="bd-card bd-gift">
                <div className="bd-gift-pic">{g.image_url ? <img src={g.image_url} alt="" referrerPolicy="no-referrer" loading="lazy" /> : <span className="bd-no-pic">🎁</span>}</div>
                <div className="bd-gift-body">
                  <div className="bd-gift-name">{g.name}</div>
                  <div className="bd-gift-meta">
                    {g.price_cents != null && <span className="bd-price">{formatUSD(g.price_cents)}</span>}
                    <StarRating value={Number(g.rating)} size="sm" />
                  </div>
                  {g.store && <span className="bd-store">from {g.store}</span>}
                  {g.description && <p className="bd-gift-desc">{g.description}</p>}
                  <div className="bd-gift-actions">
                    <button type="button" className="bd-btn bd-btn-ghost bd-btn-sm" onClick={() => setEditing(g)}>✏️ Edit</button>
                    <button type="button" className="bd-btn bd-btn-danger bd-btn-sm" onClick={() => remove(g)}>🗑 Remove</button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>
      {editing && <GiftEditor initial={editing === 'new' ? null : { ...editing, rating: Number(editing.rating) }} onSave={save} onClose={() => setEditing(null)} />}
      {toast && <div className="bd-toast" role="status">{toast}</div>}
    </>
  );
}

function DetailsForm({ list, myName, onSaved, onCancel }: { list: BdayList; myName: string; onSaved: (l: BdayList) => void; onCancel?: () => void }) {
  const [title, setTitle] = useState(list.title || `${myName}’s Birthday`);
  const [date, setDate] = useState(list.birthday ?? '');
  const [turning, setTurning] = useState(list.turning ? String(list.turning) : '');
  const [note, setNote] = useState(list.note ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const save = async () => {
    setError(null);
    const t = turning.trim() ? Number(turning) : null;
    if (t !== null && (!Number.isInteger(t) || t < 1 || t > 130)) return setError('“Turning” should be a whole number, like 30.');
    setBusy(true);
    const { data, error: e } = await supabaseBrowser().from('bday_lists')
      .update({ title: title.trim().slice(0, 80), birthday: date || null, turning: t, note: note.trim().slice(0, 300), updated_at: new Date().toISOString() })
      .eq('id', list.id).select().single();
    setBusy(false);
    if (e || !data) return setError('Couldn’t save. Try again.');
    onSaved(data as BdayList);
  };
  return (
    <section className="bd-card bd-panel" aria-labelledby="det-h">
      <h2 id="det-h">🎈 Your birthday</h2>
      <div className="bd-form">
        <div className="bd-field"><label htmlFor="d-title">List name</label>
          <input id="d-title" value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} /></div>
        <div className="bd-row2">
          <div className="bd-field"><label htmlFor="d-date">Birthday</label>
            <input id="d-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>
          <div className="bd-field"><label htmlFor="d-turn">Turning (optional)</label>
            <input id="d-turn" value={turning} inputMode="numeric" maxLength={3} placeholder="e.g. 30" onChange={(e) => setTurning(e.target.value.replace(/\D/g, ''))} /></div>
        </div>
        <div className="bd-field"><label htmlFor="d-note">A note for your guests (optional)</label>
          <input id="d-note" value={note} maxLength={300} placeholder="e.g. Party at my place, 6pm!" onChange={(e) => setNote(e.target.value)} /></div>
        {error && <p className="bd-field-error" role="alert">{error}</p>}
        <div className="bd-share-actions" style={{ marginTop: 0 }}>
          <button type="button" className="bd-btn bd-btn-primary" disabled={busy} onClick={save}>{busy ? 'Saving…' : '💾 Save birthday details'}</button>
          {onCancel && <button type="button" className="bd-btn bd-btn-ghost" onClick={onCancel}>Cancel</button>}
        </div>
      </div>
    </section>
  );
}
