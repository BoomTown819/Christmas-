import Link from 'next/link';
import { TopBar } from '@/components/TopBar';

export default function NotFound() {
  return (
    <>
      <TopBar />
      <main className="nope"><div className="card" style={{ borderColor: '#eadff3' }}>
        <div className="nope-emoji">🎈</div>
        <h1 style={{ color: 'var(--purple-deep)' }}>We couldn’t find that list</h1>
        <p className="muted">The link might be old, or the birthday person made a new one. Ask them to send it again.</p>
        <Link href="/" className="btn btn-primary btn-lg">🏠 Go home</Link>
      </div></main>
    </>
  );
}
