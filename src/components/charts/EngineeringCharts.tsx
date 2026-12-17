import React, { useRef, useState } from 'react';
import { Download } from 'lucide-react';
import { exportCsvRows, exportPngFromElement } from '../../utils/exportUtils';

export interface SeriesSpec {
  name: string;
  color: string;
  dashed?: boolean;
  data: Array<{ x: number; y: number }>;
}

interface LineChartProps {
  title: string;
  xLabel: string;
  yLabel: string;
  series: SeriesSpec[];
  isDark?: boolean;
  height?: number;
  showDiagonal?: boolean;
}

export const ScientificLineChart: React.FC<LineChartProps> = ({
  title,
  xLabel,
  yLabel,
  series,
  isDark = false,
  height = 290,
  showDiagonal = false,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [hoverPt, setHoverPt] = useState<{ x: number; y: number; label: string; px: number; py: number } | null>(null);

  const allPts = series.flatMap((s) => s.data);
  if (allPts.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-6 text-center text-xs text-slate-500">
        Insufficient valid data to plot {title}.
      </div>
    );
  }

  const W = 640;
  const H = height;
  const pad = { top: 24, right: 24, bottom: 44, left: 58 };
  const plotW = W - pad.left - pad.right;
  const plotH = H - pad.top - pad.bottom;

  let minX = Math.min(...allPts.map((p) => p.x));
  let maxX = Math.max(...allPts.map((p) => p.x));
  let minY = Math.min(...allPts.map((p) => p.y));
  let maxY = Math.max(...allPts.map((p) => p.y));

  if (minX === maxX) { minX -= 1; maxX += 1; }
  if (minY === maxY) { minY -= 1; maxY += 1; }
  const yPad = (maxY - minY) * 0.08;
  minY -= yPad;
  maxY += yPad;

  const toX = (v: number) => pad.left + ((v - minX) / (maxX - minX)) * plotW;
  const toY = (v: number) => pad.top + plotH - ((v - minY) / (maxY - minY)) * plotH;

  const ticks = 5;
  const gridColor = isDark ? '#1e293b' : '#e2e8f0';
  const textColor = isDark ? '#94a3b8' : '#475569';

  const handleExportCsv = () => {
    const rows: Array<Record<string, string | number>> = [];
    series.forEach((s) => {
      s.data.forEach((pt) => rows.push({ Series: s.name, [xLabel]: pt.x, [yLabel]: pt.y }));
    });
    exportCsvRows(rows, `${title.toLowerCase().replace(/\s+/g, '_')}.csv`);
  };

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">{title}</div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-[11px] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Download className="w-3 h-3" />
            CSV
          </button>
          <button
            onClick={() => exportPngFromElement(svgRef.current, `${title.toLowerCase().replace(/\s+/g, '_')}.png`, isDark)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-[11px] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            PNG
          </button>
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-4 mb-2 text-xs text-slate-600 dark:text-slate-400">
        {series.map((s) => (
          <div key={s.name} className="flex items-center gap-1.5">
            <span className="inline-block w-4 h-0.5" style={{ backgroundColor: s.color }} />
            <span>{s.name}</span>
          </div>
        ))}
      </div>

      <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} className="w-full h-auto">
        {/* Grid lines */}
        {Array.from({ length: ticks + 1 }, (_, i) => {
          const frac = i / ticks;
          const yPos = pad.top + frac * plotH;
          const yVal = maxY - frac * (maxY - minY);
          const xPos = pad.left + frac * plotW;
          const xVal = minX + frac * (maxX - minX);
          return (
            <g key={i}>
              <line x1={pad.left} y1={yPos} x2={pad.left + plotW} y2={yPos} stroke={gridColor} strokeWidth={1} />
              <text x={pad.left - 8} y={yPos + 3} textAnchor="end" fontSize={10} fontFamily="JetBrains Mono" fill={textColor}>
                {yVal.toFixed(Math.abs(yVal) >= 100 ? 0 : 2)}
              </text>
              <line x1={xPos} y1={pad.top} x2={xPos} y2={pad.top + plotH} stroke={gridColor} strokeWidth={1} />
              <text x={xPos} y={pad.top + plotH + 16} textAnchor="middle" fontSize={10} fontFamily="JetBrains Mono" fill={textColor}>
                {xVal.toFixed(Math.abs(xVal) >= 100 ? 0 : 2)}
              </text>
            </g>
          );
        })}

        {/* Axes */}
        <line x1={pad.left} y1={pad.top} x2={pad.left} y2={pad.top + plotH} stroke={textColor} strokeWidth={1.2} />
        <line x1={pad.left} y1={pad.top + plotH} x2={pad.left + plotW} y2={pad.top + plotH} stroke={textColor} strokeWidth={1.2} />

        {/* Axis labels */}
        <text x={pad.left + plotW / 2} y={H - 6} textAnchor="middle" fontSize={11} fill={textColor}>
          {xLabel}
        </text>
        <text
          transform={`translate(14, ${pad.top + plotH / 2}) rotate(-90)`}
          textAnchor="middle"
          fontSize={11}
          fill={textColor}
        >
          {yLabel}
        </text>

        {showDiagonal && (
          <line
            x1={toX(Math.max(minX, minY))}
            y1={toY(Math.max(minX, minY))}
            x2={toX(Math.min(maxX, maxY))}
            y2={toY(Math.min(maxX, maxY))}
            stroke={textColor}
            strokeDasharray="4 4"
            strokeWidth={1}
          />
        )}

        {/* Series Polylines & Interactive Points */}
        {series.map((s) => {
          const ptsStr = s.data.map((p) => `${toX(p.x)},${toY(p.y)}`).join(' ');
          return (
            <g key={s.name}>
              <polyline
                points={ptsStr}
                fill="none"
                stroke={s.color}
                strokeWidth={2.2}
                strokeDasharray={s.dashed ? '6 4' : undefined}
              />
              {s.data.map((p, idx) => {
                const cx = toX(p.x);
                const cy = toY(p.y);
                return (
                  <circle
                    key={idx}
                    cx={cx}
                    cy={cy}
                    r={3.5}
                    fill={s.color}
                    className="cursor-crosshair"
                    onMouseEnter={() => setHoverPt({ x: p.x, y: p.y, label: s.name, px: cx, py: cy })}
                    onMouseLeave={() => setHoverPt(null)}
                  />
                );
              })}
            </g>
          );
        })}

        {/* Hover Crosshair HUD */}
        {hoverPt && (
          <g>
            <line x1={hoverPt.px} y1={pad.top} x2={hoverPt.px} y2={pad.top + plotH} stroke="#06b6d4" strokeDasharray="3 3" strokeWidth={1} />
            <rect
              x={Math.min(W - 165, hoverPt.px + 8)}
              y={Math.max(pad.top, hoverPt.py - 36)}
              width={155}
              height={32}
              rx={4}
              fill={isDark ? '#0f172a' : '#1e293b'}
            />
            <text
              x={Math.min(W - 157, hoverPt.px + 16)}
              y={Math.max(pad.top + 13, hoverPt.py - 22)}
              fontSize={9.5}
              fontFamily="JetBrains Mono"
              fill="#e2e8f0"
            >
              {hoverPt.label}: ({hoverPt.x.toFixed(2)}, {hoverPt.y.toFixed(2)})
            </text>
          </g>
        )}
      </svg>
    </div>
  );
};

