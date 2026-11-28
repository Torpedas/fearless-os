import React from 'react';
import type { TeamScoutingProfile } from '../core/types';

interface Props {
  team: TeamScoutingProfile;
  opponent?: TeamScoutingProfile;
}

export const FearlessEnduranceSvg: React.FC<Props> = ({ team, opponent }) => {
  const points = (t: TeamScoutingProfile) => [
    { label: 'Game 1 (0 Burned)', wr: t.game1WinRate, n: t.game1Games },
    { label: 'Game 2 (10 Burned)', wr: t.game2WinRate, n: t.game2Games },
    { label: 'Game 3–5 (20–40 Burned)', wr: t.game3PlusWinRate, n: t.game3PlusGames },
  ];

  const primary = points(team);
  const comp = opponent ? points(opponent) : null;

  const w = 640;
  const h = 236;
  const left = 96;
  const right = 96;
  const top = 30;
  const bottom = 44;
  const plotW = w - left - right;
  const plotH = h - top - bottom;

  const toX = (idx: number) => left + (idx / 2) * plotW;
  const toY = (wr: number) => top + ((100 - Math.max(20, Math.min(90, wr))) / 70) * plotH;

  const toPath = (pts: { wr: number }[]) =>
    pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toY(p.wr).toFixed(1)}`).join(' ');

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-950/90 p-4">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-mono font-bold uppercase tracking-wider text-sky-300">
          Fearless Draft Endurance Curve (Win Rate by Series Depth · Official GRID 2025–2026)
        </span>
        <div className="flex items-center gap-3 text-[11px]">
          <span className="inline-flex items-center gap-1.5 text-sky-300">
            <span className="h-2.5 w-2.5 rounded-full bg-sky-400" /> {team.name}
          </span>
          {opponent && (
            <span className="inline-flex items-center gap-1.5 text-amber-300">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-400" /> {opponent.name}
            </span>
          )}
        </div>
      </div>

      <svg viewBox={`0 0 ${w} ${h}`} className="w-full">
        {/* Horizontal WR grid lines */}
        {[20, 40, 50, 60, 80].map((val) => {
          const y = toY(val);
          const isMid = val === 50;
          return (
            <g key={val}>
              <line
                x1={left}
                y1={y}
                x2={w - right}
                y2={y}
                stroke={isMid ? '#334155' : '#1e293b'}
                strokeDasharray={isMid ? '4 4' : '2 3'}
                strokeWidth={isMid ? 1.5 : 1}
              />
              <text x={left - 10} y={y + 3.5} textAnchor="end" fill="#64748b" fontSize="10" fontFamily="monospace">
                {val}%
              </text>
            </g>
          );
        })}

        {/* Opponent curve */}
        {comp && (
          <>
            <path d={toPath(comp)} fill="none" stroke="#f59e0b" strokeWidth={2.5} strokeDasharray="6 4" />
            {comp.map((p, i) => {
              const above = p.wr >= primary[i].wr;
              return (
                <g key={`opp-${i}`}>
                  <circle cx={toX(i)} cy={toY(p.wr)} r={5} fill="#0f172a" stroke="#f59e0b" strokeWidth={2.5} />
                  <text
                    x={toX(i)}
                    y={above ? toY(p.wr) - 11 : toY(p.wr) + 18}
                    textAnchor="middle"
                    fill="#fbbf24"
                    fontSize="10"
                    fontFamily="monospace"
                    fontWeight="700"
                  >
                    {p.wr}% (N={p.n})
                  </text>
                </g>
              );
            })}
          </>
        )}

        {/* Primary team curve */}
        <path d={toPath(primary)} fill="none" stroke="#38bdf8" strokeWidth={3} />
        {primary.map((p, i) => {
          const above = !comp || p.wr > comp[i].wr;
          return (
            <g key={`pri-${i}`}>
              <circle cx={toX(i)} cy={toY(p.wr)} r={5.5} fill="#38bdf8" stroke="#060a13" strokeWidth={2} />
              <text
                x={toX(i)}
                y={above ? toY(p.wr) - 11 : toY(p.wr) + 18}
                textAnchor="middle"
                fill="#e0f2fe"
                fontSize="11"
                fontFamily="monospace"
                fontWeight="700"
              >
                {p.wr}% (N={p.n})
              </text>
              <text
                x={toX(i)}
                y={h - 14}
                textAnchor="middle"
                fill="#94a3b8"
                fontSize="11"
                fontWeight="600"
              >
                {p.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};
