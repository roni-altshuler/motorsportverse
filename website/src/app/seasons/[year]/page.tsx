import { RaceCentre } from '@/components/landing/RaceCentre';
import { getProjects } from '@/lib/registry';
import { getRaceFeed, seasonIndex } from '@/lib/race-feed';

type Props = { params: Promise<{ year: string }> };
export const dynamicParams = false;

export function generateStaticParams() {
  return seasonIndex(getProjects()).years.map(year => ({ year: String(year) }));
}

export async function generateMetadata({ params }: Props) {
  return { title: `${(await params).year} race results and standings | MotorsportVerse` };
}

export default async function SeasonPage({ params }: Props) {
  const projects = getProjects();
  const { years } = seasonIndex(projects);
  const year = Number((await params).year);
  return <RaceCentre feed={getRaceFeed(projects, undefined, undefined, year)} years={years} />;
}
