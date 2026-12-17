import React, { useMemo, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { ProcessModel } from '../../types/engineering';
import { EquipmentSymbol, ValveSymbol } from '../pid/EquipmentSymbol';

interface PidPreviewGraphicProps {
  model: ProcessModel;
  title?: string;
  compact?: boolean;
  heroSize?: boolean;
  onInspectInStudio?: () => void;
}

const DISTILLATION_PREVIEW_W = 680;
const DISTILLATION_PREVIEW_H = 344;

export const PidPreviewGraphic: React.FC<PidPreviewGraphicProps> = ({
  model,
  title,
  heroSize = false,
  onInspectInStudio,
}) => {
  const [hoveredTag, setHoveredTag] = useState<string | null>(null);
  const eqMap = useMemo(() => new Map(model.equipment.map((e) => [e.id, e])), [model.equipment]);

  const isDistillationBenchmark =
    model.equipment.some((e) => e.tag === 'CND-101') &&
    model.equipment.some((e) => e.tag === 'B-101') &&
    model.equipment.some((e) => e.tag === 'V-101');

  const drawnLoopsCount = useMemo(() => {
    if (isDistillationBenchmark) return 3;
    if (model.control_loops.length > 0) return model.control_loops.length;
    return model.valves.length;
  }, [isDistillationBenchmark, model.control_loops.length, model.valves.length]);

  const bounds = useMemo(() => {
    if (isDistillationBenchmark) {
      return {
        minX: 0,
        minY: 0,
        width: DISTILLATION_PREVIEW_W,
        height: DISTILLATION_PREVIEW_H,
      };
    }
    if (model.equipment.length === 0) return { minX: 0, minY: 0, width: 720, height: 360 };
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const eq of model.equipment) {
      minX = Math.min(minX, eq.x);
      minY = Math.min(minY, eq.y);
      maxX = Math.max(maxX, eq.x + eq.width);
      maxY = Math.max(maxY, eq.y + eq.height + 46);
    }
    for (const inst of model.instruments) {
      minX = Math.min(minX, inst.x - 24);
      minY = Math.min(minY, inst.y - 24);
      maxX = Math.max(maxX, inst.x + 24);
      maxY = Math.max(maxY, inst.y + 24);
    }
    for (const s of model.streams) {
      const src = eqMap.get(s.source);
      const dst = eqMap.get(s.destination);
      if (!src && dst) minX = Math.min(minX, dst.x - 56);
      if (src && !dst) maxX = Math.max(maxX, src.x + src.width + 88);
    }
    const padX = 28;
    const padY = 24;
    return {
      minX: minX - padX,
      minY: minY - padY,
      width: Math.max(520, maxX - minX + padX * 2),
      height: Math.max(260, maxY - minY + padY * 2),
    };
  }, [isDistillationBenchmark, model.equipment, model.instruments, model.streams, eqMap]);

  const hoveredEquipment = hoveredTag
    ? model.equipment.find((e) => e.tag === hoveredTag)
    : null;

  const markerId = useMemo(
    () => `prev-arrow-${model.project.name.replace(/\W/g, '')}-${heroSize ? 'hero' : 'std'}`,
    [model.project.name, heroSize]
  );

  // Distillation equipment placements on the clean 680x344 coordinate grid
  const distUnits = [
    { tag: 'P-101', name: 'Feed Pump', type: 'pump' as const, x: 40, y: 176, w: 50, h: 46, lx: 65, ly: 239, sub: 'Feed Pump' },
    { tag: 'HX-101', name: 'Feed Preheater', type: 'heat_exchanger' as const, x: 120, y: 170, w: 58, h: 58, lx: 149, ly: 245, sub: 'Preheater' },
    { tag: 'C-101', name: 'Distillation Column', type: 'distillation_column' as const, x: 290, y: 48, w: 68, h: 220, lx: 254, ly: 288, sub: 'Column' },
    { tag: 'CND-101', name: 'Overhead Condenser', type: 'condenser' as const, x: 406, y: 34, w: 58, h: 58, lx: 435, ly: 108, sub: 'Condenser' },
    { tag: 'V-101', name: 'Reflux Drum', type: 'flash_drum' as const, x: 508, y: 60, w: 70, h: 54, lx: 574, ly: 131, sub: 'Reflux Drum' },
    { tag: 'B-101', name: 'Kettle Reboiler', type: 'boiler' as const, x: 410, y: 234, w: 68, h: 56, lx: 444, ly: 306, sub: 'Reboiler' },
  ];

  const getEqHoverHandlers = (tag: string) => ({
    onMouseEnter: () => setHoveredTag(tag),
    onMouseLeave: () => setHoveredTag(null),
    onFocus: () => setHoveredTag(tag),
    onBlur: () => setHoveredTag(null),
  });

  const fallbackStreams = useMemo(() => {
    const geom = new Map<string, { x1: number; y1: number; x2: number; y2: number; midX: number; midY: number; path: string }>();
    model.streams.forEach((s, idx) => {
      const src = eqMap.get(s.source);
      const dst = eqMap.get(s.destination);
      let x1 = bounds.minX + 24;
      let y1 = bounds.minY + 80 + idx * 32;
      let x2 = bounds.minX + bounds.width - 24;
      let y2 = y1;
      let path = '';
      let midX = (x1 + x2) / 2;
      let midY = y1;

      if (src && dst) {
        const isReverse = src.x > dst.x + 20;
        x1 = isReverse ? src.x + src.width / 2 : src.x + src.width;
        y1 = isReverse ? src.y + src.height : src.y + src.height / 2;
        x2 = isReverse ? dst.x + dst.width / 2 : dst.x;
        y2 = isReverse ? dst.y + dst.height : dst.y + dst.height / 2;
        if (isReverse) {
          const dropY = Math.max(src.y + src.height, dst.y + dst.height) + 34;
          path = `M ${x1} ${y1} L ${x1} ${dropY} L ${x2} ${dropY} L ${x2} ${y2}`;
          midX = (x1 + x2) / 2;
          midY = dropY;
        } else {
          midX = (x1 + x2) / 2;
          midY = (y1 + y2) / 2;
          path = `M ${x1} ${y1} L ${midX} ${y1} L ${midX} ${y2} L ${x2} ${y2}`;
        }
      } else if (!src && dst) {
        x1 = dst.x - 52;
        y1 = dst.y + dst.height / 2;
        x2 = dst.x;
        y2 = y1;
        path = `M ${x1} ${y1} L ${x2} ${y2}`;
        midX = (x1 + x2) / 2;
        midY = y1;
      } else if (src && !dst) {
        x1 = src.x + src.width;
        y1 = src.y + src.height / 2;
        x2 = x1 + 84;
        y2 = y1;
        path = `M ${x1} ${y1} L ${x2} ${y2}`;
        midX = (x1 + x2) / 2;
        midY = y1;
      } else {
        path = `M ${x1} ${y1} L ${x2} ${y2}`;
      }
      geom.set(s.id, { x1, y1, x2, y2, midX, midY, path });
    });
    return geom;
  }, [model.streams, eqMap, bounds]);

  return (
    <div className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-sm flex flex-col h-[496px]">
      {/* Two-Line Preview Header: Full Title on Line 1, Counts & Studio Link on Line 2 */}
      <div className="px-4 sm:px-6 py-3.5 border-b border-slate-200 bg-slate-50/80 shrink-0">
        <div className="text-[15px] leading-[22px] font-display font-semibold text-slate-900">
          {title || model.project.name}
        </div>
        <div className="mt-1 flex items-center justify-between gap-2 sm:gap-4">
          <div className="text-[12px] sm:text-[13px] leading-[18px] font-mono tabular-nums text-slate-600 whitespace-nowrap">
            {model.equipment.length} Units · {model.streams.length} Streams · {drawnLoopsCount} Loops
          </div>
          {onInspectInStudio && (
            <button
              type="button"
              onClick={onInspectInStudio}
              className="inline-flex items-center gap-1 text-[13px] sm:text-[14px] leading-[20px] font-semibold text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0 transition-colors"
            >
              Open in Studio
              <ArrowUpRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Fitted & Centered Diagram Container with 24px Padding */}
      <div className="relative cad-grid-light flex-1 p-6 flex items-center justify-center min-h-0">
        {isDistillationBenchmark ? (
          <svg
            viewBox={`0 0 ${DISTILLATION_PREVIEW_W} ${DISTILLATION_PREVIEW_H}`}
            preserveAspectRatio="xMidYMid meet"
            className="w-full h-full block"
            role="img"
            aria-label={`Interactive engineering P&ID preview for ${model.project.name}`}
          >
            <defs>
              <marker
                id={markerId}
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="5.5"
                markerHeight="5.5"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#1e293b" />
              </marker>
              <marker
                id={`${markerId}-gas`}
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="5.5"
                markerHeight="5.5"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#0284c7" />
              </marker>
            </defs>

            {/* PROCESS STREAMS */}
            {/* S-101: Battery limit feed to P-101 */}
            <path d="M 8 199 L 47 199" fill="none" stroke="#1e293b" strokeWidth={2} markerEnd={`url(#${markerId})`} />
            <text x={24} y={185} textAnchor="middle" fontSize={13.5} fontFamily="JetBrains Mono, monospace" fill="#334155">S-101</text>

            {/* S-102: P-101 to HX-101 */}
            <path d="M 82 199 L 126 199" fill="none" stroke="#2563eb" strokeWidth={2} markerEnd={`url(#${markerId})`} />
            <text x={104} y={185} textAnchor="middle" fontSize={13.5} fontFamily="JetBrains Mono, monospace" fill="#334155">S-102</text>

            {/* S-103: HX-101 to C-101 mid-column */}
            <path d="M 172 199 L 302 199" fill="none" stroke="#2563eb" strokeWidth={2} markerEnd={`url(#${markerId})`} />
            <text x={202} y={221} textAnchor="middle" fontSize={13.5} fontFamily="JetBrains Mono, monospace" fill="#334155">S-103</text>

            {/* S-104: Overhead vapour leaving C-101 top to CND-101 */}
            <path
              d="M 324 52 L 324 26 L 390 26 L 390 63 L 410 63"
              fill="none"
              stroke="#0284c7"
              strokeWidth={2}
              strokeDasharray="6 3.5"
              markerEnd={`url(#${markerId}-gas)`}
            />
            <text x={357} y={16} textAnchor="middle" fontSize={13.5} fontFamily="JetBrains Mono, monospace" fill="#0369a1">S-104</text>

            {/* S-105: Condensed overhead from CND-101 to V-101 */}
            <path d="M 459 63 L 486 63 L 486 87 L 514 87" fill="none" stroke="#2563eb" strokeWidth={2} markerEnd={`url(#${markerId})`} />
            <text x={485} y={48} textAnchor="middle" fontSize={13.5} fontFamily="JetBrains Mono, monospace" fill="#334155">S-105</text>

            {/* S-106: Reflux returning from V-101 bottom to upper C-101 */}
            <path d="M 522 104 L 522 154 L 368 154 L 368 96 L 346 96" fill="none" stroke="#2563eb" strokeWidth={2} markerEnd={`url(#${markerId})`} />
            <text x={448} y={172} textAnchor="middle" fontSize={13.5} fontFamily="JetBrains Mono, monospace" fill="#334155">S-106</text>

            {/* S-107: Distillate product drawn separately from V-101 */}
            <path d="M 570 87 L 672 87" fill="none" stroke="#1e293b" strokeWidth={2} markerEnd={`url(#${markerId})`} />
            <text x={653} y={73} textAnchor="middle" fontSize={13.5} fontFamily="JetBrains Mono, monospace" fill="#334155">S-107</text>
            <text x={653} y={136} textAnchor="middle" fontSize={13} fontWeight={500} fontFamily="DM Sans, sans-serif" fill="#334155">Distillate</text>

            {/* S-108: Bottom liquid from C-101 bottom to B-101 */}
            <path d="M 324 264 L 324 302 L 396 302 L 396 268 L 420 268" fill="none" stroke="#2563eb" strokeWidth={2} markerEnd={`url(#${markerId})`} />
            <text x={360} y={322} textAnchor="middle" fontSize={13.5} fontFamily="JetBrains Mono, monospace" fill="#334155">S-108</text>

            {/* S-109: Boil-up vapour returning from B-101 to C-101 bottom */}
            <path
              d="M 442 242 L 442 218 L 346 218"
              fill="none"
              stroke="#0284c7"
              strokeWidth={2}
              strokeDasharray="6 3.5"
              markerEnd={`url(#${markerId}-gas)`}
            />
            <text x={394} y={204} textAnchor="middle" fontSize={13.5} fontFamily="JetBrains Mono, monospace" fill="#0369a1">S-109</text>

            {/* S-110: Bottoms product leaving B-101 */}
            <path d="M 466 268 L 672 268" fill="none" stroke="#1e293b" strokeWidth={2} markerEnd={`url(#${markerId})`} />
            <text x={515} y={294} textAnchor="middle" fontSize={13.5} fontFamily="JetBrains Mono, monospace" fill="#334155">S-110</text>
            <text x={646} y={253} textAnchor="middle" fontSize={13} fontWeight={500} fontFamily="DM Sans, sans-serif" fill="#334155">Bottoms</text>

            {/* CONTROL LOOPS (Measuring point -> Instrument -> Control Valve) */}
            {/* Loop 101: S-103 Flow -> FIC-101 -> FCV-101 */}
            <circle cx={202} cy={199} r={3} fill="#0f172a" />
            <path d="M 202 199 L 202 143" fill="none" stroke="#475569" strokeWidth={1.3} strokeDasharray="3 3" />
            <path d="M 221 124 L 258 124 L 258 187" fill="none" stroke="#475569" strokeWidth={1.3} strokeDasharray="4 3" />
            <g transform="translate(202, 124)">
              <circle cx={0} cy={0} r={20} fill="#ffffff" stroke="#334155" strokeWidth={1.4} />
              <line x1={-20} y1={0} x2={20} y2={0} stroke="#334155" strokeWidth={1} />
              <text y={-4} textAnchor="middle" fontSize={13} fontWeight={600} fontFamily="JetBrains Mono, monospace" fill="#0f172a">FIC</text>
              <text y={14} textAnchor="middle" fontSize={13} fontFamily="JetBrains Mono, monospace" fill="#334155">101</text>
            </g>
            <ValveSymbol type="FCV" x={258} y={199} strokeColor="#1e293b" />
            <text x={258} y={224} textAnchor="middle" fontSize={13.5} fontFamily="JetBrains Mono, monospace" fill="#1e293b">FCV-101</text>

            {/* Loop 102: V-101 Level -> LIC-102 -> LCV-102 */}
            <circle cx={552} cy={70} r={3} fill="#0f172a" />
            <path d="M 552 70 L 552 49" fill="none" stroke="#475569" strokeWidth={1.3} strokeDasharray="3 3" />
            <path d="M 572 29 L 622 29 L 622 75" fill="none" stroke="#475569" strokeWidth={1.3} strokeDasharray="4 3" />
            <g transform="translate(552, 29)">
              <circle cx={0} cy={0} r={20} fill="#ffffff" stroke="#334155" strokeWidth={1.4} />
              <line x1={-20} y1={0} x2={20} y2={0} stroke="#334155" strokeWidth={1} />
              <text y={-4} textAnchor="middle" fontSize={13} fontWeight={600} fontFamily="JetBrains Mono, monospace" fill="#0f172a">LIC</text>
              <text y={14} textAnchor="middle" fontSize={13} fontFamily="JetBrains Mono, monospace" fill="#334155">102</text>
            </g>
            <ValveSymbol type="LCV" x={622} y={87} strokeColor="#1e293b" />
            <text x={622} y={112} textAnchor="middle" fontSize={13.5} fontFamily="JetBrains Mono, monospace" fill="#1e293b">LCV-102</text>

            {/* Loop 103: B-101 Level -> LIC-103 -> LCV-103 */}
            <circle cx={456} cy={244} r={3} fill="#0f172a" />
            <path d="M 456 244 L 456 210 L 506 210" fill="none" stroke="#475569" strokeWidth={1.3} strokeDasharray="3 3" />
            <path d="M 546 210 L 578 210 L 578 256" fill="none" stroke="#475569" strokeWidth={1.3} strokeDasharray="4 3" />
            <g transform="translate(526, 210)">
              <circle cx={0} cy={0} r={20} fill="#ffffff" stroke="#334155" strokeWidth={1.4} />
              <line x1={-20} y1={0} x2={20} y2={0} stroke="#334155" strokeWidth={1} />
              <text y={-4} textAnchor="middle" fontSize={13} fontWeight={600} fontFamily="JetBrains Mono, monospace" fill="#0f172a">LIC</text>
              <text y={14} textAnchor="middle" fontSize={13} fontFamily="JetBrains Mono, monospace" fill="#334155">103</text>
            </g>
            <ValveSymbol type="LCV" x={578} y={268} strokeColor="#1e293b" />
            <text x={578} y={294} textAnchor="middle" fontSize={13.5} fontFamily="JetBrains Mono, monospace" fill="#1e293b">LCV-103</text>

            {/* EQUIPMENT UNITS */}
            {distUnits.map((u) => {
              const isHovered = hoveredTag === u.tag;
              return (
                <g
                  key={u.tag}
                  tabIndex={0}
                  {...getEqHoverHandlers(u.tag)}
                  className="cursor-pointer focus:outline-none"
                >
                  <g transform={`translate(${u.x}, ${u.y})`}>
                    <EquipmentSymbol
                      type={u.type}
                      width={u.w}
                      height={u.h}
                      strokeColor={isHovered ? '#2563eb' : '#0f172a'}
                      fillColor="#ffffff"
                      accentColor="#2563eb"
                    />
                  </g>
                  <text
                    x={u.lx}
                    y={u.ly}
                    textAnchor="middle"
                    fontSize={14}
                    fontWeight={600}
                    fontFamily="JetBrains Mono, monospace"
                    fill={isHovered ? '#1d4ed8' : '#0f172a'}
                  >
                    {u.tag}
                  </text>
                  <text
                    x={u.lx}
                    y={u.ly + 19}
                    textAnchor="middle"
                    fontSize={13.5}
                    fontFamily="DM Sans, sans-serif"
                    fill="#475569"
                  >
                    {u.sub}
                  </text>
                </g>
              );
            })}
          </svg>
        ) : (
          <svg
            viewBox={`${bounds.minX} ${bounds.minY} ${bounds.width} ${bounds.height}`}
            preserveAspectRatio="xMidYMid meet"
            className="w-full h-full block"
            role="img"
            aria-label={`Interactive engineering P&ID preview for ${model.project.name}`}
          >
            <defs>
              <marker
                id={markerId}
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="5.5"
                markerHeight="5.5"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#1e293b" />
              </marker>
            </defs>

            {model.streams.map((s) => {
              const g = fallbackStreams.get(s.id);
              if (!g) return null;
              const stroke =
                s.lineType === 'gas'
                  ? '#0284c7'
                  : s.lineType === 'liquid'
                  ? '#2563eb'
                  : '#1e293b';

              const streamValve = model.valves.find((v) => v.streamId === s.id);
              const labelY = streamValve ? g.midY + 28 : g.midY - 12;

              return (
                <g key={s.id}>
                  <path
                    d={g.path}
                    fill="none"
                    stroke={stroke}
                    strokeWidth={2}
                    strokeDasharray={s.lineType === 'gas' ? '6 4' : undefined}
                    markerEnd={`url(#${markerId})`}
                  />
                  <text
                    x={g.midX}
                    y={labelY}
                    textAnchor="middle"
                    fontSize={15}
                    fontFamily="JetBrains Mono, monospace"
                    fill="#334155"
                  >
                    {s.id}
                  </text>
                  {streamValve && (
                    <ValveSymbol type={streamValve.type} x={g.midX} y={g.midY} strokeColor={stroke} />
                  )}
                </g>
              );
            })}

            {model.equipment.map((eq) => {
              const isHovered = hoveredTag === eq.tag;
              return (
                <g
                  key={eq.id}
                  transform={`translate(${eq.x}, ${eq.y})`}
                  {...getEqHoverHandlers(eq.tag)}
                  className="cursor-pointer"
                >
                  <EquipmentSymbol
                    type={eq.type}
                    width={eq.width}
                    height={eq.height}
                    strokeColor={isHovered ? '#2563eb' : '#0f172a'}
                    fillColor="#ffffff"
                    accentColor="#2563eb"
                  />
                  <text
                    x={eq.width / 2}
                    y={eq.height + 19}
                    textAnchor="middle"
                    fontSize={15.5}
                    fontWeight={600}
                    fontFamily="JetBrains Mono, monospace"
                    fill={isHovered ? '#1d4ed8' : '#0f172a'}
                  >
                    {eq.tag}
                  </text>
                  <text
                    x={eq.width / 2}
                    y={eq.height + 39}
                    textAnchor="middle"
                    fontSize={14.5}
                    fontFamily="DM Sans, sans-serif"
                    fill="#475569"
                  >
                    {eq.name.length > 18 ? eq.name.slice(0, 17) + '…' : eq.name}
                  </text>
                </g>
              );
            })}

            {model.instruments.map((inst) => {
              const targetEq = eqMap.get(inst.attachedTo);
              const targetStream = fallbackStreams.get(inst.attachedTo);
              const tapX = targetEq
                ? targetEq.x + targetEq.width / 2
                : targetStream
                ? Math.max(targetStream.x1 + 8, Math.min(targetStream.x2 - 8, inst.x))
                : inst.x;
              const tapY = targetEq
                ? targetEq.y + 8
                : targetStream
                ? targetStream.midY
                : inst.y + 32;

              const loopForInst = model.control_loops.find(
                (cl) => cl.controllerTag === inst.tag || cl.sensorTag === inst.tag
              );
              const targetValve = loopForInst
                ? model.valves.find((v) => v.tag === loopForInst.finalElementTag)
                : undefined;
              const valveStream = targetValve ? fallbackStreams.get(targetValve.streamId) : undefined;

              const letters = inst.tag.split('-')[0] || inst.type;
              const num = inst.tag.split('-').slice(1).join('-') || '';
              return (
                <g key={inst.id}>
                  <circle cx={tapX} cy={tapY} r={3} fill="#0f172a" />
                  <path
                    d={`M ${tapX} ${tapY} L ${tapX} ${inst.y} L ${inst.x} ${inst.y}`}
                    fill="none"
                    stroke="#475569"
                    strokeWidth={1.3}
                    strokeDasharray="3 3"
                  />
                  {valveStream && inst.tag === loopForInst?.controllerTag && (
                    <path
                      d={`M ${inst.x} ${inst.y + 21} L ${inst.x} ${valveStream.midY - 22} L ${valveStream.midX} ${valveStream.midY - 22} L ${valveStream.midX} ${valveStream.midY - 12}`}
                      fill="none"
                      stroke="#475569"
                      strokeWidth={1.3}
                      strokeDasharray="4 3"
                    />
                  )}
                  <g transform={`translate(${inst.x}, ${inst.y})`}>
                    <circle cx={0} cy={0} r={21} fill="#ffffff" stroke="#334155" strokeWidth={1.4} />
                    {inst.location === 'panel' && (
                      <line x1={-21} y1={0} x2={21} y2={0} stroke="#334155" strokeWidth={1} />
                    )}
                    <text
                      y={-5}
                      textAnchor="middle"
                      fontSize={14.5}
                      fontWeight={600}
                      fontFamily="JetBrains Mono, monospace"
                      fill="#0f172a"
                    >
                      {letters}
                    </text>
                    <text
                      y={15}
                      textAnchor="middle"
                      fontSize={14.5}
                      fontFamily="JetBrains Mono, monospace"
                      fill="#334155"
                    >
                      {num}
                    </text>
                  </g>
                </g>
              );
            })}
          </svg>
        )}
      </div>

      {/* Bottom Interactive Inspection Bar */}
      <div className="px-6 py-2.5 border-t border-slate-200 bg-slate-50/70 flex items-center justify-between gap-4 text-[13px] leading-[18px] shrink-0">
        {hoveredEquipment ? (
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-mono font-semibold text-blue-700 shrink-0">
              {hoveredEquipment.tag}
            </span>
            <span className="text-slate-400" aria-hidden="true">
              ·
            </span>
            <span className="font-medium text-slate-900 shrink-0">{hoveredEquipment.name}</span>
            <span className="text-slate-400 hidden sm:inline" aria-hidden="true">
              —
            </span>
            <span className="text-slate-600 truncate hidden sm:inline">
              {hoveredEquipment.description}
            </span>
          </div>
        ) : (
          <span className="text-slate-600 truncate">
            Hover any equipment unit to inspect tag specifications.
          </span>
        )}
        <span className="font-mono text-slate-600 shrink-0">ISA-5.1 Vector</span>
      </div>
    </div>
  );
};
