import Link from 'next/link';

export function Footer() {
  return <footer className="shell mv-footer">
    <span>© {new Date().getFullYear()} MotorsportVerse</span>
    <nav aria-label="More">
      <Link href="/projects">All series</Link>
      <Link href="/docs">Model guide</Link>
      <Link href="/contribute">Contribute</Link>
      <a href="https://github.com/roni-altshuler/motorsportverse">GitHub ↗</a>
    </nav>
    <p>Forecasts are estimates. Results and standings reflect published snapshots.</p>
  </footer>;
}
