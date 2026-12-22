export type ActionKind = 'jump' | 'slash' | 'throw' | 'guard' | 'slide';
export type Judgement = 'perfect' | 'good' | 'miss';
export type RankLetter = 'S' | 'A' | 'B' | 'C';

export interface Timing {
  perfect: number;
  good: number;
  iframes: number;
  speed: number;
  hitX: number;
  groundY: number;
  jumpAir: number;
  jumpHeight: number;
  slideDur: number;
  ringTol: number;
  standCore: number;
  slideCore: number;
  hitstop: number;
  telegraph: number;
}

export interface ScoreCfg {
  perfect: number;
  good: number;
  obstaclePerfect: number;
  obstacleGood: number;
  ripostePerfect: number;
  riposteGood: number;
  rivalPerfect: number;
  rivalGood: number;
  finalPerfect: number;
  finalGood: number;
  ring: number;
}

export interface RankCfg {
  minAccuracy: number;
  maxMisses: number;
  minHp: number;
  title: string;
}

export interface SectionDef {
  id: string;
  title: string;
  short: string;
  start: number;
  end: number;
  startBeatIndex: number;
  endBeatIndex: number;
  narrative: string;
  palette: string;
  contour: string;
}

export interface PromptDef {
  t: number;
  dur: number;
  title: string;
  keys: string[];
  sub: string;
  action: string;
  style: string;
}

export interface RingDef {
  id: string;
  t: number;
  h: number;
  kind: string;
  beat: number;
}

export type ExchangeAction = 'parry' | 'slash' | 'jump' | 'slide';

export interface ExchangeDef {
  t: number;
  beat: number;
  action: ExchangeAction;
  label?: string;
  final?: boolean;
}

export interface EventDef {
  id: string;
  type: 'obstacle' | 'melee' | 'shield' | 'ranged' | 'duelist' | 'rival';
  t?: number;
  beat?: number;
  kind?: 'flame' | 'spikes' | 'beam' | 'gap';
  gap?: number;
  followUp?: number;
  riposte?: number;
  riposteBeat?: number;
  followBeat?: number;
  form?: 'aerial' | 'ground';
  h?: number;
  sky?: boolean;
  // rival only
  variant?: number;
  name?: string;
  tStart?: number;
  tEnd?: number;
  beatStart?: number;
  beatEnd?: number;
  exchanges?: ExchangeDef[];
}

export interface Beatmap {
  version: number;
  song: {
    title: string;
    artist: string;
    album: string;
    duration: number;
    audio: string;
    sourceUrl: string;
  };
  timing: Timing;
  score: ScoreCfg;
  rank: Record<RankLetter, RankCfg>;
  sections: SectionDef[];
  prompts: PromptDef[];
  rings: RingDef[];
  events: EventDef[];
  meta: {
    requiredActions: number;
    bonusRipostes: number;
    ringCount: number;
    eventCount: number;
    finalBlow: { t: number; beat: number };
    victoryTime: number;
  };
}

export interface Analysis {
  track: { duration: number; nominalBpm: number; beatCount: number; [k: string]: unknown };
  beatGrid: { times: number[] };
  beatPoints: { i: number; t: number; contour: number; e: number; centroid: number }[];
  sections: SectionDef[];
  energyCurve: { t: number; rms: number; centroid: number; sub: number; bass: number; mid: number; high: number; air: number; energy: number }[];
}

export interface Settings {
  music: number;
  sfx: number;
  offset: number;
}

export interface RunStats {
  score: number;
  combo: number;
  maxCombo: number;
  hp: number;
  hpLost: number;
  perfect: number;
  good: number;
  miss: number;
  requiredTotal: number;
  judged: number;
  ripostePerfect: number;
  riposteGood: number;
  rings: number;
  ringsTotal: number;
}

export interface Results extends RunStats {
  accuracy: number;
  rank: RankLetter;
  rankTitle: string;
  duration: number;
  timePlayed: number;
  hitless: boolean;
  fullCombo: boolean;
}

export interface DeathInfo {
  progress: number;
  sectionTitle: string;
  score: number;
  maxCombo: number;
  t: number;
}