export const ScientificBarChart: React.FC<{
  title: string;
  yLabel: string;
  items: Array<{ label: string; value: number; secondaryValue?: number }>;
  primaryName: string;
  secondaryName?: string;
  isDark?: boolean;
}> = ({ title, yLabel, items, primaryName, secondaryName, isDark = false }) => {
  if (items.length === 0) return null;
  const maxVal = Math.max(
    1,
    ...items.flatMap((i) => [Math.abs(i.value), Math.abs(i.secondaryValue ?? 0)])
  );
  const W = 620;
  const H = 250;
  const pad = { top: 20, right: 20, bottom: 48, left: 56 };
  const plotW = W - pad.left - pad.right;
  const plotH = H - pad.top - pad.bottom;
  const groupW = plotW / items.length;
  const textColor = isDark ? '#94a3b8' : '#475569';
  const gridColor = isDark ? '#1e293b' : '#e2e8f0';

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
      <div className="flex items-center justify-between mb-2">
        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">{title}</div>
        <div className="flex items-center gap-3 text-xs text-slate-600 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-blue-600" />
            {primaryName}
          </span>
          {secondaryName && (
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-cyan-500" />
              {secondaryName}
            </span>
          )}
        </div>
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto">
        {[0, 0.25, 0.5, 0.75, 1].map((f, i) => {
          const y = pad.top + plotH * (1 - f);
          return (
            <g key={i}>
              <line x1={pad.left} y1={y} x2={pad.left + plotW} y2={y} stroke={gridColor} strokeWidth={1} />
              <text x={pad.left - 8} y={y + 3} textAnchor="end" fontSize={10} fontFamily="JetBrains Mono" fill={textColor}>
                {(maxVal * f).toFixed(0)}
              </text>
            </g>
          );
        })}

        {items.map((item, idx) => {
          const xBase = pad.left + idx * groupW + groupW * 0.18;
          const barW = secondaryName ? groupW * 0.28 : groupW * 0.56;
          const h1 = (Math.abs(item.value) / maxVal) * plotH;
          const h2 = item.secondaryValue !== undefined ? (Math.abs(item.secondaryValue) / maxVal) * plotH : 0;

          return (
            <g key={item.label}>
              <rect x={xBase} y={pad.top + plotH - h1} width={barW} height={h1} rx={3} fill="#2563eb" />
              {secondaryName && item.secondaryValue !== undefined && (
                <rect x={xBase + barW + 4} y={pad.top + plotH - h2} width={barW} height={h2} rx={3} fill="#06b6d4" />
              )}
              <text
                x={pad.left + idx * groupW + groupW / 2}
                y={pad.top + plotH + 16}
                textAnchor="middle"
                fontSize={10}
                fill={textColor}
              >
                {item.label.length > 13 ? item.label.slice(0, 12) + '…' : item.label}
              </text>
            </g>
          );
        })}

        <text transform={`translate(14, ${pad.top + plotH / 2}) rotate(-90)`} textAnchor="middle" fontSize={10.5} fill={textColor}>
          {yLabel}
        </text>
      </svg>
    </div>
  );
};

