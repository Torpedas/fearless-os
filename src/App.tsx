import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Cpu,
  Download,
  Flame,
  Lock,
  RotateCcw,
  Shield,
  ShieldAlert,
  Sparkles,
  Swords,
  Target,
  TrendingUp,
} from 'lucide-react';
import { GRID_AGGREGATES } from './data/gridAggregates';
import {
  FEARLESS_GAME3_LOCKED,
  FEARLESS_GAME5_LOCKED,
  ROLES,
  buildSeriesPlaybook,
  evaluateFearlessDraft,
} from './core/draftEngine';
import type { RoleName } from './core/types';
import { FearlessEnduranceSvg } from './components/FearlessEnduranceSvg';

type TabId = 'draft' | 'scouting' | 'playbook' | 'workflow';

function getInitialTab(): TabId {
  if (typeof window === 'undefined') return 'draft';
  const t = new URLSearchParams(window.location.search).get('tab');
  if (t === 'draft' || t === 'scouting' || t === 'playbook' || t === 'workflow') return t;
  return 'draft';
}

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>(getInitialTab);

  // Selected teams
  const [blueTeamName, setBlueTeamName] = useState<string>('Cloud9 Kia');
  const [redTeamName, setRedTeamName] = useState<string>('FlyQuest');

  // Fearless Draft Bo5 simulator state (default to realistic Game 3 state so judges see Fearless lockouts immediately!)
  const [gameNumber, setGameNumber] = useState<number>(3);
  const [priorLocked, setPriorLocked] = useState<string[]>(FEARLESS_GAME3_LOCKED);
  const [currentBans, setCurrentBans] = useState<string[]>(['Skarner', 'Aurora']);
  const [bluePicks, setBluePicks] = useState<Partial<Record<RoleName, string>>>({
    Top: 'Gwen',
    Jungle: 'Wukong',
  });
  const [redPicks, setRedPicks] = useState<Partial<Record<RoleName, string>>>({
    Top: 'Renekton',
    Mid: 'Viktor',
  });

  const teams = GRID_AGGREGATES.teams;
  const blueTeam = useMemo(() => teams.find((t) => t.name === blueTeamName) ?? teams[0], [blueTeamName, teams]);
  const redTeam = useMemo(() => teams.find((t) => t.name === redTeamName) ?? teams[1], [redTeamName, teams]);

  const draftEval = useMemo(
    () =>
      evaluateFearlessDraft({
        blueTeam,
        redTeam,
        gameNumber,
        priorGamesLocked: priorLocked,
        currentBans,
        bluePicks,
        redPicks,
        globalChamps: GRID_AGGREGATES.champions,
      }),
    [blueTeam, redTeam, gameNumber, priorLocked, currentBans, bluePicks, redPicks]
  );

  const playbook = useMemo(
    () => buildSeriesPlaybook(blueTeam, redTeam, GRID_AGGREGATES.champions),
    [blueTeam, redTeam]
  );

  const fearlessRisers = useMemo(
    () =>
      [...GRID_AGGREGATES.champions]
        .filter((c) => c.g3PlusGames >= 12)
        .map((c) => ({ ...c, delta: Number((c.g3PlusWinRate - c.winRate).toFixed(1)) }))
        .sort((a, b) => b.delta - a.delta)
        .slice(0, 8),
    []
  );

  const switchTab = (tab: TabId) => {
    setActiveTab(tab);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('tab', tab);
      window.history.replaceState({}, '', url.toString());
    }
  };

  const applyPreset = (g: 1 | 3 | 5) => {
    setGameNumber(g);
    if (g === 1) {
      setPriorLocked([]);
      setCurrentBans([]);
      setBluePicks({});
      setRedPicks({});
    } else if (g === 3) {
      setPriorLocked(FEARLESS_GAME3_LOCKED);
      setCurrentBans(['Skarner', 'Aurora']);
      setBluePicks({ Top: 'Gwen', Jungle: 'Wukong' });
      setRedPicks({ Top: 'Renekton', Mid: 'Viktor' });
    } else {
      setPriorLocked(FEARLESS_GAME5_LOCKED);
      setCurrentBans(['Viego', 'Hwei', 'Poppy']);
      setBluePicks({ Top: 'Sion' });
      setRedPicks({ Jungle: 'Lee Sin' });
    }
  };

  const addBan = (champ: string) => {
    if (currentBans.includes(champ) || currentBans.length >= 10) return;
    setCurrentBans((prev) => [...prev, champ]);
  };

  const addBluePick = (role: RoleName, champ: string) => {
    setBluePicks((prev) => ({ ...prev, [role]: champ }));
  };

  const exportPlaybookMd = () => {
    const md = [
      `# FearlessOS Series Prep Playbook: ${playbook.ourTeam} vs ${playbook.opponent}`,
      `> Computed from official GRID 2025–2026 LoL corpus (${GRID_AGGREGATES.corpus.totalValidGames} valid pro games)`,
      '',
      `## Side Selection Recommendation: ${playbook.sideRecommendation} SIDE`,
      playbook.sideRationale,
      '',
      `## Game 3–5 Fearless Draft Shift`,
      playbook.game3ShiftSummary,
      '',
      `## Priority Bans`,
      ...playbook.priorityBans.map(
        (b, i) => `${i + 1}. **Ban ${b.champion}** (${b.role} · ${b.targetPlayer}) — ${b.rationale} [${b.evidenceSample}]`
      ),
      '',
      `## Opponent Fearless Pool Pinch Targets (Games 3–5)`,
      ...playbook.fearlessPinchTargets.map(
        (t) => `- **${t.playerName} (${t.role}):** ${t.riskNote} Key picks: ${t.keyChamps.join(', ')}`
      ),
      '',
      `## ${playbook.ourTeam} Self-Scouting Alerts`,
      ...playbook.selfScoutAlerts.map((a) => `- ${a}`),
    ].join('\n');
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fearlessos-${playbook.ourTeam.toLowerCase().replace(/\s+/g, '-')}-vs-${playbook.opponent
      .toLowerCase()
      .replace(/\s+/g, '-')}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-[#060a13] text-slate-100 antialiased">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-slate-800/90 bg-[#060a13]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-sky-400/50 bg-gradient-to-br from-sky-500/30 to-blue-600/15 shadow-lg shadow-sky-500/10">
              <Swords className="h-5 w-5 text-sky-300" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-extrabold tracking-tight text-white">FearlessOS</h1>
                <span className="rounded-full border border-sky-400/40 bg-sky-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-sky-300">
                  CLOUD9 × JETBRAINS
                </span>
                <span className="hidden rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-300 sm:inline-block">
                  GRID {GRID_AGGREGATES.corpus.totalValidGames.toLocaleString()} Pro Games
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                League of Legends Hard Fearless Draft Bo5 Simulator, Macro Scouting &amp; Cloud9 Kia Series Prep Workbench
              </p>
            </div>
          </div>

          <nav className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'draft' as TabId, label: 'Fearless Draft Bo5', icon: Flame },
              { id: 'scouting' as TabId, label: 'Macro & Self-Scout', icon: BarChart3 },
              { id: 'playbook' as TabId, label: 'How to Win Playbook', icon: Target },
              { id: 'workflow' as TabId, label: 'JetBrains AI & GRID', icon: Cpu },
            ].map(({ id, label, icon: Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  onClick={() => switchTab(id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? 'border-sky-400/70 bg-sky-500/20 text-white shadow-sm shadow-sky-500/20'
                      : 'border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-700 hover:text-white'
                  }`}
                >
                  <Icon className={`h-3.5 w-3.5 ${active ? 'text-sky-300' : 'text-slate-400'}`} />
                  {label}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-5 sm:px-6">
        {/* Global Matchup Control Bar (visible on Draft, Scouting, Playbook) */}
        {activeTab !== 'workflow' && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/75 px-4 py-3">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-sky-400" />
                <span className="font-mono text-[11px] font-bold text-sky-300">BLUE / OUR TEAM:</span>
                <select
                  value={blueTeamName}
                  onChange={(e) => setBlueTeamName(e.target.value)}
                  className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs font-semibold text-white focus:border-sky-400 focus:outline-none"
                >
                  {teams.map((t) => (
                    <option key={t.name} value={t.name}>
                      {t.name} ({t.region} · {t.games}g)
                    </option>
                  ))}
                </select>
              </div>

              <span className="font-mono text-xs font-bold text-slate-500">VS</span>

              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
                <span className="font-mono text-[11px] font-bold text-rose-300">RED / OPPONENT:</span>
                <select
                  value={redTeamName}
                  onChange={(e) => setRedTeamName(e.target.value)}
                  className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs font-semibold text-white focus:border-rose-400 focus:outline-none"
                >
                  {teams.map((t) => (
                    <option key={t.name} value={t.name}>
                      {t.name} ({t.region} · {t.games}g)
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {activeTab === 'draft' && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400">Fearless State:</span>
                {[
                  { g: 1 as const, label: 'G1 Fresh (0)' },
                  { g: 3 as const, label: 'G3 Fearless (20 Locked)' },
                  { g: 5 as const, label: 'G5 Silver Scrapes (40)' },
                ].map((p) => (
                  <button
                    key={p.g}
                    onClick={() => applyPreset(p.g)}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                      gameNumber === p.g
                        ? 'border-sky-400/60 bg-sky-500/20 text-sky-200'
                        : 'border-slate-700 bg-slate-950 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
                <button
                  onClick={() => applyPreset(1)}
                  title="Reset draft"
                  className="rounded-lg border border-slate-700 bg-slate-950 p-1.5 text-slate-400 hover:text-white"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        )}

        {/* ================= TAB 1: FEARLESS DRAFT BO5 SIMULATOR ================= */}
        {activeTab === 'draft' && (
          <div className="space-y-4">
            {/* Live Win Probability & Fearless Pressure Gauge */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-4">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-sky-300">
                    {blueTeam.name} ({draftEval.blueWinProbPct}%)
                  </span>
                  <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[10px] text-slate-300">
                    GAME {gameNumber} · {draftEval.lockedCount} FEARLESS LOCKED · {currentBans.length} BANS
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-[11px] text-slate-400">
                    Pool Pressure Edge:{' '}
                    <strong className={draftEval.fearlessPressureDelta >= 0 ? 'text-sky-300' : 'text-rose-300'}>
                      {draftEval.fearlessPressureDelta >= 0 ? '+' : ''}
                      {draftEval.fearlessPressureDelta}%
                    </strong>
                  </span>
                  <span className="font-mono text-xs font-bold text-rose-300">
                    {redTeam.name} ({draftEval.redWinProbPct}%)
                  </span>
                </div>
              </div>
              <div className="flex h-3.5 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full bg-gradient-to-r from-sky-500 to-cyan-400 transition-all duration-300"
                  style={{ width: `${draftEval.blueWinProbPct}%` }}
                />
                <div
                  className="h-full bg-gradient-to-r from-rose-500 to-amber-500 transition-all duration-300"
                  style={{ width: `${draftEval.redWinProbPct}%` }}
                />
              </div>
            </div>

            {/* 3-Column Draft Workbench */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              {/* Blue Side Pool Depletion */}
              <div className="rounded-2xl border border-sky-500/30 bg-slate-900/75 p-4 lg:col-span-4">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-sky-300">
                    <Shield className="h-4 w-4" /> {blueTeam.name} · Blue Pool
                  </h2>
                  <span className="font-mono text-[10px] text-slate-400">
                    Blue WR {blueTeam.blueWinRate}% (N={blueTeam.blueGames})
                  </span>
                </div>
                <div className="space-y-2">
                  {draftEval.blueDepletion.map((d) => (
                    <div key={d.role} className="rounded-xl border border-slate-800 bg-slate-950/80 p-2.5">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="rounded bg-sky-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-sky-300">
                            {d.role}
                          </span>
                          <span className="text-xs font-bold text-white">{d.playerName}</span>
                        </div>
                        <span
                          className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                            d.pinchRisk === 'CRITICAL'
                              ? 'bg-rose-500/20 text-rose-300'
                              : d.pinchRisk === 'WARNING'
                                ? 'bg-amber-500/20 text-amber-300'
                                : 'bg-emerald-500/20 text-emerald-300'
                          }`}
                        >
                          {d.remainingComfort}/{d.totalComfort} left
                        </span>
                      </div>
                      <div className="mt-1.5 flex items-center justify-between text-[11px]">
                        <span className="text-slate-400">
                          Picked:{' '}
                          <strong className="text-sky-200">{bluePicks[d.role] ?? 'Open slot'}</strong>
                        </span>
                        <span className="truncate font-mono text-[10px] text-slate-500">
                          Open: {d.availableComfort.slice(0, 2).map((c) => c.name).join(', ') || 'Pinched!'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Center: Data-Backed Coach Recommendations (Click to Pick / Ban) */}
              <div className="space-y-4 lg:col-span-4">
                <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-4">
                  <h2 className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-rose-300">
                    <ShieldAlert className="h-4 w-4" /> High-Leverage Target Bans vs {redTeam.name}
                  </h2>
                  <div className="space-y-2">
                    {draftEval.recommendedBans.slice(0, 3).map((rec) => (
                      <div
                        key={`ban-${rec.champion}`}
                        className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-2.5 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-white">
                            BAN {rec.champion}{' '}
                            <span className="font-mono text-[10px] text-rose-300">({rec.role})</span>
                          </span>
                          <button
                            onClick={() => addBan(rec.champion)}
                            className="rounded bg-rose-500 px-2 py-0.5 font-mono text-[10px] font-bold text-white hover:bg-rose-400"
                          >
                            + Ban
                          </button>
                        </div>
                        <p className="mt-1 text-[11px] text-slate-200">{rec.rationale}</p>
                        <div className="mt-1 font-mono text-[10px] text-rose-200/80">{rec.evidenceSample}</div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-4">
                  <h2 className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-300">
                    <Sparkles className="h-4 w-4" /> Recommended {blueTeam.name} Picks
                  </h2>
                  <div className="space-y-2">
                    {draftEval.recommendedPicks.slice(0, 3).map((rec) => (
                      <div
                        key={`pick-${rec.champion}`}
                        className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-2.5 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-white">
                            PICK {rec.champion}{' '}
                            <span className="font-mono text-[10px] text-emerald-300">({rec.role})</span>
                          </span>
                          <button
                            onClick={() => addBluePick(rec.role, rec.champion)}
                            className="rounded bg-emerald-400 px-2 py-0.5 font-mono text-[10px] font-bold text-slate-950 hover:bg-emerald-300"
                          >
                            + Lock
                          </button>
                        </div>
                        <p className="mt-1 text-[11px] text-slate-200">{rec.rationale}</p>
                        <div className="mt-1 font-mono text-[10px] text-emerald-200/80">{rec.evidenceSample}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Red Side Pool Depletion */}
              <div className="rounded-2xl border border-rose-500/30 bg-slate-900/75 p-4 lg:col-span-4">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-rose-300">
                    <AlertTriangle className="h-4 w-4" /> {redTeam.name} · Red Pool
                  </h2>
                  <span className="font-mono text-[10px] text-slate-400">
                    Red WR {redTeam.redWinRate}% (N={redTeam.redGames})
                  </span>
                </div>
                <div className="space-y-2">
                  {draftEval.redDepletion.map((d) => (
                    <div key={d.role} className="rounded-xl border border-slate-800 bg-slate-950/80 p-2.5">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="rounded bg-rose-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-rose-300">
                            {d.role}
                          </span>
                          <span className="text-xs font-bold text-white">{d.playerName}</span>
                        </div>
                        <span
                          className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                            d.pinchRisk === 'CRITICAL'
                              ? 'bg-rose-500/20 text-rose-300'
                              : d.pinchRisk === 'WARNING'
                                ? 'bg-amber-500/20 text-amber-300'
                                : 'bg-emerald-500/20 text-emerald-300'
                          }`}
                        >
                          {d.pinchRisk} · {d.remainingComfort}/{d.totalComfort}
                        </span>
                      </div>
                      <div className="mt-1.5 flex items-center justify-between text-[11px]">
                        <span className="text-slate-400">
                          Picked:{' '}
                          <strong className="text-rose-200">{redPicks[d.role] ?? 'Open slot'}</strong>
                        </span>
                        <span className="truncate font-mono text-[10px] text-slate-500">
                          Burned: {d.lockedComfort.slice(0, 3).join(', ') || 'None'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Fearless Lockout Vault Strip */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 px-4 py-3">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="flex items-center gap-1.5 font-mono font-bold text-amber-300">
                  <Lock className="h-3.5 w-3.5" /> Hard Fearless Burned Champions ({priorLocked.length}) + Active Bans ({currentBans.length})
                </span>
                <span className="font-mono text-[10px] text-slate-400">
                  Unavailable to BOTH teams for the remainder of the Bo5 series
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {priorLocked.map((c) => (
                  <span
                    key={`lock-${c}`}
                    className="rounded-md border border-slate-700 bg-slate-950 px-2 py-0.5 font-mono text-[10px] text-slate-400 line-through"
                  >
                    {c}
                  </span>
                ))}
                {currentBans.map((c) => (
                  <span
                    key={`curban-${c}`}
                    className="rounded-md border border-rose-500/40 bg-rose-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-rose-200"
                  >
                    BAN: {c}
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ================= TAB 2: MACRO SCOUTING & SELF-SCOUTING DOSSIER ================= */}
        {activeTab === 'scouting' && (
          <div className="space-y-4">
            {/* Team KPI Strip */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {[
                {
                  label: `${blueTeam.name} WR`,
                  value: `${blueTeam.winRate}%`,
                  sub: `${blueTeam.wins}W–${blueTeam.games - blueTeam.wins}L (${blueTeam.seriesCount} series)`,
                  tone: 'text-sky-300',
                },
                {
                  label: 'Blue Side WR',
                  value: `${blueTeam.blueWinRate}%`,
                  sub: `N=${blueTeam.blueGames} games`,
                  tone: 'text-cyan-300',
                },
                {
                  label: 'Red Side WR',
                  value: `${blueTeam.redWinRate}%`,
                  sub: `N=${blueTeam.redGames} games`,
                  tone: blueTeam.redWinRate < blueTeam.blueWinRate - 8 ? 'text-amber-300' : 'text-emerald-300',
                },
                {
                  label: 'Game 1 WR',
                  value: `${blueTeam.game1WinRate}%`,
                  sub: `N=${blueTeam.game1Games} openers`,
                  tone: 'text-emerald-300',
                },
                {
                  label: 'Game 3–5 WR',
                  value: `${blueTeam.game3PlusWinRate}%`,
                  sub: `N=${blueTeam.game3PlusGames} Fearless deep`,
                  tone: blueTeam.game3PlusWinRate >= 55 ? 'text-emerald-300' : 'text-rose-400',
                },
                {
                  label: 'Unique Champs',
                  value: `${blueTeam.uniqueTeamChamps}`,
                  sub: 'Team Fearless depth',
                  tone: 'text-sky-300',
                },
              ].map((kpi) => (
                <div key={kpi.label} className="rounded-xl border border-slate-800 bg-slate-900/75 p-3">
                  <div className="truncate text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    {kpi.label}
                  </div>
                  <div className={`mt-1 font-mono text-xl font-extrabold ${kpi.tone}`}>{kpi.value}</div>
                  <div className="mt-0.5 text-[10px] text-slate-500">{kpi.sub}</div>
                </div>
              ))}
            </div>

            {/* Endurance SVG + Fearless Meta Risers */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <FearlessEnduranceSvg team={blueTeam} opponent={redTeam} />
              </div>

              <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-4 lg:col-span-5">
                <h2 className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-300">
                  <TrendingUp className="h-4 w-4" /> Global Game 3–5 Fearless Risers (N=1,697)
                </h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-left font-mono text-xs">
                    <thead>
                      <tr className="border-b border-slate-800 text-[10px] text-slate-400">
                        <th className="py-1.5">Champion</th>
                        <th className="px-2 py-1.5">Role</th>
                        <th className="px-2 py-1.5 text-right">Overall</th>
                        <th className="px-2 py-1.5 text-right">G3+ WR</th>
                        <th className="pl-2 py-1.5 text-right">Delta</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {fearlessRisers.map((c) => (
                        <tr key={c.name} className="hover:bg-slate-800/40">
                          <td className="py-1.5 font-semibold text-white">{c.name}</td>
                          <td className="px-2 py-1.5 text-slate-400">{c.role}</td>
                          <td className="px-2 py-1.5 text-right text-slate-300">{c.winRate}%</td>
                          <td className="px-2 py-1.5 text-right font-bold text-emerald-300">
                            {c.g3PlusWinRate}% <span className="text-[10px] text-slate-500">({c.g3PlusGames})</span>
                          </td>
                          <td className="pl-2 py-1.5 text-right font-bold text-sky-300">
                            {c.delta >= 0 ? `+${c.delta}%` : `${c.delta}%`}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* 5-Player Roster Comfort Matrix */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-xs font-bold uppercase tracking-wider text-sky-300">
                  {blueTeam.name} Verified 2025–2026 Roster Champion Pools (Official GRID Aggregates)
                </h2>
                <span className="font-mono text-[10px] text-slate-400">
                  Sorted by pro game volume · hover-free coach view
                </span>
              </div>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-5">
                {blueTeam.roster.map((p) => (
                  <div key={p.name} className="rounded-xl border border-slate-800 bg-slate-950/85 p-3">
                    <div className="flex items-center justify-between">
                      <span className="rounded bg-sky-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-sky-300">
                        {p.role}
                      </span>
                      <span className="font-mono text-[10px] text-slate-400">{p.uniqueChamps} unique</span>
                    </div>
                    <div className="mt-1.5 text-sm font-extrabold text-white">{p.name}</div>
                    <div className="text-[11px] text-slate-400">
                      {p.winRate}% WR · N={p.games} games
                    </div>
                    <div className="mt-2.5 space-y-1.5">
                      {p.topChamps.slice(0, 5).map((c) => (
                        <div key={c.name} className="flex items-center justify-between font-mono text-[11px]">
                          <span className="truncate text-slate-200">{c.name}</span>
                          <span className={c.winRate >= 60 ? 'font-bold text-emerald-300' : 'text-slate-400'}>
                            {c.winRate}% ({c.games})
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ================= TAB 3: "HOW TO WIN" SERIES PREP PLAYBOOK ================= */}
        {activeTab === 'playbook' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sky-500/40 bg-gradient-to-r from-sky-500/15 to-slate-900 p-4">
              <div>
                <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-sky-300">
                  Automated Coach Series Prep Dossier · Eliminates Spreadsheet Chaos
                </div>
                <h2 className="mt-1 text-lg font-extrabold text-white">
                  How {playbook.ourTeam} Beats {playbook.opponent} in a Hard Fearless Bo5
                </h2>
              </div>
              <button
                onClick={exportPlaybookMd}
                className="inline-flex items-center gap-1.5 rounded-xl bg-sky-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-sky-300"
              >
                <Download className="h-4 w-4" /> Export Coach Brief (.md)
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-6">
                <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-sky-300">
                      1. Side Selection Strategy
                    </h3>
                    <span className="rounded-full bg-sky-500/20 px-2.5 py-0.5 font-mono text-[11px] font-bold text-sky-300">
                      RECOMMENDED: {playbook.sideRecommendation} SIDE
                    </span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-slate-200">{playbook.sideRationale}</p>
                </div>

                <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-4">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300">
                    2. Game 3–5 Fearless Draft Shift
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-slate-200">{playbook.game3ShiftSummary}</p>
                </div>

                <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-4">
                  <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-emerald-300">
                    3. {playbook.ourTeam} Self-Scouting Protection Plan
                  </h3>
                  <ul className="space-y-2 text-xs text-slate-200">
                    {playbook.selfScoutAlerts.map((alert, idx) => (
                      <li key={idx} className="flex items-start gap-2 rounded-xl border border-slate-800 bg-slate-950/80 p-2.5">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                        <span className="leading-relaxed">{alert}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="space-y-4 lg:col-span-6">
                <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-4">
                  <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-rose-300">
                    4. Priority Target Bans vs {playbook.opponent}
                  </h3>
                  <div className="space-y-2">
                    {playbook.priorityBans.map((b, i) => (
                      <div key={b.champion} className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs">
                        <div className="flex items-center justify-between font-bold text-white">
                          <span>
                            #{i + 1} Ban {b.champion} ({b.role} · {b.targetPlayer})
                          </span>
                          <span className="font-mono text-[10px] text-rose-200">{b.evidenceSample}</span>
                        </div>
                        <p className="mt-1 text-[11px] text-slate-300">{b.rationale}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-4">
                  <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-sky-300">
                    5. Opponent Fearless Pool Pinch Targets (Narrowest Breadth)
                  </h3>
                  <div className="space-y-2">
                    {playbook.fearlessPinchTargets.map((t) => (
                      <div key={t.playerName} className="rounded-xl border border-slate-800 bg-slate-950/80 p-3 text-xs">
                        <div className="font-bold text-white">
                          {t.playerName} <span className="font-mono text-[10px] text-sky-300">({t.role})</span>
                        </div>
                        <p className="mt-1 text-[11px] leading-relaxed text-slate-300">{t.riskNote}</p>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {t.keyChamps.map((kc) => (
                            <span
                              key={kc}
                              className="rounded border border-slate-700 bg-slate-900 px-2 py-0.5 font-mono text-[10px] text-amber-200"
                            >
                              {kc}
                            </span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ================= TAB 4: JETBRAINS AI WORKFLOW & GRID PIPELINE ================= */}
        {activeTab === 'workflow' && (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-7">
              <div className="rounded-2xl border border-sky-500/30 bg-slate-900/80 p-5">
                <div className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-sky-300">
                  <BookOpen className="h-4 w-4" /> Best AI-Powered Workflow Story · JetBrains Air + GRID Pipeline
                </div>
                <h2 className="mt-2 text-lg font-extrabold text-white">
                  How JetBrains Air &amp; Structured Engineering Accelerated FearlessOS
                </h2>
                <p className="mt-2 text-xs leading-relaxed text-slate-300">
                  Built for the <strong>Cloud9 × JetBrains: Sky&apos;s The Limit Hackathon 2026</strong>, FearlessOS combines
                  JetBrains Air workspace orchestration with strict TypeScript architecture, zero-redistribution GRID data
                  streaming, and automated unit verification.
                </p>

                <div className="mt-4 space-y-2.5 text-xs">
                  {[
                    {
                      step: '01 · Schema & License Guardrails First',
                      text: 'Parsed cloud9esports/stl-hackathon-2026-grid-starter/AGENTS.md & meta tables via an external STL_DATA_DIR path with strict .gitignore rules so zero raw .zst/.jsonl/CSV data is ever committed.',
                    },
                    {
                      step: '02 · Real 1,697-Game Aggregate Extraction',
                      text: 'Authored pipeline/build_aggregates.py to filter session_valid==True & finished==True across 728 LCK/LEC/LTA/LCS series, uncovering Cloud9 Kia’s 72.5% Blue vs 54.8% Red split and -11.1% Game 3+ Fearless drop-off.',
                    },
                    {
                      step: '03 · JetBrains Air Workspace + Automated Verification',
                      text: 'Configured JetBrains project metadata (.idea/ + .air/) and ran deterministic TypeScript type-checking (tsc --noEmit), Node native unit tests (draftEngine.test.ts), and Vite production bundling on every iteration.',
                    },
                    {
                      step: '04 · Zero-Decompression .jsonl.zst Series Streaming',
                      text: 'Built pipeline/stream_series.py using zstd streaming so coaches can inspect any 1 GB uncompressed GRID match feed in seconds without exhausting local disk space.',
                    },
                  ].map((item) => (
                    <div key={item.step} className="rounded-xl border border-slate-800 bg-slate-950/85 p-3">
                      <div className="font-mono text-[11px] font-bold text-sky-300">{item.step}</div>
                      <p className="mt-1 leading-relaxed text-slate-300">{item.text}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-4 lg:col-span-5">
              <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
                <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-emerald-300">
                  Run Locally Against Official GRID Starter Kit
                </h3>
                <pre className="mt-3 overflow-x-auto rounded-xl border border-slate-800 bg-slate-950 p-3 font-mono text-[11px] leading-relaxed text-emerald-300">
{`# 1. Clone official GRID data OUTSIDE project repo
git clone --filter=blob:none --sparse \\
  https://github.com/cloud9esports/stl-hackathon-2026-grid-starter.git
cd stl-hackathon-2026-grid-starter
git sparse-checkout set meta lol

# 2. Rebuild aggregate stats from STL_DATA_DIR
cd ../fearless-os
STL_DATA_DIR=../stl-hackathon-2026-grid-starter \\
  python pipeline/build_aggregates.py

# 3. Stream any .jsonl.zst series without decompressing
STL_DATA_DIR=../stl-hackathon-2026-grid-starter \\
  python pipeline/stream_series.py --series 2754341

# 4. Run full type-check, unit tests & UI build
npm run verify`}
                </pre>
              </div>

              <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 text-xs text-slate-300">
                <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-sky-300">
                  Corpus Coverage Verified
                </h3>
                <ul className="mt-2 space-y-1.5">
                  <li>• <strong>{GRID_AGGREGATES.corpus.totalValidGames.toLocaleString()}</strong> valid finished LoL games ({GRID_AGGREGATES.corpus.totalSeries} series)</li>
                  <li>• <strong>Cloud9 Kia:</strong> 142 games across 53 series (Thanatos, Blaber, Loki/APA, Zven/Tactical, Vulcan)</li>
                  <li>• <strong>Bo5 Fearless Depth:</strong> G1 ({GRID_AGGREGATES.corpus.game1Count}), G2 ({GRID_AGGREGATES.corpus.game2Count}), G3 ({GRID_AGGREGATES.corpus.game3Count}), G4 ({GRID_AGGREGATES.corpus.game4Count}), G5 ({GRID_AGGREGATES.corpus.game5Count})</li>
                  <li>• <strong>Global Blue Side WR:</strong> {GRID_AGGREGATES.corpus.globalBlueWinRate}%</li>
                  <li>
                    • <strong>Strict License Compliance:</strong> Zero GRID <code className="font-mono text-sky-300">.zst</code> / <code className="font-mono text-sky-300">.jsonl</code> / <code className="font-mono text-sky-300">.csv</code> files in git.
                  </li>
                </ul>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
