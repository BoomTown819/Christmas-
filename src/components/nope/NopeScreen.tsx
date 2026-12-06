'use client';
import Link from 'next/link';
import { CharacterSprite } from '@/components/character/CharacterSprite';
import { PixelArt } from '@/components/character/PixelArt';
import { Avatar } from '@/components/festive/Decorations';
import type { CharacterCard } from '@/lib/activities';
import { AVATARS } from '@/lib/items';

export interface CrowdMember { name: string; avatar?: string; avatar_color?: string; character?: CharacterCard }

// Pixel crossed arms (r = sleeve, R = shadow, s = hands), laid over each character's chest.
const ARMS = [
  'rr........rr',
  'Rrr......rrR',
  '.RrrrrrrrrR.',
  'ssRrrrrrrRss',
  'ss.RRRRRR.ss',
];
// Santa's body with arms crossed, for people without an epic character: their ornament is the head.
const SANTA_BODY = [
  '...wwwwwwwwww...',
  '..wwwwwwwwwwww..',
  '.rrrwwwwwwwwrrr.',
  'rrrrrrwwwwrrrrrr',
  'rRrrrrrrrrrrrrRr',
  'rsRRRRRRRRRRRRsr',
  'rssrrrrrrrrrrssr',
  'kkkkkkkyykkkkkkk',
  'rrrrrrrrrrrrrrrr',
  '.rrrrrr..rrrrrr.',
  '.rrrrr....rrrrr.',
  '.kkkkk....kkkkk.',
];

function AngryOne({ m, i }: { m: CrowdMember; i: number }) {
  return (
    <figure className="nope-one" style={{ animationDelay: `${(i % 5) * 0.18}s` }}>
      <span className="nope-fume" aria-hidden="true">💢</span>
      {m.character ? (
        <span className="nope-char">
          <CharacterSprite character={m.character} size={96} compact decorative activityOverride="waving" />
          <PixelArt className="nope-arms" rows={ARMS} scale={4} />
        </span>
      ) : (
        <span className="nope-char nope-santa">
          <Avatar emoji={AVATARS[m.avatar ?? 'santa'] ?? '🎅'} color={m.avatar_color ?? 'red'} size={46} className="nope-head" />
          <PixelArt className="nope-body" rows={SANTA_BODY} scale={4} />
        </span>
      )}
      <figcaption>{m.name}</figcaption>
    </figure>
  );
}

/** Shown when an account made with "Add new account" tries to open its maker's list. */
export function NopeScreen({ ownerName, crowd }: { ownerName: string; crowd: CrowdMember[] }) {
  const people = crowd.length ? crowd : [{ name: 'Santa' }];
  const top = people.filter((_, i) => i % 2 === 0);
  const bottom = people.filter((_, i) => i % 2 === 1);
  return (
    <main className="nope" role="main">
      <div className="nope-row nope-top">{top.map((m, i) => <AngryOne key={`t${i}`} m={m} i={i} />)}</div>
      <section className="nope-card" role="alert">
        <p className="nope-big">No, no, no.<br />Nope. 🙅</p>
        <p className="nope-msg">We’re not letting you ruin your own surprise.</p>
        <p className="nope-small">This account was made by {ownerName}, so it can’t peek at what {ownerName} is getting. Nice try, though. 🎄</p>
        <Link href="/" className="btn btn-primary btn-lg">🏠 Back to the homepage</Link>
      </section>
      <div className="nope-row nope-bottom">{bottom.map((m, i) => <AngryOne key={`b${i}`} m={m} i={i + 1} />)}</div>
    </main>
  );
}
