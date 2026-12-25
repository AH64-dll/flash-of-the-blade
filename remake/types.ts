export interface Analysis {
  track: { duration: number };
  beatGrid: { times: number[] };
  energyCurve: { t: number; rms: number; energy: number }[];
  beatPoints: { contour: number }[];
}
export type Action = 'slash' | 'throw' | 'parry' | 'jump' | 'slide';
export const controls: Record<Action, string[]> = {
  jump: ['W', '↑', 'Space'],
  slide: ['S', '↓'],
  slash: ['J', 'Z'],
  throw: ['K', 'X'],
  parry: ['L', 'C'],
};
export interface Chapter {
  name: string;
  place: string;
  scene: number;
  start: number;
  end: number;
  energy: number;
}
export interface Note {
  id: number;
  b: number;
  t: number;
  kind: string;
  action: Action;
  parent?: number;
  choice?: boolean;
  span: number;
  height?: number;
  chapter: number;
}
export interface Ring {
  t: number;
  b: number;
  h: number;
}
export interface Ledge {
  id: number;
  start: number;
  end: number;
  lift: number;
  trial: number;
  sky: Note[];
}
export interface Chart {
  ledges: Ledge[];
  duration: number;
  chapters: Chapter[];
  events: Note[];
  rings: Ring[];
}
export type Settings = { music: number; sfx: number; offset: number };
export type Impact = { t: number; x: number; y: number; color: string; type: string; count: number };
