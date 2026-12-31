import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { BirthdayListApp, type Gift, type BdayList } from '@/components/birthday/BirthdayListApp';
import { getSessionUser } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'My birthday list' };
export const dynamic = 'force-dynamic';

export default async function MyBirthdayPage() {
  const { db, user } = await getSessionUser();
  if (!user) redirect('/login?next=/birthday');
  const { data: list, error } = await db.rpc('bday_my_list');
  if (error || !list) throw new Error('Couldn’t load your birthday list. Refresh to try again.');
  const [{ data: items }, { data: me }] = await Promise.all([
    db.from('bday_items').select('id,name,url,price_cents,image_url,description,store,rating,position,created_at').eq('list_id', list.id)
      .order('position').order('created_at'),
    db.from('profiles').select('display_name').eq('id', user.id).single(),
  ]);
  return <BirthdayListApp list={list as BdayList} gifts={(items ?? []) as Gift[]} myName={me?.display_name ?? 'Me'} />;
}
