import type {
  DraftEvaluation,
  DraftRecommendation,
  GlobalChampionStat,
  RoleDepletionStatus,
  RoleName,
  SeriesPlaybook,
  TeamScoutingProfile,
} from './types';

export const ROLES: RoleName[] = ['Top', 'Jungle', 'Mid', 'Bot', 'Support'];

/**
 * Evaluates each role's remaining pro comfort pool under Hard Fearless Draft rules.
 * Every champion played in prior games (plus current game bans & picks) is unavailable.
 */
export function evaluateTeamPoolDepletion(
  team: TeamScoutingProfile,
  unavailableSet: Set<string>
): RoleDepletionStatus[] {
  return ROLES.map((role) => {
    const player = team.roster.find((p) => p.role === role);
    if (!player) {
      return {
        role,
        playerName: 'Unknown',
        totalComfort: 0,
        remainingComfort: 0,
        lockedComfort: [],
        availableComfort: [],
        pinchRisk: 'WARNING',
      };
    }

    const lockedComfort = player.topChamps.filter((c) => unavailableSet.has(c.name)).map((c) => c.name);
    const availableComfort = player.topChamps.filter((c) => !unavailableSet.has(c.name));
    const remainingComfort = availableComfort.length;

    let pinchRisk: 'CRITICAL' | 'WARNING' | 'SAFE' = 'SAFE';
    if (remainingComfort <= 2) pinchRisk = 'CRITICAL';
    else if (remainingComfort <= 4) pinchRisk = 'WARNING';

    return {
      role,
      playerName: player.name,
      totalComfort: player.topChamps.length,
      remainingComfort,
      lockedComfort,
      availableComfort,
      pinchRisk,
    };
  });
}

/**
 * Computes live Hard Fearless Draft win-probability estimate, pool depletion,
 * high-value target bans, and counter/comfort pick recommendations backed by GRID sample sizes.
 */
