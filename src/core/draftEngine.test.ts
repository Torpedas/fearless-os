import assert from 'node:assert/strict';
import test from 'node:test';
import { GRID_AGGREGATES } from '../data/gridAggregates';
import {
  FEARLESS_GAME3_LOCKED,
  FEARLESS_GAME5_LOCKED,
  buildSeriesPlaybook,
  evaluateFearlessDraft,
  evaluateTeamPoolDepletion,
} from './draftEngine';

test('GRID aggregate corpus contains verified 2025-2026 Cloud9 Kia and global LoL stats', () => {
  assert.ok(GRID_AGGREGATES.corpus.totalValidGames >= 1500);
  const c9 = GRID_AGGREGATES.teams.find((t) => t.name === 'Cloud9 Kia');
  assert.ok(c9, 'Cloud9 Kia profile must exist');
  assert.ok(c9.games >= 100);
  assert.equal(c9.roster.length, 5);
  assert.ok(GRID_AGGREGATES.champions.length >= 40);
});

test('Hard Fearless Draft engine enforces 20-champ (G3) & 40-champ (G5) lockouts and computes depletion', () => {
  const c9 = GRID_AGGREGATES.teams.find((t) => t.name === 'Cloud9 Kia')!;
  const fly = GRID_AGGREGATES.teams.find((t) => t.name === 'FlyQuest')!;

  const g1 = evaluateFearlessDraft({
    blueTeam: c9,
    redTeam: fly,
    gameNumber: 1,
    priorGamesLocked: [],
    currentBans: ['Vi', 'Azir'],
    bluePicks: { Top: "K'Sante" },
    redPicks: { Top: 'Rumble' },
    globalChamps: GRID_AGGREGATES.champions,
  });

  const g5 = evaluateFearlessDraft({
    blueTeam: c9,
    redTeam: fly,
    gameNumber: 5,
    priorGamesLocked: FEARLESS_GAME5_LOCKED,
    currentBans: ['Viego', 'Hwei'],
    bluePicks: {},
    redPicks: {},
    globalChamps: GRID_AGGREGATES.champions,
  });

  assert.equal(g5.lockedCount, 40);
  assert.ok(g5.blueWinProbPct >= 18 && g5.blueWinProbPct <= 82);
  assert.equal(Number((g5.blueWinProbPct + g5.redWinProbPct).toFixed(1)), 100);

  // None of the recommended bans or picks may include a Fearless-locked champion
  const lockedSet = new Set([...FEARLESS_GAME5_LOCKED, 'Viego', 'Hwei']);
  for (const rec of [...g5.recommendedBans, ...g5.recommendedPicks]) {
    assert.equal(lockedSet.has(rec.champion), false, `Recommended ${rec.champion} must not be locked`);
  }

  // Depletion shrinks remaining comfort picks in G5 vs G1
  const g1Avg = g1.redDepletion.reduce((a, r) => a + r.remainingComfort, 0);
  const g5Avg = g5.redDepletion.reduce((a, r) => a + r.remainingComfort, 0);
  assert.ok(g5Avg < g1Avg, 'Game 5 Fearless pool must be more depleted than Game 1');

  const g3Dep = evaluateTeamPoolDepletion(fly, new Set(FEARLESS_GAME3_LOCKED));
  assert.equal(g3Dep.length, 5);
});

test('Series Playbook generator produces data-backed Cloud9 Kia vs opponent scouting brief', () => {
  const c9 = GRID_AGGREGATES.teams.find((t) => t.name === 'Cloud9 Kia')!;
  const fly = GRID_AGGREGATES.teams.find((t) => t.name === 'FlyQuest')!;

  const playbook = buildSeriesPlaybook(c9, fly, GRID_AGGREGATES.champions);
  assert.equal(playbook.ourTeam, 'Cloud9 Kia');
  assert.equal(playbook.opponent, 'FlyQuest');
  assert.ok(playbook.priorityBans.length >= 3);
  assert.equal(playbook.fearlessPinchTargets.length, 3);
  assert.ok(playbook.selfScoutAlerts.length >= 2);
  assert.ok(playbook.sideRationale.includes('N='));
});