export const SimpleSankeyFlow: React.FC<{
  title: string;
  links: Array<{ source: string; target: string; value: number }>;
  unit: string;
  isDark?: boolean;
}> = ({ title, links, unit, isDark = false }) => {
  if (links.length === 0) return null;
  const maxFlow = Math.max(1, ...links.map((l) => l.value));

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
      <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">{title}</div>
      <div className="space-y-2.5">
        {links.map((l, idx) => {
          const pct = Math.max(8, (l.value / maxFlow) * 100);
          return (
            <div key={idx} className="text-xs">
              <div className="flex items-center justify-between mb-1 text-slate-700 dark:text-slate-300">
                <span>
                  {l.source} → <strong>{l.target}</strong>
                </span>
                <span className="font-mono tabular-nums font-medium">
                  {l.value.toFixed(2)} {unit}
                </span>
              </div>
              <div className={`h-2.5 rounded-md overflow-hidden ${isDark ? 'bg-slate-800' : 'bg-slate-100'}`}>
                <div
                  className="h-full rounded-md bg-gradient-to-r from-blue-600 to-cyan-500"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const TernaryDiagram: React.FC<{
  title: string;
  aLabel: string;
  bLabel: string;
  cLabel: string;
  points: Array<{ a: number; b: number; c: number; label: string }>;
  isDark?: boolean;
}> = ({ title, aLabel, bLabel, cLabel, points, isDark = false }) => {
  // Equilateral triangle: A = top, B = bottom-left, C = bottom-right
  const W = 420;
  const H = 360;
  const top = { x: 210, y: 40 };
  const left = { x: 55, y: 310 };
  const right = { x: 365, y: 310 };

  const toXY = (a: number, b: number, c: number) => {
    const sum = a + b + c || 1;
    const na = a / sum;
    const nb = b / sum;
    const nc = c / sum;
    return {
      x: na * top.x + nb * left.x + nc * right.x,
      y: na * top.y + nb * left.y + nc * right.y,
    };
  };

  const stroke = isDark ? '#475569' : '#94a3b8';
  const text = isDark ? '#cbd5e1' : '#334155';

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
      <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-2">{title}</div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full max-w-[400px] mx-auto h-auto">
        <polygon points={`${top.x},${top.y} ${left.x},${left.y} ${right.x},${right.y}`} fill="none" stroke={stroke} strokeWidth={1.6} />
        {[0.2, 0.4, 0.6, 0.8].map((f) => {
          const p1 = toXY(f, 1 - f, 0);
          const p2 = toXY(f, 0, 1 - f);
          return <line key={f} x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke={stroke} strokeOpacity={0.35} strokeDasharray="3 3" />;
        })}
        <text x={top.x} y={top.y - 12} textAnchor="middle" fontSize={11} fontWeight={600} fill={text}>{aLabel} (100%)</text>
        <text x={left.x - 8} y={left.y + 18} textAnchor="start" fontSize={11} fontWeight={600} fill={text}>{bLabel} (100%)</text>
        <text x={right.x + 8} y={right.y + 18} textAnchor="end" fontSize={11} fontWeight={600} fill={text}>{cLabel} (100%)</text>

        {points.map((pt, i) => {
          const xy = toXY(pt.a, pt.b, pt.c);
          return (
            <g key={i}>
              <circle cx={xy.x} cy={xy.y} r={5} fill="#2563eb" />
              <text x={xy.x + 8} y={xy.y + 3} fontSize={10} fontFamily="JetBrains Mono" fill={text}>
                {pt.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};
