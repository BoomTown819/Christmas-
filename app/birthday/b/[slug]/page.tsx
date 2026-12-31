import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { supabaseServer } from '@/lib/supabase/server';
import { GuestList, type PublicList } from '@/components/birthday/GuestList';

export const dynamic = 'force-dynamic';

async function load(slug: string) {
  const { data } = await supabaseServer().rpc('bday_public', { p_slug: slug });
  return data as PublicList | null;
}

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const data = await load(params.slug);
  if (!data) return { title: 'List not found' };
  return {
    title: data.list.title || `${data.list.owner_name}’s Birthday`,
    description: `🎂 ${data.list.owner_name}’s birthday wishlist. Tap “I’ll get this” on a gift so nobody doubles up.`,
    robots: { index: false },
  };
}

export default async function GuestPage({ params, searchParams }: { params: { slug: string }; searchParams: { preview?: string } }) {
  const data = await load(params.slug);
  if (!data) notFound();
  return <GuestList data={data} slug={params.slug} preview={searchParams.preview === '1'} />;
}
