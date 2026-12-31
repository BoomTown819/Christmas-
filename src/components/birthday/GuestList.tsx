'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { StarRating } from '@/components/StarRating';
import { countdownLine, prettyDate } from '@/lib/birthday';
import { formatUSD } from '@/lib/money';
import { supabaseBrowser } from '@/lib/supabase/client';

export interface PublicGift { id: string; name: string; url: string; price_cents: number | null; image_url: string; description: string; store: string; rating: number }
export interface PublicList {
  list: { slug: string; title: string; birthday: string | null; turning: number | null; note: string; owner_name: string };
  is_owner: boolean;
  items: PublicGift[];
}
type Claim = { item_id: string; claimer_name: string; is_mine: boolean };

const TOKEN_KEY = 'bday:guest-token';
const NAME_KEY = 'bday:guest-name';
function guestToken(): string {
  try {
    let t = localStorage.getItem(TOKEN_KEY);
    if (!t || t.length < 20) {
      const b = new Uint8Array(24); crypto.getRandomValues(b);
      t = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
      localStorage.setItem(TOKEN_KEY, t);
    }
    return t;
  } catch { return ''; }
}

export function GuestList({ data, slug, preview }: { data: PublicList; slug: string; preview: boolean }) {
  const db = supabaseBrowser();
  const { list, items } = data;
  const who = list.owner_name;
  const [mineDevice, setMineDevice] = useState(false);
  const [claims, setClaims] = useState<Record<string, Claim>>({});
  const [asking, setAsking] = useState<PublicGift | null>(null);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try { setMineDevice(localStorage.getItem(`bday:mine:${slug}`) === '1'); setName(localStorage.getItem(NAME_KEY) ?? ''); } catch { /* */ }
    setReady(true);
  }, [slug]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 2800); return () => clearTimeout(t); }, [toast]);

  const ownerView = data.is_owner || mineDevice;

  const loadClaims = useCallback(async () => {
    if (preview) return;
    const { data: rows } = await db.rpc('bday_claims_for', { p_slug: slug, p_tokens: [guestToken()] });
    const map: Record<string, Claim> = {};
    for (const r of (rows ?? []) as Claim[]) map[r.item_id] = r;
    setClaims(map);
  }, [db, slug, preview]);

  useEffect(() => { if (ready && !ownerView) void loadClaims(); }, [ready, ownerView, loadClaims]);

  if (ready && ownerView && !preview) return <NopeScreen who={who} slug={slug} />;

  const claim = async (g: PublicGift, as: string) => {
    const nm = as.trim();
    if (!nm) return;
    setBusy(g.id);
    try { localStorage.setItem(NAME_KEY, nm); } catch { /* */ }
    const { error } = await db.rpc('bday_claim', { p_slug: slug, p_item_id: g.id, p_name: nm, p_token: guestToken() });
    setBusy(null); setAsking(null);
    if (error) { setToast(error.message.includes('just claimed') ? 'Oops, someone just claimed that one!' : error.message); }
    else setToast(`🎉 It’s yours! Only you and other guests can see that you’re getting it.`);
    void loadClaims();
  };
  const unclaim = async (g: PublicGift) => {
    setBusy(g.id);
    const { error } = await db.rpc('bday_unclaim', { p_slug: slug, p_item_id: g.id, p_token: guestToken() });
    setBusy(null);
    setToast(error ? 'Couldn’t undo that. Try again.' : 'Okay, it’s back up for grabs.');
    void loadClaims();
  };

  const open = items.filter((g) => !claims[g.id]).length;

  return (
    <>
      <main className="bd-wrap">
        {preview && <p className="bd-promise" style={{ marginTop: 16 }}>👀 Preview: this is what your guests see. Who claimed what stays hidden from you.</p>}
        <section className="bd-banner">
          <h1>{list.title || `${who}’s Birthday`}</h1>
          <p className="bd-banner-count">{countdownLine(who, list.birthday, list.turning)}</p>
          {(list.birthday || list.note) && <p className="bd-banner-note">{list.birthday ? `🗓 ${prettyDate(list.birthday)}` : ''}{list.birthday && list.note ? ' · ' : ''}{list.note}</p>}
          <span className="bd-banner-cake" aria-hidden="true">🎁</span>
        </section>
        <p className="bd-promise">🤫 Tap <strong>“I’ll get this”</strong> so nobody doubles up. {who} can’t see who’s getting what.</p>
        <div className="bd-list-head">
          <h2>{who}’s wishlist</h2>
          {!preview && items.length > 0 && <span className="bd-muted" style={{ fontWeight: 600 }}>{open} of {items.length} still up for grabs</span>}
        </div>
        {items.length === 0 ? (
          <div className="bd-card bd-empty"><div className="bd-empty-emoji">🎈</div><h3 style={{ fontSize: '1.4rem' }}>{who} hasn’t added any gifts yet</h3><p className="bd-muted">Check back soon!</p></div>
        ) : (
          <div className="bd-gifts">
            {items.map((g) => {
              const c = claims[g.id];
              return (
                <article key={g.id} className={`bd-card bd-gift${c && !c.is_mine ? ' bd-is-taken' : ''}`}>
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
                      {g.url && <a className="bd-btn bd-btn-ghost bd-btn-sm" href={g.url} target="_blank" rel="noopener noreferrer nofollow">🛍 View in store</a>}
                      {preview ? null : !c ? (
                        <button type="button" className="bd-btn bd-btn-primary bd-btn-sm" disabled={busy === g.id}
                          onClick={() => (name ? setAsking(g) : setAsking(g))}>{busy === g.id ? 'One sec…' : '🎁 I’ll get this'}</button>
                      ) : c.is_mine ? (
                        <>
                          <span className="bd-taken-tag bd-mine-tag">✅ You’re getting this!</span>
                          <button type="button" className="bd-btn bd-btn-ghost bd-btn-sm" disabled={busy === g.id} onClick={() => unclaim(g)}>Undo</button>
                        </>
                      ) : (
                        <span className="bd-taken-tag">🎁 {c.claimer_name} is getting this</span>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
        <p className="bd-foot">Want your own birthday list? <Link href="/birthday">Make one free 🎂</Link></p>
      </main>

      {asking && (
        <div className="bd-modal-back" role="presentation" onClick={(e) => { if (e.target === e.currentTarget) setAsking(null); }}>
          <form className="bd-modal" role="dialog" aria-modal="true" aria-labelledby="ask-h" onSubmit={(e) => { e.preventDefault(); void claim(asking, name); }}>
            <h2 id="ask-h">You’re getting “{asking.name}”? 🎉</h2>
            <div className="bd-field"><label htmlFor="g-name">Your name</label>
              <input id="g-name" value={name} maxLength={40} autoFocus autoComplete="name" placeholder="e.g. Aunt Gail" onChange={(e) => setName(e.target.value)} /></div>
            <p className="bd-field-note" style={{ marginTop: 8 }}>Other guests will see your name on it so nobody doubles up. {who} won’t.</p>
            <div className="bd-modal-foot">
              <button type="button" className="bd-btn bd-btn-ghost" onClick={() => setAsking(null)}>Cancel</button>
              <button type="submit" className="bd-btn bd-btn-primary" disabled={!name.trim() || busy === asking.id}>{busy === asking.id ? 'Claiming…' : '🎁 Yes, I’ll get it'}</button>
            </div>
          </form>
        </div>
      )}
      {toast && <div className="bd-toast" role="status">{toast}</div>}
    </>
  );
}

function NopeScreen({ who, slug }: { who: string; slug: string }) {
  return (
    <>
      <main className="bd-nope">
        <div className="bd-card">
          <div className="bd-nope-emoji">🙈🎂🙅</div>
          <h1>No, no, no. Nope!</h1>
          <p><strong>We’re not letting you ruin your own surprise, {who}.</strong></p>
          <p className="bd-muted">This is the page your guests see, with who’s getting what. Since it’s your birthday, that part stays secret.</p>
          <div className="bd-share-actions" style={{ justifyContent: 'center' }}>
            <Link href="/birthday" className="bd-btn bd-btn-primary bd-btn-lg">🎈 Back to my list</Link>
            <Link href={`/birthday/b/${slug}?preview=1`} className="bd-btn bd-btn-ghost">👀 Preview without claims</Link>
          </div>
        </div>
      </main>
    </>
  );
}
