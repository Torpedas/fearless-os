export type RoleName = 'Top' | 'Jungle' | 'Mid' | 'Bot' | 'Support';

export interface PlayerChampionStat {
  name: string;
  games: number;
  wins: number;
  winRate: number;
}

export interface RosterPlayerProfile {
  name: string;
  role: RoleName;
  games: number;
  winRate: number;
  uniqueChamps: number;
  topChamps: PlayerChampionStat[];
}

export interface TeamScoutingProfile {
  name: string;
  region: string;
  games: number;
  wins: number;
  winRate: number;
  seriesCount: number;
  blueGames: number;
  blueWinRate: number;
  redGames: number;
  redWinRate: number;
  game1Games: number;
  game1WinRate: number;
  game2Games: number;
  game2WinRate: number;
  game3PlusGames: number;
  game3PlusWinRate: number;
  vsC9Games: number;
  vsC9WinRate: number | null;
  uniqueTeamChamps: number;
  roster: RosterPlayerProfile[];
}

export interface GlobalChampionStat {
  name: string;
  role: RoleName;
  games: number;
  winRate: number;
  g3PlusGames: number;
  g3PlusWinRate: number;
}

export interface CorpusSummary {
  totalValidGames: number;
  totalSeries: number;
  globalBlueWinRate: number;
  game1Count: number;
  game2Count: number;
  game3Count: number;
  game4Count: number;
  game5Count: number;
  seasons: string;
  topPatches: string[];
}

export interface GridAggregateDataset {
  corpus: CorpusSummary;
  teams: TeamScoutingProfile[];
  champions: GlobalChampionStat[];
}

export interface RoleDepletionStatus {
  role: RoleName;
  playerName: string;
  totalComfort: number;
  remainingComfort: number;
  lockedComfort: string[];
  availableComfort: PlayerChampionStat[];
  pinchRisk: 'CRITICAL' | 'WARNING' | 'SAFE';
}

export interface DraftRecommendation {
  champion: string;
  role: RoleName;
  action: 'BAN' | 'PICK';
  priorityScore: number;
  rationale: string;
  evidenceSample: string;
  targetPlayer?: string;
}

export interface DraftEvaluation {
  blueWinProbPct: number;
  redWinProbPct: number;
  lockedCount: number;
  blueDepletion: RoleDepletionStatus[];
  redDepletion: RoleDepletionStatus[];
  recommendedBans: DraftRecommendation[];
  recommendedPicks: DraftRecommendation[];
  fearlessPressureDelta: number; // positive favors blue, negative favors red
}

export interface SeriesPlaybook {
  ourTeam: string;
  opponent: string;
  sideRecommendation: 'BLUE' | 'RED';
  sideRationale: string;
  priorityBans: DraftRecommendation[];
  fearlessPinchTargets: {
    role: RoleName;
    playerName: string;
    riskNote: string;
    keyChamps: string[];
  }[];
  selfScoutAlerts: string[];
  game3ShiftSummary: string;
}
