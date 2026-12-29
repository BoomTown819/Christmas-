'use client';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { forgetThisDevice, isSwitching, needsRemembering, rememberThisDevice, savedDevice, signInWithDevice } from '@/lib/device';
import { safeNext } from '@/lib/safeNext';
import { supabaseBrowser } from '@/lib/supabase/client';

/**
 * Keeps people signed in when they close and reopen the app.
 * Signed in: make sure this device has its "remember me" key.
 * Signed out but this device has a key: quietly sign back in and carry on where they were.
 */
export function SessionKeeper({ userId }: { userId: string | null }) {
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  const [restoring, setRestoring] = useState(false);
  const busy = useRef(false);

  const restore = async () => {
    if (busy.current || !savedDevice() || isSwitching()) return;
    busy.current = true;
    setRestoring(true);
    const ok = await signInWithDevice();
    busy.current = false;
    if (!ok) { setRestoring(false); return; }
    // From the log-in or sign-up page, go where they were headed (or home); otherwise stay put.
    if (path === '/start' || path === '/') router.replace(safeNext(params.get('next') ?? undefined, '/my-list'));
    router.refresh();
    setTimeout(() => setRestoring(false), 1200);
  };

  useEffect(() => {
    if (userId) {
      if (needsRemembering(userId)) void rememberThisDevice(userId);
      setRestoring(false);
    } else {
      void restore();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  // If the sign-in is cancelled while the app is open, get it back the same way.
  useEffect(() => {
    const { data } = supabaseBrowser().auth.onAuthStateChange((event: string) => {
      if (event === 'SIGNED_OUT' && savedDevice() && !isSwitching()) void restore().then(() => router.refresh());
    });
    return () => data.subscription.unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!restoring) return null;
  return (
    <div className="session-restore" role="status" aria-live="polite">
      <span className="session-restore-card">🎄 Signing you back in…</span>
    </div>
  );
}

export { forgetThisDevice };