export function evaluateFearlessDraft(params: {
  blueTeam: TeamScoutingProfile;
  redTeam: TeamScoutingProfile;
  gameNumber: number; // 1..5
  priorGamesLocked: string[]; // Champions played in earlier games of this Bo5
  currentBans: string[];
  bluePicks: Partial<Record<RoleName, string>>;
  redPicks: Partial<Record<RoleName, string>>;
  globalChamps: GlobalChampionStat[];
}): DraftEvaluation {
  const {
    blueTeam,
    redTeam,
    gameNumber,
    priorGamesLocked,
    currentBans,
    bluePicks,
    redPicks,
    globalChamps,
  } = params;

  const champMap = new Map(globalChamps.map((c) => [c.name, c]));
  const unavailable = new Set<string>([
    ...priorGamesLocked,
    ...currentBans,
    ...Object.values(bluePicks).filter((x): x is string => Boolean(x)),
    ...Object.values(redPicks).filter((x): x is string => Boolean(x)),
  ]);

  const blueDepletion = evaluateTeamPoolDepletion(blueTeam, unavailable);
  const redDepletion = evaluateTeamPoolDepletion(redTeam, unavailable);

  // Side + deep-series Fearless endurance baseline
  const blueSideEdge = (blueTeam.blueWinRate - 50) * 0.28 + 1.35; // GRID corpus blue side = 52.7%
  const redSideEdge = (redTeam.redWinRate - 50) * 0.28;

  const deepSeriesFactor = gameNumber >= 3 ? 0.32 : 0.1;
  const enduranceDelta = (blueTeam.game3PlusWinRate - redTeam.game3PlusWinRate) * deepSeriesFactor;

  // Pool depletion edge (having deeper unburned comfort pools in G3-G5)
  const blueRemainingAvg =
    blueDepletion.reduce((acc, r) => acc + r.remainingComfort, 0) / Math.max(1, blueDepletion.length);
  const redRemainingAvg =
    redDepletion.reduce((acc, r) => acc + r.remainingComfort, 0) / Math.max(1, redDepletion.length);
  const fearlessPressureDelta = Number(((blueRemainingAvg - redRemainingAvg) * 2.4).toFixed(1));

  // Picked champion strength delta (combining player comfort WR + global patch/G3+ WR)
  let pickStrengthDelta = 0;
  for (const role of ROLES) {
    const bp = bluePicks[role];
    if (bp) {
      const player = blueTeam.roster.find((p) => p.role === role);
      const pChamp = player?.topChamps.find((c) => c.name === bp);
      const gChamp = champMap.get(bp);
      const wr = pChamp
        ? pChamp.winRate * 0.65 + (gChamp?.winRate ?? 50) * 0.35
        : (gameNumber >= 3 ? gChamp?.g3PlusWinRate : gChamp?.winRate) ?? 50;
      pickStrengthDelta += (wr - 50) * 0.22;
    }

    const rp = redPicks[role];
    if (rp) {
      const player = redTeam.roster.find((p) => p.role === role);
      const pChamp = player?.topChamps.find((c) => c.name === rp);
      const gChamp = champMap.get(rp);
      const wr = pChamp
        ? pChamp.winRate * 0.65 + (gChamp?.winRate ?? 50) * 0.35
        : (gameNumber >= 3 ? gChamp?.g3PlusWinRate : gChamp?.winRate) ?? 50;
      pickStrengthDelta -= (wr - 50) * 0.22;
    }
  }

  const rawBlueProb = 50 + (blueSideEdge - redSideEdge) + enduranceDelta + fearlessPressureDelta + pickStrengthDelta;
  const blueWinProbPct = Number(Math.max(18, Math.min(82, rawBlueProb)).toFixed(1));
  const redWinProbPct = Number((100 - blueWinProbPct).toFixed(1));

  // Target bans against Red team (for Blue coach perspective)
  const recommendedBans: DraftRecommendation[] = [];
  for (const dep of redDepletion) {
    if (redPicks[dep.role]) continue;
    for (const champ of dep.availableComfort) {
      const pinchBonus = dep.remainingComfort <= 3 ? 16 : dep.remainingComfort <= 5 ? 8 : 0;
      const score = Math.round(champ.winRate * 0.55 + Math.min(30, champ.games * 1.4) + pinchBonus);
      recommendedBans.push({
        champion: champ.name,
        role: dep.role,
        action: 'BAN',
        priorityScore: score,
        targetPlayer: dep.playerName,
        evidenceSample: `${champ.winRate}% WR across N=${champ.games} pro games`,
        rationale:
          dep.remainingComfort <= 3
            ? `Pinches ${dep.playerName} (${dep.role}) down to ${dep.remainingComfort - 1} comfort pick(s) in Game ${gameNumber}.`
            : `Denies ${dep.playerName}'s signature ${dep.role} pick (${champ.wins}W-${champ.games - champ.wins}L).`,
      });
    }
  }
  recommendedBans.sort((a, b) => b.priorityScore - a.priorityScore);

  // Best available picks for Blue team's open roles
  const recommendedPicks: DraftRecommendation[] = [];
  for (const dep of blueDepletion) {
    if (bluePicks[dep.role]) continue;
    for (const champ of dep.availableComfort.slice(0, 3)) {
      const gStat = champMap.get(champ.name);
      const g3Bonus = gameNumber >= 3 && gStat && gStat.g3PlusWinRate >= 52 ? 8 : 0;
      const score = Math.round(champ.winRate * 0.6 + Math.min(28, champ.games * 1.35) + g3Bonus);
      recommendedPicks.push({
        champion: champ.name,
        role: dep.role,
        action: 'PICK',
        priorityScore: score,
        targetPlayer: dep.playerName,
        evidenceSample: `${champ.winRate}% WR (N=${champ.games}) · Global ${gStat?.winRate ?? 50}%`,
        rationale: `Secures high-confidence ${dep.role} comfort for ${dep.playerName} before Fearless pool shrinkage.`,
      });
    }
  }
  recommendedPicks.sort((a, b) => b.priorityScore - a.priorityScore);

  return {
    blueWinProbPct,
    redWinProbPct,
    lockedCount: priorGamesLocked.length,
    blueDepletion,
    redDepletion,
    recommendedBans: recommendedBans.slice(0, 5),
    recommendedPicks: recommendedPicks.slice(0, 5),
    fearlessPressureDelta,
  };
}

/**
 * Generates an actionable "How to Win" Coach Playbook eliminating spreadsheet prep chaos.
 */
