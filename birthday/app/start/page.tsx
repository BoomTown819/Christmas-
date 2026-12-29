import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { TopBar } from '@/components/TopBar';
import { supabaseServer } from '@/lib/supabase/server';
import { StartForm } from './StartForm';

export const metadata: Metadata = { title: 'Make my birthday list' };

export default async function StartPage() {
  const { data: { user } } = await supabaseServer().auth.getUser();
  if (user) redirect('/my-list');
  return (
    <>
      <TopBar />
      <main className="auth wrap narrow">
        <div className="card">
          <h1>Make my birthday list 🎂</h1>
          <p className="auth-sub">Just your name and a PIN. Already have a list (or an Our Christmas account)? Type the same name and PIN to get back in.</p>
          <StartForm />
        </div>
      </main>
    </>
  );
}
