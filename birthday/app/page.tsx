import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Balloons } from '@/components/Balloons';
import { TopBar } from '@/components/TopBar';
import { supabaseServer } from '@/lib/supabase/server';

export default async function Home() {
  const { data: { user } } = await supabaseServer().auth.getUser();
  if (user) redirect('/my-list');
  return (
    <>
      <TopBar right={<Link href="/start" className="btn btn-ghost nav-btn">Log in</Link>} />
      <main>
        <section className="hero">
          <Balloons />
          <h1>Your <span className="pop">birthday wishlist</span>,<br />one link away 🎂</h1>
          <p>Make your list, send the link to everyone, and they’ll claim gifts in secret. You’ll never see who’s getting what, so every gift is still a surprise.</p>
          <div className="hero-actions">
            <Link href="/start" className="btn btn-primary btn-lg">🎁 Make my birthday list</Link>
          </div>
        </section>
        <section className="wrap">
          <div className="steps">
            <div className="card step"><div className="step-emoji">📝</div><h3>1. Make your list</h3><p>Paste a link from any store and the picture, name and price fill in by themselves.</p></div>
            <div className="card step"><div className="step-emoji">📤</div><h3>2. Send the link</h3><p>Text it, email it, post it. Nobody needs an account to see your list.</p></div>
            <div className="card step"><div className="step-emoji">🤫</div><h3>3. They claim in secret</h3><p>Guests tap “I’ll get this” so nobody doubles up, and you never see a thing.</p></div>
          </div>
        </section>
      </main>
      <footer className="foot">Made for birthdays that should still be a surprise 🎉</footer>
    </>
  );
}