export function buildSeriesPlaybook(
  ourTeam: TeamScoutingProfile,
  opponent: TeamScoutingProfile,
  globalChamps: GlobalChampionStat[]
): SeriesPlaybook {
  const baseline = evaluateFearlessDraft({
    blueTeam: ourTeam,
    redTeam: opponent,
    gameNumber: 3,
    priorGamesLocked: [],
    currentBans: [],
    bluePicks: {},
    redPicks: {},
    globalChamps,
  });

  const ourBlueAdvantage = ourTeam.blueWinRate - ourTeam.redWinRate;
  const oppRedWeakness = opponent.blueWinRate - opponent.redWinRate;
  const sideRecommendation: 'BLUE' | 'RED' = ourBlueAdvantage >= -2 || oppRedWeakness >= 4 ? 'BLUE' : 'RED';
  const sideRationale =
    sideRecommendation === 'BLUE'
      ? `Pick Blue Side in Game 1: ${ourTeam.name} holds ${ourTeam.blueWinRate}% WR on Blue (N=${ourTeam.blueGames}) while ${opponent.name} drops to ${opponent.redWinRate}% WR on Red (N=${opponent.redGames}).`
      : `Consider Red Side counter-pick: ${ourTeam.name} outperforms on Red (${ourTeam.redWinRate}% WR, N=${ourTeam.redGames}) vs Blue (${ourTeam.blueWinRate}%).`;

  // Identify opponent roles with narrowest unique champion breadth (prime Fearless Game 3-5 pinch targets)
  const fearlessPinchTargets = [...opponent.roster]
    .sort((a, b) => a.uniqueChamps - b.uniqueChamps)
    .slice(0, 3)
    .map((p) => ({
      role: p.role,
      playerName: p.name,
      riskNote: `${p.name} played ${p.uniqueChamps} unique ${p.role} champions across N=${p.games} games (${p.winRate}% WR) — top 3 picks account for ${Math.round(
        (p.topChamps.slice(0, 3).reduce((s, c) => s + c.games, 0) / Math.max(1, p.games)) * 100
      )}% of all appearances.`,
      keyChamps: p.topChamps.slice(0, 3).map((c) => `${c.name} (${c.games}g · ${c.winRate}%)`),
    }));

  // Self-scouting alerts for Cloud9 Kia (or selected ourTeam)
  const selfScoutAlerts: string[] = [];
  const ourNarrowest = [...ourTeam.roster].sort((a, b) => a.uniqueChamps - b.uniqueChamps)[0];
  if (ourNarrowest) {
    selfScoutAlerts.push(
      `Protect ${ourNarrowest.name} (${ourNarrowest.role}): narrowest roster pool (${ourNarrowest.uniqueChamps} unique champs across N=${ourNarrowest.games}); prepare 2 deep Game 4–5 pocket picks beyond ${ourNarrowest.topChamps
        .slice(0, 2)
        .map((c) => c.name)
        .join(' & ')}.`
    );
  }
  if (ourTeam.game3PlusWinRate < ourTeam.game1WinRate) {
    selfScoutAlerts.push(
      `Deep-series fatigue alert: ${ourTeam.name} drops from ${ourTeam.game1WinRate}% WR in Game 1 (N=${ourTeam.game1Games}) to ${ourTeam.game3PlusWinRate}% in Game 3+ (N=${ourTeam.game3PlusGames}). Hold at least one power comfort pick for Game 3.`
    );
  } else {
    selfScoutAlerts.push(
      `Fearless endurance edge: ${ourTeam.name} climbs to ${ourTeam.game3PlusWinRate}% WR in Game 3+ (N=${ourTeam.game3PlusGames}) vs ${ourTeam.game1WinRate}% in Game 1 — actively trade meta picks early to drag ${opponent.name} into deep pools.`
    );
  }
  if (ourTeam.redWinRate < ourTeam.blueWinRate - 5) {
    selfScoutAlerts.push(
      `Red-side prep gap: ${ourTeam.name} is ${(ourTeam.blueWinRate - ourTeam.redWinRate).toFixed(
        1
      )}% weaker on Red (${ourTeam.redWinRate}% vs ${ourTeam.blueWinRate}% Blue). Pre-script R4/R5 counter pairings.`
    );
  }

  const g3Delta = Number((ourTeam.game3PlusWinRate - opponent.game3PlusWinRate).toFixed(1));
  const game3ShiftSummary =
    g3Delta >= 0
      ? `In Game 3–5 Fearless states (20–40 champions burned), ${ourTeam.name} holds a +${g3Delta}% historical deep-series WR edge (${ourTeam.game3PlusWinRate}% across N=${ourTeam.game3PlusGames} vs ${opponent.name}'s ${opponent.game3PlusWinRate}% across N=${opponent.game3PlusGames}). Prioritize handshaking Tier-1 picks in G1–G2 to starve ${fearlessPinchTargets[0]?.playerName ?? 'their carry'} by Game 3.`
      : `${opponent.name} outperforms in deep series (${opponent.game3PlusWinRate}% WR in Game 3+, N=${opponent.game3PlusGames} vs ${ourTeam.name}'s ${ourTeam.game3PlusWinRate}%). Target ${opponent.name}'s comfort bans immediately in Game 1–2 to avoid a Game 5 pool war.`;

  return {
    ourTeam: ourTeam.name,
    opponent: opponent.name,
    sideRecommendation,
    sideRationale,
    priorityBans: baseline.recommendedBans.slice(0, 4),
    fearlessPinchTargets,
    selfScoutAlerts,
    game3ShiftSummary,
  };
}

/** Realistic Fearless Bo5 presets for 1-click judge exploration */
export const FEARLESS_GAME3_LOCKED: string[] = [
  // Game 1 (10 champs)
  "K'Sante", 'Vi', 'Azir', 'Varus', 'Rell',
  'Rumble', 'Xin Zhao', 'Orianna', 'Ezreal', 'Alistar',
  // Game 2 (10 champs)
  'Ambessa', 'Sejuani', 'Taliyah', "Kai'Sa", 'Rakan',
  'Gnar', 'Maokai', 'Ahri', 'Corki', 'Nautilus',
];

export const FEARLESS_GAME5_LOCKED: string[] = [
  ...FEARLESS_GAME3_LOCKED,
  // Game 3 (10 champs)
  'Jax', 'Skarner', 'Viktor', 'Kalista', 'Leona',
  'Renekton', 'Wukong', 'Yone', 'Miss Fortune', 'Braum',
  // Game 4 (10 champs)
  'Jayce', 'Pantheon', 'Sylas', 'Jhin', 'Neeko',
  'Aatrox', 'Nocturne', 'Aurora', 'Xayah', 'Renata Glasc',
];
