import Link from 'next/link';
import { countdownLine, prettyDate } from '@/lib/birthday';
import { Balloons } from './Balloons';
import { ShareBirthday } from './ShareBirthday';

export interface BirthdaySummary { slug: string; title: string; birthday: string | null; turning: number | null; note: string; gifts: number }

/** The Birthday side of the homepage. */
export function BirthdayHome({ name, summary, signedIn }: { name: string | null; summary: BirthdaySummary | null; signedIn: boolean }) {
  return (
    <div className="bday">
      <main className="bd-wrap">
        {summary ? (
          <>
            <section className="bd-banner">
              <h1>{summary.title || `${name}’s Birthday`}</h1>
              <p className="bd-banner-count">{countdownLine(name ?? 'You', summary.birthday, summary.turning)}</p>
              <p className="bd-banner-note">🎁 {summary.gifts} {summary.gifts === 1 ? 'gift' : 'gifts'} on your list{summary.birthday ? ` · 🗓 ${prettyDate(summary.birthday)}` : ''}</p>
              <span className="bd-banner-cake" aria-hidden="true">🎂</span>
            </section>
            <div className="bd-share-actions" style={{ marginTop: 0 }}>
              <Link href="/birthday" className="bd-btn bd-btn-sun bd-btn-lg">🎈 Open my birthday list</Link>
              <ShareBirthday slug={summary.slug} title={summary.title} />
            </div>
            <p className="bd-promise" style={{ marginTop: 16 }}>🤫 Anyone you send the link to can claim gifts in secret. You’ll never see who’s getting what.</p>
          </>
        ) : (
          <section className="bd-hero">
            <Balloons />
            <h1>Your <span className="bd-pop">birthday wishlist</span>,<br />one link away 🎂</h1>
            <p>Make a birthday list, send the link to anyone (family or not), and they’ll claim gifts in secret. You’ll never see who’s getting what.</p>
            <div className="bd-hero-actions">
              <Link href={signedIn ? '/birthday' : '/signup?next=/birthday'} className="bd-btn bd-btn-primary bd-btn-lg">🎁 Make my birthday list</Link>
            </div>
          </section>
        )}
        <div className="bd-steps">
          <div className="bd-card bd-step"><div className="bd-step-emoji">📝</div><h3>1. Make your list</h3><p>Paste a link from any store and the picture, name and price fill in by themselves.</p></div>
          <div className="bd-card bd-step"><div className="bd-step-emoji">📤</div><h3>2. Send the link</h3><p>Text it, email it, post it. Guests don’t need an account.</p></div>
          <div className="bd-card bd-step"><div className="bd-step-emoji">🤫</div><h3>3. They claim in secret</h3><p>Guests tap “I’ll get this” so nobody doubles up, and you never see a thing.</p></div>
        </div>
      </main>
    </div>
  );
}
