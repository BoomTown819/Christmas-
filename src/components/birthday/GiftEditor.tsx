'use client';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { StarRating } from '@/components/StarRating';
import { centsToInput, parsePrice } from '@/lib/money';
import { lookupProduct, uploadItemImage } from '@/lib/productClient';

export interface GiftValues {
  name: string; url: string; price_cents: number | null; image_url: string; description: string; store: string; rating: number;
}
const EMPTY: GiftValues = { name: '', url: '', price_cents: null, image_url: '', description: '', store: '', rating: 3 };
const looksLikeLink = (s: string) => /^https?:\/\/\S+\.\S+/i.test(s.trim()) || /^[\w-]+(\.[\w-]+)+\/\S*/.test(s.trim());
/** Pasted share text like "Check this out! https://a.co/d/xyz" -> just the link. */
const linkFrom = (s: string) => (/\s/.test(s.trim()) ? s.match(/https?:\/\/\S+/i)?.[0]?.replace(/[)\].,!]+$/, '') ?? s : s).trim();
const isPic = (s: string) => /^https?:\/\//i.test(s.trim()) || s.startsWith('/api/item-image/');

/** Add or edit a gift. Paste a store link and the picture, name, price and description fill in by themselves. */
export function GiftEditor({ initial, onSave, onClose }: {
  initial?: GiftValues | null; onSave: (v: GiftValues) => Promise<string | null>; onClose: () => void;
}) {
  const start = initial ?? EMPTY;
  const [url, setUrl] = useState(start.url);
  const [name, setName] = useState(start.name);
  const [price, setPrice] = useState(start.price_cents != null ? centsToInput(start.price_cents) : '');
  const [image, setImage] = useState(start.image_url);
  const [desc, setDesc] = useState(start.description);
  const [store, setStore] = useState(start.store);
  const [rating, setRating] = useState(start.rating);
  const [finding, setFinding] = useState<'idle' | 'busy' | 'found' | 'none'>('idle');
  const [findMsg, setFindMsg] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const lastLooked = useRef(start.url);
  const typedName = useRef(Boolean(initial));
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const abort = useRef<AbortController | null>(null);

  // Close with Escape
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const find = async (link: string, force = false) => {
    const clean = linkFrom(link);
    if (clean !== link.trim()) setUrl(clean);
    if (!looksLikeLink(clean) || (!force && clean === lastLooked.current)) return;
    lastLooked.current = clean;
    abort.current?.abort();
    const ctrl = new AbortController(); abort.current = ctrl;
    setFinding('busy');
    try {
      const r = await lookupProduct(clean, typedName.current ? name : '', ctrl.signal);
      const p = r.product ?? {};
      let got = 0;
      if (p.name) { setName(p.name); got++; }
      if (p.priceCents != null) { setPrice(centsToInput(p.priceCents)); got++; }
      if (p.imageUrl) { setImage(p.imageUrl); got++; }
      if (p.description) { setDesc(p.description.slice(0, 600)); got++; }
      if (p.store) setStore(p.store);
      if (got > 0) { setFinding('found'); setFindMsg(p.priceCents == null ? 'Found it! No price on that page, so type it in.' : 'Found it! Check it over, then save.'); }
      else { setFinding('none'); setFindMsg('That store wouldn’t share its details. Type the name and price below.'); }
    } catch (e) {
      if ((e as Error).name !== 'AbortError') { setFinding('none'); setFindMsg('Couldn’t read that link. Type the details below.'); }
    }
  };

  const pickFile = async (file: File | undefined) => {
    if (!file) return;
    setError(null); setUploading(true);
    try { setImage(await uploadItemImage(file)); }
    catch (e) { setError((e as Error).message); }
    finally { setUploading(false); if (fileRef.current) fileRef.current.value = ''; }
  };

  useEffect(() => {
    if (!looksLikeLink(linkFrom(url))) return;
    const t = setTimeout(() => void find(url), 500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim()) return setError('Give the gift a name.');
    let cents: number | null = null;
    if (price.trim()) {
      const p = parsePrice(price);
      if (!p.ok) return setError(p.error);
      cents = p.cents;
    }
    const raw = linkFrom(url);
    const link = raw && !/^https?:\/\//i.test(raw) ? `https://${raw}` : raw;
    const pic = isPic(image) ? image.trim() : '';
    setSaving(true);
    const problem = await onSave({ name: name.trim().slice(0, 200), url: link.slice(0, 2000), price_cents: cents, image_url: pic.slice(0, 2000), description: desc.trim().slice(0, 600), store: store.slice(0, 80), rating });
    setSaving(false);
    if (problem) setError(problem);
  };

  return (
    <div className="bd-modal-back" role="presentation" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="bd-modal" role="dialog" aria-modal="true" aria-labelledby="ge-title">
        <h2 id="ge-title">{initial ? 'Edit gift ✏️' : 'Add a gift 🎁'}</h2>
        <form className="bd-form" onSubmit={submit} noValidate>
          <div className="bd-field">
            <label htmlFor="ge-url">Store link</label>
            <input id="ge-url" value={url} inputMode="url" autoComplete="off" placeholder="Paste a link from Amazon, Target, anywhere…"
              onChange={(e) => setUrl(e.target.value)} onBlur={() => void find(url)} />
          </div>
          <div className="bd-finder" aria-live="polite">
            {finding === 'busy' && <div className="bd-finding"><span className="bd-spin">🎁</span> Finding your birthday present…</div>}
            {finding === 'found' && <div className="bd-found">✨ {findMsg}</div>}
            {finding === 'none' && <div className="bd-nofind">🤷 {findMsg} <button type="button" className="bd-btn bd-btn-ghost bd-btn-sm" style={{ marginLeft: 8 }} onClick={() => void find(url, true)}>🔄 Try again</button></div>}
            {finding === 'idle' && <p className="bd-field-note">Paste a link and the picture, name, price and description fill in by themselves. No link? Just type below.</p>}
          </div>
          <div className="bd-field"><label htmlFor="ge-name">Gift name</label>
            <input id="ge-name" value={name} maxLength={200} placeholder="e.g. Cozy weighted blanket" onChange={(e) => { setName(e.target.value); typedName.current = true; }} /></div>
          <div className="bd-row2">
            <div className="bd-field"><label htmlFor="ge-price">Price</label>
              <input id="ge-price" value={price} inputMode="decimal" placeholder={finding === 'found' && !price ? 'Not found, type it' : '$0.00'} onChange={(e) => setPrice(e.target.value)} /></div>
            <div className="bd-field"><span className="bd-label">How much do you want it?</span>
              <StarRating value={rating} onChange={setRating} size="md" label="How much do you want it" /></div>
          </div>
          <div className="bd-field"><label htmlFor="ge-pic">Picture link</label>
            <div className="bd-pic-preview">
              {image && isPic(image) ? <img src={image} alt="" referrerPolicy="no-referrer" /> : null}
              <input id="ge-pic" value={image.startsWith('/api/') ? 'Your uploaded picture' : image} readOnly={image.startsWith('/api/')} inputMode="url" placeholder="Fills in from the store link" onChange={(e) => setImage(e.target.value)} />
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" className="bd-btn bd-btn-ghost bd-btn-sm" disabled={uploading} onClick={() => fileRef.current?.click()}>{uploading ? 'Uploading…' : '📷 Add a picture from my phone'}</button>
              {image && <button type="button" className="bd-btn bd-btn-ghost bd-btn-sm" onClick={() => setImage('')}>Remove picture</button>}
              <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => void pickFile(e.target.files?.[0])} />
            </div></div>
          <div className="bd-field"><label htmlFor="ge-desc">Notes or description</label>
            <textarea id="ge-desc" value={desc} maxLength={600} placeholder="Size, color, anything that helps" onChange={(e) => setDesc(e.target.value)} /></div>
          {error && <p className="bd-field-error" role="alert">{error}</p>}
          <div className="bd-modal-foot">
            <button type="button" className="bd-btn bd-btn-ghost" onClick={onClose}>Cancel</button>
            <button type="submit" className="bd-btn bd-btn-primary" disabled={saving}>{saving ? 'Saving…' : initial ? 'Save changes' : '🎁 Add to my list'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
