'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';

/** Big labeled Back and Home buttons on every page, plus the app name. */
export function TopBar({ right }: { right?: React.ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const back = () => (window.history.length > 1 ? router.back() : router.push('/'));
  return (
    <header className="topbar">
      <div className="topbar-in">
        <Link href="/" className="brand" aria-label="Birthday Wishlist home"><span className="brand-mark">🎈</span><span className="brand-text">Birthday Wishlist</span></Link>
        {path !== '/' && <button type="button" className="btn btn-ghost nav-btn" onClick={back}>← Back</button>}
        {path !== '/' && <Link href="/" className="btn btn-ghost nav-btn">🏠 Home</Link>}
        {right}
      </div>
    </header>
  );
}
