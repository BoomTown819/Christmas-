'use client';
import { useState } from 'react';

export function ShareBirthday({ slug, title }: { slug: string; title: string }) {
  const [msg, setMsg] = useState<string | null>(null);
  const send = async () => {
    const url = `${window.location.origin}/birthday/b/${slug}`;
    const text = '🎂 Here’s my birthday wishlist! Tap “I’ll get this” on a gift so nobody doubles up. (I can’t see who picks what!)';
    if (navigator.share) { try { await navigator.share({ title, text, url }); return; } catch { /* closed */ } }
    try { await navigator.clipboard.writeText(url); setMsg('📋 Link copied! Paste it in a text or email.'); }
    catch { setMsg(url); }
    setTimeout(() => setMsg(null), 3500);
  };
  return (
    <>
      <button type="button" className="bd-btn bd-btn-primary bd-btn-lg" onClick={send}>📤 Send my list</button>
      {msg && <div className="bd-toast" role="status">{msg}</div>}
    </>
  );
}
