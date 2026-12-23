'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { asset } from '@/lib/asset';
import { navigate, section, seasonHref, useSeasonQuery } from './landing/seasonNavigation';
import { PaletteButton } from './PaletteButton';

export function Navbar() {
  const path = usePathname();
  const query = useSeasonQuery();
  const year = path.match(/^\/seasons\/(\d{4})\/?$/)?.[1];
  const inSeason = path === '/' || !!year;
  const active = inSeason ? query.get('view') || 'races' : '';
  return <header className="mv-header">
    <div className="shell mv-nav">
      <Link href="/" className="wordmark" aria-label="MotorsportVerse home">
        <Image src={asset('/brand/motorsportverse-mark.png')} alt="" width={38} height={38} priority />
        <span>Motorsport<b>Verse</b></span>
      </Link>
      <nav aria-label="Main">
        {([['races', 'Race centre'], ['standings', 'Standings'], ['compare', 'Compare']] as const).map(([view, label]) => {
          const next = section(inSeason ? query : new URLSearchParams(), view);
          return <Link key={view} href={seasonHref(next, Number(year))} aria-current={active === view ? 'page' : undefined}
            onNavigate={event => {
              if (inSeason) { event.preventDefault(); navigate(next, { scroll: true }); }
            }}>{label}</Link>;
        })}
        <Link href="/track-record" aria-current={path.startsWith('/track-record') ? 'page' : undefined}>Track records</Link>
        <Link href="/projects" aria-current={path.startsWith('/projects') ? 'page' : undefined}>Series</Link>
      </nav>
      <PaletteButton className="mv-search" />
    </div>
  </header>;
}
