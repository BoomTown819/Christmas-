import { AccountsPanel } from '@/components/accounts/AccountsPanel';
import Link from 'next/link';
import { cookies } from 'next/headers';
import { BirthdayHome, type BirthdaySummary } from '@/components/birthday/BirthdayHome';
import { HomeSwitcher, type HomeTab } from '@/components/home/HomeSwitcher';
import { CharacterSprite } from '@/components/character/CharacterSprite';
import { Village } from '@/components/site/Village';
import { getMyCharacter } from '@/lib/myCharacter';
import { getSessionUser } from '@/lib/supabase/server';
import { FamilyApp } from './FamilyApp';
import { JoinByCode } from './JoinByCode';

export const dynamic = 'force-dynamic';

export default async function Home({ searchParams }: { searchParams?: { tab?: string } }) {
  const { db, user } = await getSessionUser();
  const wanted = searchParams?.tab ?? cookies().get('oc-home-tab')?.value;
  const initial: HomeTab = wanted === 'birthday' ? 'birthday' : 'christmas';

  if (!user) {
    return (
      <HomeSwitcher initial={initial} birthday={<BirthdayHome name={null} summary={null} signedIn={false} />} christmas={<>
        <Village
          eyebrow="Our Christmas 🎄"
          title="One wishlist each. One place for the whole family."
          sub="Make your list, share one link, and let everyone secretly claim the gifts they’re buying. You’ll never see what’s been claimed on yours."
          actions={<Link href="/signup" className="btn btn-festive btn-lg">Make my wishlist</Link>}
        />
        <main className="main">
          <section className="how">
            {[
              ['Add anything', 'Paste a link from any store, set the price, and rate how badly you want it in half stars. AI writes a one-line description.'],
              ['Share one link', 'Send it by text, email or WhatsApp. Anyone can open it and forward it. Everyone sees the same list.'],
              ['Gifts stay secret', 'Family taps “I’m getting this!” so nobody doubles up. Claims are hidden from you, all the way down to the database.'],
            ].map(([h, p], i) => (
              <article key={h} className="how-step">
                <span className="how-num" aria-hidden="true">{['🎁', '🔗', '🤫'][i]}</span>
                <h2>{h}</h2>
                <p>{p}</p>
              </article>
            ))}
          </section>
          <section className="join-panel">
            <div><h2>Joining your family?</h2><p>Whoever set up your family has a family code (like K7QM-3XPA). Everyone in the family uses that same code. Enter it here, and joining only takes your name.</p></div>
            <JoinByCode />
          </section>
        </main>
      </>} />
    );
  }

  const [character, { data: profile }, { data: memberships }, { data: bday }] = await Promise.all([
    getMyCharacter(db, user.id),
    db.from('profiles').select('display_name').eq('id', user.id).single(),
    db.from('family_members').select('family_id, joined_at, families(name)').eq('user_id', user.id).order('joined_at'),
    db.from('bday_lists').select('slug, title, birthday, turning, note, bday_items(count)').eq('owner_id', user.id).maybeSingle(),
  ]);
  type B = { slug: string; title: string; birthday: string | null; turning: number | null; note: string; bday_items: { count: number }[] };
  const b = bday as B | null;
  const summary: BirthdaySummary | null = b ? { slug: b.slug, title: b.title, birthday: b.birthday, turning: b.turning, note: b.note, gifts: b.bday_items?.[0]?.count ?? 0 } : null;
  type M = { family_id: string; families: { name: string } | { name: string }[] | null };
  const families = ((memberships ?? []) as M[]).map((m) => ({
    id: m.family_id,
    name: (Array.isArray(m.families) ? m.families[0]?.name : m.families?.name) ?? 'Family',
  }));

  return (
    <HomeSwitcher initial={initial} birthday={<BirthdayHome name={profile?.display_name ?? null} summary={summary} signedIn />} christmas={<>
      <Village
        eyebrow="Our Christmas 🎄"
        title={`Welcome back, ${profile?.display_name ?? 'friend'}! 🎅`}
        greeter={character ? <span className="walk-in"><CharacterSprite character={character} name={profile?.display_name} size={128} /></span> : undefined}
        sub="Everyone’s wishlists in one place. Claim gifts in secret, and stay out of your own surprises."
        actions={<><Link href="/my-list" className="btn btn-gold btn-lg">Open my wishlist</Link>{!character && <Link href="/character" className="btn btn-8bit">Generate my Christmas character 🎅</Link>}</>}
      />
      <AccountsPanel currentUid={user.id} />
      <FamilyApp families={families} />
    </>} />
  );
}
