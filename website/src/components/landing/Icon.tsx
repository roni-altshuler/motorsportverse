const paths = {
  right: 'M9 5l7 7-7 7', left: 'M15 5l-7 7 7 7', down: 'M5 9l7 7 7-7',
  arrow: 'M4 12h16m-7-7 7 7-7 7', launch: 'M5 19 19 5M7 5h12v12',
  chart: 'M4 19V9m5 10V4m6 15v-7m5 7V7',
  search: 'M20 20l-4.4-4.4M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0Z',
  star: 'm12 2 3 6.4 7 1-5 5 1.2 7L12 18l-6.2 3.4 1.2-7-5-5 7-1Z',
  swap: 'M3 8h17l-4-4M21 16H4l4 4',
  share: 'M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l2-2',
  calendar: 'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2M7 3v4m10-4v4M3 10h18',
  trophy: 'M7 3h10v5q0 7-5 7T7 8ZM7 5H3q0 7 5 7m9-7h4q0 7-5 7m-4 3v5m-4 1h8',
  pin: 'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Zm-5 0a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
  flag: 'M5 21V4c5-4 9 4 15 0v10c-6 4-10-4-15 0',
};
export function Icon({ name, size = 16, filled = false }: { name: keyof typeof paths; size?: number; filled?: boolean }) {
  return <svg aria-hidden width={size} height={size} viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'}
    stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>;
}
