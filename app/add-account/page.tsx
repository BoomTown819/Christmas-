import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AuthShell } from '@/components/auth/AuthShell';
import { supabaseServer } from '@/lib/supabase/server';
import { AddAccountForm } from './AddAccountForm';

export const metadata: Metadata = { title: 'Add new account' };

/** Make an account for someone who doesn't have a phone (like young kids), right from this phone. */
export default async function AddAccountPage() {
  const { data: { user } } = await supabaseServer().auth.getUser();
  if (!user) redirect('/signup');
  const { data: me } = await supabaseServer().from('profiles').select('display_name').eq('id', user.id).single();
  return (
    <AuthShell title="Add new account 🎁" sub="For someone who doesn’t have their own phone, like young kids. They get their own wishlist and join your family right away.">
      <AddAccountForm parentId={user.id} parentName={me?.display_name ?? 'You'} />
    </AuthShell>
  );
}
