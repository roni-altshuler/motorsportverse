import { RaceCentre } from '@/components/landing/RaceCentre';
import { getProjects } from '@/lib/registry';
import { getRaceFeed, seasonIndex } from '@/lib/race-feed';

export default function HomePage() {
  const projects = getProjects();
  const { preferred, years } = seasonIndex(projects);
  return <RaceCentre feed={getRaceFeed(projects, undefined, undefined, preferred)} years={years} />;
}
