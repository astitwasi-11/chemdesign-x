import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clipboard,
  Download,
  Eye,
  GitBranch,
  Grid,
  Layers,
  Maximize2,
  Minus,
  MousePointer2,
  Move,
  PanelLeft,
  PanelRight,
  Plus,
  Redo2,
  RefreshCw,
  Send,
  ShieldAlert,
  Sparkles,
  Trash2,
  Undo2,
  Wand2,
  X,
} from 'lucide-react';
import {
  DiagramViewMode,
  EquipmentNode,
  EquipmentType,
  InstrumentItem,
  InstrumentType,
  LineType,
  ProcessModel,
  ProcessStream,
  ValidationIssue,
  ValveType,
} from '../../types/engineering';
import { autoLayoutProcessModel, getDefaultDimensions, validateProcessModel } from '../../engine/pidValidator';
import { EquipmentSymbol, ValveSymbol } from './EquipmentSymbol';
import { exportPidPdf, exportPngFromElement, exportSvgFromElement } from '../../utils/exportUtils';

interface PidEditorProps {
  model: ProcessModel | null;
  onChangeModel: (next: ProcessModel) => void;
  isDark: boolean;
  aiModel: string;
  onOpenAiDesigner: () => void;
}

const PALETTE_EQUIPMENT: Array<{ type: EquipmentType; label: string; prefix: string }> = [
  { type: 'storage_tank', label: 'Storage Tank', prefix: 'T' },
  { type: 'mixing_tank', label: 'Mixing Tank', prefix: 'M' },
  { type: 'reactor', label: 'Reactor', prefix: 'R' },
  { type: 'heat_exchanger', label: 'Heat Exchanger', prefix: 'HX' },
  { type: 'distillation_column', label: 'Distillation Col', prefix: 'C' },
  { type: 'absorption_column', label: 'Absorption Col', prefix: 'ABS' },
  { type: 'stripping_column', label: 'Stripping Col', prefix: 'STR' },
  { type: 'pump', label: 'Pump', prefix: 'P' },
  { type: 'compressor', label: 'Compressor', prefix: 'K' },
  { type: 'blower', label: 'Blower', prefix: 'BL' },
  { type: 'filter', label: 'Filter', prefix: 'F' },
  { type: 'separator', label: 'Separator', prefix: 'SEP' },
  { type: 'flash_drum', label: 'Flash Drum', prefix: 'V' },
  { type: 'evaporator', label: 'Evaporator', prefix: 'EV' },
  { type: 'crystallizer', label: 'Crystallizer', prefix: 'CR' },
  { type: 'dryer', label: 'Dryer', prefix: 'DRY' },
  { type: 'boiler', label: 'Boiler / Reboiler', prefix: 'B' },
  { type: 'condenser', label: 'Condenser', prefix: 'CND' },
  { type: 'cooling_tower', label: 'Cooling Tower', prefix: 'CT' },
];

const PALETTE_INSTRUMENTS: Array<{ type: InstrumentType; label: string; loc: InstrumentItem['location']; varName: string }> = [
  { type: 'FT', label: 'Flow Trans (FT)', loc: 'field', varName: 'Flow' },
  { type: 'FIC', label: 'Flow Ctrl (FIC)', loc: 'panel', varName: 'Flow' },
  { type: 'TT', label: 'Temp Trans (TT)', loc: 'field', varName: 'Temperature' },
  { type: 'TIC', label: 'Temp Ctrl (TIC)', loc: 'panel', varName: 'Temperature' },
  { type: 'PT', label: 'Press Trans (PT)', loc: 'field', varName: 'Pressure' },
  { type: 'PIC', label: 'Press Ctrl (PIC)', loc: 'panel', varName: 'Pressure' },
  { type: 'LT', label: 'Level Trans (LT)', loc: 'field', varName: 'Level' },
  { type: 'LIC', label: 'Level Ctrl (LIC)', loc: 'panel', varName: 'Level' },
  { type: 'PSV', label: 'Safety Valve (PSV)', loc: 'safety_interlock', varName: 'Overpressure' },
];

const LINE_STYLE: Record<LineType, { color: string; dash?: string; width: number }> = {
  process: { color: '#1e293b', width: 2.4 },
  liquid: { color: '#2563eb', width: 2.2 },
  gas: { color: '#0284c7', dash: '8 4', width: 2.0 },
  steam: { color: '#dc2626', dash: '10 4 3 4', width: 2.1 },
  cooling_water: { color: '#0891b2', dash: '6 3', width: 2.0 },
  utility: { color: '#64748b', dash: '5 4', width: 1.8 },
  drain: { color: '#78716c', dash: '3 3', width: 1.6 },
  vent: { color: '#9333ea', dash: '4 4', width: 1.6 },
  bypass: { color: '#d97706', dash: '7 3', width: 2.0 },
  signal: { color: '#475569', dash: '3 3', width: 1.2 },
};

export const PidEditor: React.FC<PidEditorProps> = ({
  model,
  onChangeModel,
  isDark,
  aiModel,
  onOpenAiDesigner,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);

  const [viewMode, setViewMode] = useState<DiagramViewMode>('pid');
  const [toolMode, setToolMode] = useState<'select' | 'pan' | 'connect'>('select');
  const [connectLineType, setConnectLineType] = useState<LineType>('process');
  const [connectSourceId, setConnectSourceId] = useState<string | null>(null);

  const [selectedType, setSelectedType] = useState<'equipment' | 'stream' | 'instrument' | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [clipboardEq, setClipboardEq] = useState<EquipmentNode | null>(null);

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [gridSnap, setGridSnap] = useState(true);
  const [layers, setLayers] = useState({
    grid: true,
    equipment: true,
    streams: true,
    instruments: true,
    tags: true,
  });

  const [showPalette, setShowPalette] = useState(true);
  const [showInspector, setShowInspector] = useState(true);
  const [showValidationDrawer, setShowValidationDrawer] = useState(false);

  // Undo/Redo stacks
  const [history, setHistory] = useState<ProcessModel[]>([]);
  const [redoStack, setRedoStack] = useState<ProcessModel[]>([]);

  // Drag state
  const [dragState, setDragState] = useState<{
    kind: 'equipment' | 'instrument' | 'resize' | 'pan';
    id?: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origW?: number;
    origH?: number;
  } | null>(null);

  // Interactive AI Refinement state
  const [refineCmd, setRefineCmd] = useState('');
  const [refining, setRefining] = useState(false);
  const [refineError, setRefineError] = useState<string | null>(null);
  const [proposal, setProposal] = useState<{
    changesSummary: string;
    affectedTags: string[];
    proposedModel: ProcessModel;
  } | null>(null);

  const commitModel = useCallback(
    (next: ProcessModel, pushHistory = true) => {
      if (pushHistory && model) {
        setHistory((h) => [...h.slice(-24), model]);
        setRedoStack([]);
      }
      const validated: ProcessModel = {
        ...next,
        validation_results: validateProcessModel(next),
      };
      onChangeModel(validated);
    },
    [model, onChangeModel]
  );

  const handleUndo = () => {
    if (history.length === 0 || !model) return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setRedoStack((r) => [...r, model]);
    onChangeModel(prev);
  };

  const handleRedo = () => {
    if (redoStack.length === 0 || !model) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((r) => r.slice(0, -1));
    setHistory((h) => [...h, model]);
    onChangeModel(next);
  };

  // Snap helper
  const snap = (val: number) => (gridSnap ? Math.round(val / 20) * 20 : Math.round(val));

  // Add equipment from palette or drop
  const addEquipment = (type: EquipmentType, prefix: string, label: string, dropX?: number, dropY?: number) => {
    if (!model) return;
    const existingCount = model.equipment.filter((e) => e.type === type).length + 1;
    const dims = getDefaultDimensions(type);
    const id = `eq-${Date.now().toString(36).slice(-5)}`;
    const tag = `${prefix}-${100 + model.equipment.length + 1}`;
    const newEq: EquipmentNode = {
      id,
      tag,
      name: `${label} ${existingCount}`,
      type,
      stage: 'Custom Addition',
      description: `User-added ${label.toLowerCase()}.`,
      x: snap(dropX ?? 240 + (model.equipment.length % 5) * 40),
      y: snap(dropY ?? 220 + (model.equipment.length % 3) * 40),
      width: dims.width,
      height: dims.height,
      properties: {},
      origin: 'user_specified',
    };
    commitModel({ ...model, equipment: [...model.equipment, newEq] });
    setSelectedType('equipment');
    setSelectedId(id);
  };

  const addInstrument = (item: (typeof PALETTE_INSTRUMENTS)[number]) => {
    if (!model) return;
    const targetEq = selectedType === 'equipment' && selectedId ? selectedId : model.equipment[0]?.id || '';
    const eq = model.equipment.find((e) => e.id === targetEq);
    const num = 101 + model.instruments.length;
    const id = `inst-${Date.now().toString(36).slice(-5)}`;
    const newInst: InstrumentItem = {
      id,
      tag: `${item.type}-${num}`,
      type: item.type,
      name: item.label,
      location: item.loc,
      attachedTo: targetEq,
      x: snap(eq ? eq.x + eq.width / 2 : 240),
      y: snap(eq ? Math.max(40, eq.y - 60) : 100),
      measuredVariable: item.varName,
      origin: 'user_specified',
      rationale: 'Added manually by process engineer.',
    };
    commitModel({ ...model, instruments: [...model.instruments, newInst] });
    setSelectedType('instrument');
    setSelectedId(id);
  };

  const addValveToSelectedStream = (vType: ValveType) => {
    if (!model) return;
    const streamId = selectedType === 'stream' && selectedId ? selectedId : model.streams[0]?.id;
    if (!streamId) return;
    const prefix = vType === 'manual_valve' ? 'HV' : vType === 'check_valve' ? 'CV' : vType === 'isolation_valve' ? 'XV' : vType;
    const tag = `${prefix}-${101 + model.valves.length}`;
    const vId = `v-${Date.now().toString(36).slice(-5)}`;
    commitModel({
      ...model,
      valves: [
        ...model.valves,
        { id: vId, tag, type: vType, streamId, failPosition: vType.endsWith('CV') ? 'FC' : 'N/A', origin: 'user_specified' },
      ],
    });
  };

  const deleteSelected = () => {
    if (!model || !selectedId || !selectedType) return;
    if (selectedType === 'equipment') {
      commitModel({
        ...model,
        equipment: model.equipment.filter((e) => e.id !== selectedId),
        streams: model.streams.filter((s) => s.source !== selectedId && s.destination !== selectedId),
        instruments: model.instruments.filter((i) => i.attachedTo !== selectedId),
      });
    } else if (selectedType === 'stream') {
      commitModel({
        ...model,
        streams: model.streams.filter((s) => s.id !== selectedId),
        valves: model.valves.filter((v) => v.streamId !== selectedId),
      });
    } else if (selectedType === 'instrument') {
      commitModel({
        ...model,
        instruments: model.instruments.filter((i) => i.id !== selectedId),
      });
    }
    setSelectedId(null);
    setSelectedType(null);
  };

  const handleCopyPaste = () => {
    if (!model) return;
    if (selectedType === 'equipment' && selectedId) {
      const found = model.equipment.find((e) => e.id === selectedId);
      if (found) setClipboardEq(found);
      if (found) {
        const dupId = `eq-${Date.now().toString(36).slice(-5)}`;
        const dup: EquipmentNode = {
          ...found,
          id: dupId,
          tag: `${found.tag}-B`,
          name: `${found.name} (Copy)`,
          x: snap(found.x + 40),
          y: snap(found.y + 40),
          origin: 'user_specified',
        };
        commitModel({ ...model, equipment: [...model.equipment, dup] });
        setSelectedId(dupId);
      }
    } else if (clipboardEq) {
      const dupId = `eq-${Date.now().toString(36).slice(-5)}`;
      const dup: EquipmentNode = {
        ...clipboardEq,
        id: dupId,
        tag: `${clipboardEq.tag}-C`,
        x: snap(clipboardEq.x + 60),
        y: snap(clipboardEq.y + 60),
      };
      commitModel({ ...model, equipment: [...model.equipment, dup] });
    }
  };

  // SVG Mouse coordinate converter
  const getSvgCoords = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    return {
      x: (clientX - rect.left - pan.x) / zoom,
      y: (clientY - rect.top - pan.y) / zoom,
    };
  };

  const handleCanvasMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!dragState || !model) return;
    if (dragState.kind === 'pan') {
      setPan({
        x: dragState.origX + (e.clientX - dragState.startX),
        y: dragState.origY + (e.clientY - dragState.startY),
      });
      return;
    }
    const pt = getSvgCoords(e.clientX, e.clientY);
    const dx = pt.x - dragState.startX;
    const dy = pt.y - dragState.startY;

    if (dragState.kind === 'equipment' && dragState.id) {
      onChangeModel({
        ...model,
        equipment: model.equipment.map((eq) =>
          eq.id === dragState.id
            ? { ...eq, x: snap(dragState.origX + dx), y: snap(dragState.origY + dy) }
            : eq
        ),
      });
    } else if (dragState.kind === 'resize' && dragState.id) {
      onChangeModel({
        ...model,
        equipment: model.equipment.map((eq) =>
          eq.id === dragState.id
            ? {
                ...eq,
                width: Math.max(50, snap((dragState.origW || 80) + dx)),
                height: Math.max(45, snap((dragState.origH || 70) + dy)),
              }
            : eq
        ),
      });
    } else if (dragState.kind === 'instrument' && dragState.id) {
      onChangeModel({
        ...model,
        instruments: model.instruments.map((inst) =>
          inst.id === dragState.id
            ? { ...inst, x: snap(dragState.origX + dx), y: snap(dragState.origY + dy) }
            : inst
        ),
      });
    }
  };

  const handleCanvasMouseUp = () => {
    if (dragState && dragState.kind !== 'pan' && model) {
      commitModel(model, false);
    }
    setDragState(null);
  };

  const handleEquipmentClick = (eq: EquipmentNode) => {
    if (toolMode === 'connect' && model) {
      if (!connectSourceId) {
        setConnectSourceId(eq.id);
      } else if (connectSourceId !== eq.id) {
        const streamNum = 101 + model.streams.length;
        const newStream: ProcessStream = {
          id: `S-${streamNum}`,
          name: `Stream ${streamNum}`,
          source: connectSourceId,
          destination: eq.id,
          lineType: connectLineType,
          properties: { phase: connectLineType === 'gas' || connectLineType === 'steam' ? 'vapor' : 'liquid' },
          origin: 'user_specified',
        };
        commitModel({ ...model, streams: [...model.streams, newStream] });
        setConnectSourceId(null);
        setToolMode('select');
        setSelectedType('stream');
        setSelectedId(newStream.id);
      }
      return;
    }
    setSelectedType('equipment');
    setSelectedId(eq.id);
  };

  // Compute orthogonal Manhattan pipe path between two endpoints
  const computePipePath = useCallback(
    (s: ProcessStream, eqMap: Map<string, EquipmentNode>, idx: number) => {
      const src = eqMap.get(s.source);
      const dst = eqMap.get(s.destination);

      let x1 = 40;
      let y1 = 180 + idx * 45;
      let x2 = 1120;
      let y2 = 180 + idx * 45;

      if (src && dst) {
        const isReverse = src.x > dst.x + 20;
        x1 = isReverse ? src.x + src.width / 2 : src.x + src.width;
        y1 = isReverse ? src.y + src.height : src.y + src.height / 2;
        x2 = isReverse ? dst.x + dst.width / 2 : dst.x;
        y2 = isReverse ? dst.y + dst.height : dst.y + dst.height / 2;

        if (isReverse) {
          const dropY = Math.max(src.y + src.height, dst.y + dst.height) + 46;
          return {
            path: `M ${x1} ${y1} L ${x1} ${dropY} L ${x2} ${dropY} L ${x2} ${y2}`,
            midX: (x1 + x2) / 2,
            midY: dropY,
          };
        }
        const midX = (x1 + x2) / 2;
        return {
          path: `M ${x1} ${y1} L ${midX} ${y1} L ${midX} ${y2} L ${x2} ${y2}`,
          midX,
          midY: (y1 + y2) / 2,
        };
      }

      if (!src && dst) {
        x1 = Math.max(20, dst.x - 85);
        y1 = dst.y + dst.height / 2;
        x2 = dst.x;
        y2 = dst.y + dst.height / 2;
      } else if (src && !dst) {
        x1 = src.x + src.width;
        y1 = src.y + src.height / 2;
        x2 = src.x + src.width + 85;
        y2 = src.y + src.height / 2;
      }

      return {
        path: `M ${x1} ${y1} L ${x2} ${y2}`,
        midX: (x1 + x2) / 2,
        midY: (y1 + y2) / 2,
      };
    },
    []
  );

  // Interactive Natural-Language Refinement
  const handleRunRefinement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!model || !refineCmd.trim()) return;
    setRefining(true);
    setRefineError(null);
    setProposal(null);
    try {
      const res = await fetch('/api/ai/refine-pid', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentModel: model, command: refineCmd.trim(), model: aiModel }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Refinement request failed.');
      setProposal(data);
    } catch (err: any) {
      setRefineError(err.message || 'Failed to generate modification proposal.');
    } finally {
      setRefining(false);
    }
  };

  const applyProposal = () => {
    if (!proposal) return;
    commitModel(proposal.proposedModel);
    setProposal(null);
    setRefineCmd('');
  };

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT' || (e.target as HTMLElement)?.tagName === 'TEXTAREA') return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        handleUndo();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedId) deleteSelected();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const eqMap = useMemo(() => new Map((model?.equipment || []).map((e) => [e.id, e])), [model?.equipment]);
  const validationIssues: ValidationIssue[] = model?.validation_results || [];
  const errCount = validationIssues.filter((v) => v.severity === 'error').length;
  const warnCount = validationIssues.filter((v) => v.severity === 'warning').length;

  const selectedEq = selectedType === 'equipment' ? model?.equipment.find((e) => e.id === selectedId) : null;
  const selectedStream = selectedType === 'stream' ? model?.streams.find((s) => s.id === selectedId) : null;
  const selectedInst = selectedType === 'instrument' ? model?.instruments.find((i) => i.id === selectedId) : null;

  if (!model) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[520px] rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 p-8 text-center">
        <GitBranch className="w-10 h-10 text-blue-600 dark:text-cyan-400 mb-3" />
        <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">No Active Process Diagram</h2>
        <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md mt-2">
          Generate a new P&ID from natural language in the AI Process Designer, load a reference template from the Process Library, or start a blank canvas.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 mt-6">
          <button
            onClick={onOpenAiDesigner}
            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 transition-colors"
          >
            <Sparkles className="w-4 h-4" />
            Open AI Process Designer
          </button>
          <button
            onClick={() =>
              onChangeModel({
                schemaVersion: '1.0',
                project: {
                  name: 'Untitled Process Flowsheet',
                  description: 'Manual engineering P&ID workspace',
                  operationMode: 'continuous',
                  generationMode: 'manual',
                  preliminaryStatus: 'preliminary_requires_engineering_review',
                },
                process_units: [],
                equipment: [],
                streams: [],
                instruments: [],
                valves: [],
                control_loops: [],
                safety_devices: [],
                decisions: [],
                assumptions: [],
                missing_information: [],
                warnings: [],
                clarification_questions: [],
                validation_results: [],
              })
            }
            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <Plus className="w-4 h-4" />
            Start Blank Canvas
          </button>
        </div>
      </div>
    );
  }

  // Group stages for Process Block Diagram mode
  const stageBlocks = model.process_units.length > 0
    ? model.process_units
    : Array.from(new Set(model.equipment.map((e) => e.stage || 'Process Stage'))).map((stageName, i) => ({
        id: `blk-${i}`,
        name: stageName,
        sequenceOrder: i + 1,
        description: `${model.equipment.filter((e) => (e.stage || 'Process Stage') === stageName).length} unit(s)`,
        equipmentTags: model.equipment.filter((e) => (e.stage || 'Process Stage') === stageName).map((e) => e.tag),
      }));

  return (
    <div className="flex flex-col gap-3 h-[calc(100vh-120px)] min-h-[620px]">
      {/* Preliminary Engineering Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/30 text-xs text-amber-900 dark:text-amber-200">
        <div className="flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <span>
            <strong>Preliminary Engineering Diagram</strong> — {model.project.name} ({model.project.generationMode.replace('_', ' ')}). Requires qualified process & safety engineer review prior to implementation.
          </span>
        </div>
        <button
          onClick={() => setShowValidationDrawer((v) => !v)}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 font-medium hover:bg-amber-100/60 dark:hover:bg-slate-800 whitespace-nowrap"
        >
          {errCount > 0 ? (
            <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
          ) : (
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
          )}
          Validation: {errCount} Errors · {warnCount} Warnings
        </button>
      </div>

      {/* Top CAD Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        {/* Diagram View Switcher: Block / PFD / P&ID */}
        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
          {(['block', 'pfd', 'pid'] as DiagramViewMode[]).map((m) => (
            <button
              key={m}
              onClick={() => setViewMode(m)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                viewMode === m
                  ? 'bg-white dark:bg-slate-950 text-blue-600 dark:text-cyan-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {m === 'block' ? 'Block Diagram' : m === 'pfd' ? 'PFD' : 'P&ID'}
            </button>
          ))}
        </div>

        {/* Editing Tools */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={() => {
              setToolMode('select');
              setConnectSourceId(null);
            }}
            title="Select & Move"
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
              toolMode === 'select'
                ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-cyan-300'
                : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
            }`}
          >
            <MousePointer2 className="w-3.5 h-3.5" />
            Select
          </button>
          <button
            onClick={() => {
              setToolMode('pan');
              setConnectSourceId(null);
            }}
            title="Pan Canvas"
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
              toolMode === 'pan'
                ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-cyan-300'
                : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
            }`}
          >
            <Move className="w-3.5 h-3.5" />
            Pan
          </button>
          <button
            onClick={() => {
              setToolMode(toolMode === 'connect' ? 'select' : 'connect');
              setConnectSourceId(null);
            }}
            title="Connect Equipment via Pipe"
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
              toolMode === 'connect'
                ? 'border-cyan-600 bg-cyan-50 dark:bg-cyan-950/50 text-cyan-700 dark:text-cyan-300'
                : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
            }`}
          >
            <GitBranch className="w-3.5 h-3.5" />
            {connectSourceId ? 'Click Target Unit' : 'Connect Pipe'}
          </button>
          {toolMode === 'connect' && (
            <select
              value={connectLineType}
              onChange={(e) => setConnectLineType(e.target.value as LineType)}
              className="px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-800 dark:text-slate-200"
            >
              <option value="process">Process Line</option>
              <option value="liquid">Liquid Line</option>
              <option value="gas">Gas Line</option>
              <option value="steam">Steam Line</option>
              <option value="cooling_water">Cooling Water</option>
              <option value="utility">Utility Line</option>
              <option value="bypass">Bypass Line</option>
              <option value="drain">Drain Line</option>
              <option value="vent">Vent Line</option>
            </select>
          )}

          <div className="h-5 w-px bg-slate-200 dark:bg-slate-700 mx-0.5" />

          <button onClick={handleUndo} disabled={history.length === 0} title="Undo" className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800">
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button onClick={handleRedo} disabled={redoStack.length === 0} title="Redo" className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800">
            <Redo2 className="w-3.5 h-3.5" />
          </button>
          <button onClick={handleCopyPaste} disabled={!selectedId && !clipboardEq} title="Duplicate Selected" className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800">
            <Clipboard className="w-3.5 h-3.5" />
          </button>
          <button onClick={deleteSelected} disabled={!selectedId} title="Delete Selected" className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30">
            <Trash2 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => commitModel(autoLayoutProcessModel(model))}
            title="Auto-Arrange Diagram"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Wand2 className="w-3.5 h-3.5" />
            Auto-Layout
          </button>
          <button
            onClick={() => setGridSnap((g) => !g)}
            title="Toggle Grid Snap"
            className={`p-1.5 rounded-lg border text-xs ${gridSnap ? 'border-blue-500 text-blue-600 dark:text-cyan-400' : 'border-slate-200 dark:border-slate-700'}`}
          >
            <Grid className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Zoom + Exports + Drawers */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button onClick={() => setZoom((z) => Math.max(0.4, Number((z - 0.15).toFixed(2))))} className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800" title="Zoom Out">
            <Minus className="w-3.5 h-3.5" />
          </button>
          <span className="text-xs font-mono tabular-nums px-1.5 text-slate-600 dark:text-slate-300">{Math.round(zoom * 100)}%</span>
          <button onClick={() => setZoom((z) => Math.min(2.4, Number((z + 0.15).toFixed(2))))} className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800" title="Zoom In">
            <Plus className="w-3.5 h-3.5" />
          </button>
          <button onClick={() => { setZoom(1); setPan({ x: 0, y: 0 }); }} className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800" title="Reset View">
            <Maximize2 className="w-3.5 h-3.5" />
          </button>

          <div className="h-5 w-px bg-slate-200 dark:bg-slate-700 mx-0.5" />

          <button
            onClick={() => exportSvgFromElement(svgRef.current, `${model.project.name.toLowerCase().replace(/\s+/g, '_')}.svg`)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Download className="w-3.5 h-3.5" />
            SVG
          </button>
          <button
            onClick={() => exportPngFromElement(svgRef.current, `${model.project.name.toLowerCase().replace(/\s+/g, '_')}.png`, isDark)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            PNG
          </button>
          <button
            onClick={() => exportPidPdf(svgRef.current, model, isDark)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
          >
            PDF
          </button>

          <button onClick={() => setShowPalette((v) => !v)} title="Toggle Component Palette" className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800">
            <PanelLeft className="w-3.5 h-3.5" />
          </button>
          <button onClick={() => setShowInspector((v) => !v)} title="Toggle Property Inspector" className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800">
            <PanelRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Main 3-Pane CAD Workspace */}
      <div className="flex-1 flex gap-3 min-h-0 relative overflow-hidden">
        {/* Left Palette */}
        {showPalette && viewMode !== 'block' && (
          <aside className="w-56 shrink-0 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-y-auto p-3 flex flex-col gap-4">
            <div>
              <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 mb-2">Equipment Library</div>
              <div className="grid grid-cols-1 gap-1">
                {PALETTE_EQUIPMENT.map((item) => (
                  <button
                    key={item.type}
                    draggable
                    onDragStart={(e) => e.dataTransfer.setData('application/chemdesign-eq', JSON.stringify(item))}
                    onClick={() => addEquipment(item.type, item.prefix, item.label)}
                    className="flex items-center justify-between px-2.5 py-1.5 rounded-lg text-left text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-transparent hover:border-slate-200 dark:hover:border-slate-700 transition-colors"
                  >
                    <span className="truncate">{item.label}</span>
                    <span className="font-mono text-[10px] text-slate-400">{item.prefix}</span>
                  </button>
                ))}
              </div>
            </div>

            {viewMode === 'pid' && (
              <>
                <div className="border-t border-slate-200 dark:border-slate-800 pt-3">
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 mb-2">Instrumentation (ISA-5.1)</div>
                  <div className="grid grid-cols-1 gap-1">
                    {PALETTE_INSTRUMENTS.map((inst) => (
                      <button
                        key={inst.type}
                        onClick={() => addInstrument(inst)}
                        className="flex items-center justify-between px-2.5 py-1.5 rounded-lg text-left text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      >
                        <span className="truncate">{inst.label}</span>
                        <Plus className="w-3 h-3 text-slate-400" />
                      </button>
                    ))}
                  </div>
                </div>

                <div className="border-t border-slate-200 dark:border-slate-800 pt-3">
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 mb-2">Inline Valves</div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(['FCV', 'TCV', 'manual_valve', 'check_valve'] as ValveType[]).map((vt) => (
                      <button
                        key={vt}
                        onClick={() => addValveToSelectedStream(vt)}
                        className="px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        + {vt.replace('_valve', '')}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            {/* Layer Controls */}
            <div className="border-t border-slate-200 dark:border-slate-800 pt-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100 mb-2">
                <Layers className="w-3.5 h-3.5" />
                Layers
              </div>
              {Object.entries(layers).map(([k, val]) => (
                <label key={k} className="flex items-center justify-between py-1 text-xs text-slate-600 dark:text-slate-400 cursor-pointer">
                  <span className="capitalize">{k}</span>
                  <input
                    type="checkbox"
                    checked={val}
                    onChange={() => setLayers((l) => ({ ...l, [k]: !val }))}
                    className="rounded border-slate-300 text-blue-600"
                  />
                </label>
              ))}
            </div>
          </aside>
        )}

        {/* Center Interactive SVG Canvas */}
        <div
          className={`flex-1 relative rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden ${
            layers.grid ? (isDark ? 'cad-grid-dark' : 'cad-grid-light') : isDark ? 'bg-[#0B0F17]' : 'bg-white'
          }`}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const raw = e.dataTransfer.getData('application/chemdesign-eq');
            if (!raw) return;
            try {
              const item = JSON.parse(raw);
              const pt = getSvgCoords(e.clientX, e.clientY);
              addEquipment(item.type, item.prefix, item.label, pt.x - 40, pt.y - 40);
            } catch {
              // ignore invalid drop
            }
          }}
        >
          {viewMode === 'block' ? (
            /* Process Block Diagram View */
            <div className="w-full h-full overflow-auto p-8 flex flex-col justify-center">
              <div className="mb-4 text-xs font-medium text-slate-500 dark:text-slate-400">
                Process Block Diagram — {stageBlocks.length} Functional Stage(s)
              </div>
              <div className="flex flex-wrap items-center gap-4">
                {stageBlocks.map((blk, i) => (
                  <React.Fragment key={blk.id}>
                    <div className="min-w-[190px] max-w-[230px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-4">
                      <div className="text-[11px] font-mono text-blue-600 dark:text-cyan-400">Stage 0{i + 1}</div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 mt-1">{blk.name}</div>
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">{blk.description}</p>
                      {blk.equipmentTags.length > 0 && (
                        <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] font-mono text-slate-500 dark:text-slate-400">
                          {blk.equipmentTags.join(' · ')}
                        </div>
                      )}
                    </div>
                    {i < stageBlocks.length - 1 && (
                      <div className="text-slate-400 font-mono text-lg" aria-hidden="true">→</div>
                    )}
                  </React.Fragment>
                ))}
              </div>
            </div>
          ) : (
            /* Interactive PFD / P&ID Vector SVG Canvas */
            <svg
              ref={svgRef}
              viewBox="0 0 1280 720"
              className={`w-full h-full select-none ${
                toolMode === 'pan' ? 'cursor-grab active:cursor-grabbing' : toolMode === 'connect' ? 'cursor-crosshair' : 'cursor-default'
              }`}
              onWheel={(e) => {
                e.preventDefault();
                const delta = e.deltaY > 0 ? -0.08 : 0.08;
                setZoom((z) => Math.min(2.4, Math.max(0.4, Number((z + delta).toFixed(2)))));
              }}
              onMouseDown={(e) => {
                if (e.target === svgRef.current || toolMode === 'pan') {
                  if (toolMode === 'pan' || e.button === 1) {
                    setDragState({
                      kind: 'pan',
                      startX: e.clientX,
                      startY: e.clientY,
                      origX: pan.x,
                      origY: pan.y,
                    });
                  } else if (e.target === svgRef.current) {
                    setSelectedId(null);
                    setSelectedType(null);
                  }
                }
              }}
              onMouseMove={handleCanvasMouseMove}
              onMouseUp={handleCanvasMouseUp}
            >
              <defs>
                <marker id="arrow-proc" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                  <path d="M 0 1 L 10 5 L 0 9 z" fill={isDark ? '#e2e8f0' : '#1e293b'} />
                </marker>
                <marker id="arrow-blue" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#2563eb" />
                </marker>
              </defs>

              <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
                {/* 1. Streams / Pipelines Layer */}
                {layers.streams &&
                  model.streams.map((s, idx) => {
                    const style = LINE_STYLE[s.lineType] || LINE_STYLE.process;
                    const stroke =
                      s.lineType === 'process' ? (isDark ? '#e2e8f0' : '#1e293b') : style.color;
                    const { path, midX, midY } = computePipePath(s, eqMap, idx);
                    const isSelected = selectedType === 'stream' && selectedId === s.id;
                    const streamValves = model.valves.filter((v) => v.streamId === s.id);

                    return (
                      <g
                        key={s.id}
                        className="cursor-pointer"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedType('stream');
                          setSelectedId(s.id);
                        }}
                      >
                        {/* Invisible wide hit-target for easy clicking */}
                        <path d={path} fill="none" stroke="transparent" strokeWidth={14} />
                        <path
                          d={path}
                          fill="none"
                          stroke={isSelected ? '#06b6d4' : stroke}
                          strokeWidth={isSelected ? style.width + 1.4 : style.width}
                          strokeDasharray={style.dash}
                          markerEnd={s.lineType === 'liquid' ? 'url(#arrow-blue)' : 'url(#arrow-proc)'}
                        />
                        {layers.tags && (
                          <g transform={`translate(${midX}, ${midY - 12})`}>
                            <rect
                              x={-24}
                              y={-9}
                              width={48}
                              height={16}
                              rx={3}
                              fill={isDark ? '#0f172a' : '#ffffff'}
                              stroke={isSelected ? '#06b6d4' : isDark ? '#334155' : '#cbd5e1'}
                              strokeWidth={0.8}
                            />
                            <text
                              textAnchor="middle"
                              dominantBaseline="central"
                              fontSize={9}
                              fontFamily="JetBrains Mono, monospace"
                              fill={isDark ? '#e2e8f0' : '#0f172a'}
                            >
                              {s.id}
                            </text>
                          </g>
                        )}
                        {/* Inline Valves (only in P&ID mode) */}
                        {viewMode === 'pid' &&
                          streamValves.map((v, vIdx) => (
                            <g key={v.id} transform={`translate(${vIdx * 26}, 0)`}>
                              <ValveSymbol type={v.type} x={midX} y={midY + 10} strokeColor={stroke} />
                              {layers.tags && (
                                <text
                                  x={midX}
                                  y={midY + 26}
                                  textAnchor="middle"
                                  fontSize={8.5}
                                  fontFamily="JetBrains Mono, monospace"
                                  fill={isDark ? '#cbd5e1' : '#334155'}
                                >
                                  {v.tag}
                                </text>
                              )}
                            </g>
                          ))}
                      </g>
                    );
                  })}

                {/* 2. Equipment Layer */}
                {layers.equipment &&
                  model.equipment.map((eq) => {
                    const isSelected = selectedType === 'equipment' && selectedId === eq.id;
                    const isConnectSrc = connectSourceId === eq.id;
                    const strokeColor = isConnectSrc
                      ? '#06b6d4'
                      : isSelected
                      ? '#2563eb'
                      : isDark
                      ? '#e2e8f0'
                      : '#0f172a';
                    const fillColor = isDark ? '#111827' : '#ffffff';

                    return (
                      <g
                        key={eq.id}
                        transform={`translate(${eq.x}, ${eq.y})`}
                        className="cursor-move"
                        onMouseDown={(e) => {
                          e.stopPropagation();
                          if (toolMode === 'connect') {
                            handleEquipmentClick(eq);
                            return;
                          }
                          const pt = getSvgCoords(e.clientX, e.clientY);
                          setSelectedType('equipment');
                          setSelectedId(eq.id);
                          setDragState({
                            kind: 'equipment',
                            id: eq.id,
                            startX: pt.x,
                            startY: pt.y,
                            origX: eq.x,
                            origY: eq.y,
                          });
                        }}
                      >
                        <EquipmentSymbol
                          type={eq.type}
                          width={eq.width}
                          height={eq.height}
                          strokeColor={strokeColor}
                          fillColor={fillColor}
                          accentColor="#2563eb"
                        />

                        {/* Tag + Name Label */}
                        {layers.tags && (
                          <g transform={`translate(${eq.width / 2}, ${eq.height + 14})`}>
                            <text
                              textAnchor="middle"
                              fontSize={10.5}
                              fontWeight={600}
                              fontFamily="JetBrains Mono, monospace"
                              fill={isDark ? '#f8fafc' : '#0f172a'}
                            >
                              {eq.tag}
                            </text>
                            <text
                              y={13}
                              textAnchor="middle"
                              fontSize={9.5}
                              fontFamily="DM Sans, sans-serif"
                              fill={isDark ? '#94a3b8' : '#475569'}
                            >
                              {eq.name.length > 22 ? eq.name.slice(0, 21) + '…' : eq.name}
                            </text>
                          </g>
                        )}

                        {/* Selection bounding box & resize handle */}
                        {isSelected && (
                          <>
                            <rect
                              x={-4}
                              y={-4}
                              width={eq.width + 8}
                              height={eq.height + 8}
                              fill="none"
                              stroke="#2563eb"
                              strokeWidth={1.2}
                              strokeDasharray="4 3"
                              rx={4}
                            />
                            <rect
                              x={eq.width + 1}
                              y={eq.height + 1}
                              width={8}
                              height={8}
                              fill="#2563eb"
                              className="cursor-nwse-resize"
                              onMouseDown={(e) => {
                                e.stopPropagation();
                                const pt = getSvgCoords(e.clientX, e.clientY);
                                setDragState({
                                  kind: 'resize',
                                  id: eq.id,
                                  startX: pt.x,
                                  startY: pt.y,
                                  origX: eq.x,
                                  origY: eq.y,
                                  origW: eq.width,
                                  origH: eq.height,
                                });
                              }}
                            />
                          </>
                        )}
                      </g>
                    );
                  })}

                {/* 3. Instrumentation & Signal Lines Layer (only in P&ID view) */}
                {viewMode === 'pid' &&
                  layers.instruments &&
                  model.instruments.map((inst) => {
                    const targetEq = eqMap.get(inst.attachedTo);
                    const targetStream = model.streams.find((s) => s.id === inst.attachedTo);
                    let tx = inst.x;
                    let ty = inst.y + 35;
                    if (targetEq) {
                      tx = targetEq.x + targetEq.width / 2;
                      ty = targetEq.y + 8;
                    } else if (targetStream) {
                      const pipe = computePipePath(targetStream, eqMap, 0);
                      tx = pipe.midX;
                      ty = pipe.midY;
                    }

                    const isSelected = selectedType === 'instrument' && selectedId === inst.id;
                    const stroke = isSelected ? '#06b6d4' : isDark ? '#cbd5e1' : '#334155';
                    const isSafety = inst.location === 'safety_interlock' || inst.type === 'PSV' || inst.type === 'PRD';
                    const letters = inst.tag.split('-')[0] || inst.type;
                    const num = inst.tag.split('-').slice(1).join('-') || '';

                    return (
                      <g key={inst.id}>
                        {/* Dashed ISA instrument signal line */}
                        <line
                          x1={inst.x}
                          y1={inst.y}
                          x2={tx}
                          y2={ty}
                          stroke={isSafety ? '#dc2626' : '#64748b'}
                          strokeWidth={1.1}
                          strokeDasharray="3 3"
                        />
                        <g
                          transform={`translate(${inst.x}, ${inst.y})`}
                          className="cursor-move"
                          onMouseDown={(e) => {
                            e.stopPropagation();
                            const pt = getSvgCoords(e.clientX, e.clientY);
                            setSelectedType('instrument');
                            setSelectedId(inst.id);
                            setDragState({
                              kind: 'instrument',
                              id: inst.id,
                              startX: pt.x,
                              startY: pt.y,
                              origX: inst.x,
                              origY: inst.y,
                            });
                          }}
                        >
                          {inst.location === 'shared_display' && (
                            <rect
                              x={-17}
                              y={-17}
                              width={34}
                              height={34}
                              fill={isDark ? '#0f172a' : '#ffffff'}
                              stroke={stroke}
                              strokeWidth={1.3}
                            />
                          )}
                          {isSafety ? (
                            <polygon
                              points="0,-18 18,0 0,18 -18,0"
                              fill={isDark ? '#450a0a' : '#fef2f2'}
                              stroke="#dc2626"
                              strokeWidth={1.5}
                            />
                          ) : (
                            <circle
                              cx={0}
                              cy={0}
                              r={16}
                              fill={isDark ? '#0f172a' : '#ffffff'}
                              stroke={stroke}
                              strokeWidth={1.5}
                            />
                          )}
                          {(inst.location === 'panel' || inst.location === 'shared_display') && !isSafety && (
                            <line x1={-16} y1={0} x2={16} y2={0} stroke={stroke} strokeWidth={1.1} />
                          )}
                          <text
                            y={-3}
                            textAnchor="middle"
                            fontSize={8.5}
                            fontWeight={600}
                            fontFamily="JetBrains Mono, monospace"
                            fill={isSafety ? '#dc2626' : isDark ? '#f1f5f9' : '#0f172a'}
                          >
                            {letters}
                          </text>
                          <text
                            y={8}
                            textAnchor="middle"
                            fontSize={8}
                            fontFamily="JetBrains Mono, monospace"
                            fill={isDark ? '#94a3b8' : '#475569'}
                          >
                            {num}
                          </text>
                        </g>
                      </g>
                    );
                  })}
              </g>
            </svg>
          )}

          {/* Validation Floating Drawer */}
          {showValidationDrawer && (
            <div className="absolute bottom-3 left-3 right-3 max-h-56 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs p-4 shadow-lg z-20">
              <div className="flex items-center justify-between mb-2">
                <h4 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Deterministic Engineering & Structural Validation ({validationIssues.length} items)
                </h4>
                <button onClick={() => setShowValidationDrawer(false)} className="text-slate-400 hover:text-slate-700">
                  <X className="w-4 h-4" />
                </button>
              </div>
              {validationIssues.length === 0 ? (
                <div className="text-xs text-emerald-700 dark:text-emerald-400">
                  No structural, process connectivity, or instrumentation integrity errors detected.
                </div>
              ) : (
                <div className="space-y-1.5">
                  {validationIssues.map((v) => (
                    <div
                      key={v.id}
                      className="flex items-start justify-between gap-3 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 text-xs"
                    >
                      <div>
                        <span
                          className={`font-semibold mr-2 ${
                            v.severity === 'error'
                              ? 'text-rose-600'
                              : v.severity === 'warning'
                              ? 'text-amber-600'
                              : 'text-blue-600'
                          }`}
                        >
                          [{v.severity.toUpperCase()} · {v.category}]
                        </span>
                        <span className="text-slate-800 dark:text-slate-200">{v.message}</span>
                        <div className="text-slate-500 dark:text-slate-400 mt-0.5">{v.recommendation}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Property & Rationale Inspector */}
        {showInspector && (
          <aside className="w-72 shrink-0 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-y-auto p-3.5 flex flex-col gap-3">
            <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              {selectedEq
                ? `Equipment Inspector · ${selectedEq.tag}`
                : selectedStream
                ? `Stream Inspector · ${selectedStream.id}`
                : selectedInst
                ? `Instrument Inspector · ${selectedInst.tag}`
                : 'Process Summary'}
            </div>

            {selectedEq && (
              <div className="space-y-2.5 text-xs">
                <div>
                  <label className="block text-slate-500 dark:text-slate-400 mb-1">Tag</label>
                  <input
                    value={selectedEq.tag}
                    onChange={(e) =>
                      commitModel({
                        ...model,
                        equipment: model.equipment.map((eq) =>
                          eq.id === selectedEq.id ? { ...eq, tag: e.target.value } : eq
                        ),
                      })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-500 dark:text-slate-400 mb-1">Name</label>
                  <input
                    value={selectedEq.name}
                    onChange={(e) =>
                      commitModel({
                        ...model,
                        equipment: model.equipment.map((eq) =>
                          eq.id === selectedEq.id ? { ...eq, name: e.target.value } : eq
                        ),
                      })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-slate-500 dark:text-slate-400 mb-1">Temp</label>
                    <input
                      value={selectedEq.properties.temperature || ''}
                      placeholder="e.g. 65 C"
                      onChange={(e) =>
                        commitModel({
                          ...model,
                          equipment: model.equipment.map((eq) =>
                            eq.id === selectedEq.id
                              ? { ...eq, properties: { ...eq.properties, temperature: e.target.value } }
                              : eq
                          ),
                        })
                      }
                      className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-500 dark:text-slate-400 mb-1">Pressure</label>
                    <input
                      value={selectedEq.properties.pressure || ''}
                      placeholder="e.g. 1.5 bar"
                      onChange={(e) =>
                        commitModel({
                          ...model,
                          equipment: model.equipment.map((eq) =>
                            eq.id === selectedEq.id
                              ? { ...eq, properties: { ...eq.properties, pressure: e.target.value } }
                              : eq
                          ),
                        })
                      }
                      className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-slate-500 dark:text-slate-400 mb-1">Capacity / Duty</label>
                  <input
                    value={selectedEq.properties.capacity || selectedEq.properties.duty || ''}
                    placeholder="e.g. 5 m3 or 250 kW"
                    onChange={(e) =>
                      commitModel({
                        ...model,
                        equipment: model.equipment.map((eq) =>
                          eq.id === selectedEq.id
                            ? { ...eq, properties: { ...eq.properties, capacity: e.target.value } }
                            : eq
                        ),
                      })
                    }
                    className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block text-slate-500 dark:text-slate-400 mb-1">Description</label>
                  <textarea
                    rows={3}
                    value={selectedEq.description}
                    onChange={(e) =>
                      commitModel({
                        ...model,
                        equipment: model.equipment.map((eq) =>
                          eq.id === selectedEq.id ? { ...eq, description: e.target.value } : eq
                        ),
                      })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
                <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-1">
                  <div className="text-[11px] text-slate-500">
                    Origin: <span className="font-mono text-slate-800 dark:text-slate-200">{selectedEq.origin}</span>
                  </div>
                  {selectedEq.rationale && (
                    <div className="text-[11px] text-slate-600 dark:text-slate-400">
                      Selection rationale: {selectedEq.rationale}
                    </div>
                  )}
                </div>
              </div>
            )}

            {selectedStream && (
              <div className="space-y-2.5 text-xs">
                <div>
                  <label className="block text-slate-500 dark:text-slate-400 mb-1">Stream ID</label>
                  <input
                    value={selectedStream.id}
                    onChange={(e) =>
                      commitModel({
                        ...model,
                        streams: model.streams.map((s) =>
                          s.id === selectedStream.id ? { ...s, id: e.target.value } : s
                        ),
                      })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-500 dark:text-slate-400 mb-1">Stream Name</label>
                  <input
                    value={selectedStream.name}
                    onChange={(e) =>
                      commitModel({
                        ...model,
                        streams: model.streams.map((s) =>
                          s.id === selectedStream.id ? { ...s, name: e.target.value } : s
                        ),
                      })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block text-slate-500 dark:text-slate-400 mb-1">Line Type</label>
                  <select
                    value={selectedStream.lineType}
                    onChange={(e) =>
                      commitModel({
                        ...model,
                        streams: model.streams.map((s) =>
                          s.id === selectedStream.id ? { ...s, lineType: e.target.value as LineType } : s
                        ),
                      })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  >
                    <option value="process">Process</option>
                    <option value="liquid">Liquid</option>
                    <option value="gas">Gas</option>
                    <option value="steam">Steam</option>
                    <option value="cooling_water">Cooling Water</option>
                    <option value="utility">Utility</option>
                    <option value="bypass">Bypass</option>
                    <option value="drain">Drain</option>
                    <option value="vent">Vent</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-slate-500 dark:text-slate-400 mb-1">Temp</label>
                    <input
                      value={selectedStream.properties.temperature || ''}
                      onChange={(e) =>
                        commitModel({
                          ...model,
                          streams: model.streams.map((s) =>
                            s.id === selectedStream.id
                              ? { ...s, properties: { ...s.properties, temperature: e.target.value } }
                              : s
                          ),
                        })
                      }
                      className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-500 dark:text-slate-400 mb-1">Mass Flow</label>
                    <input
                      value={selectedStream.properties.mass_flow || ''}
                      onChange={(e) =>
                        commitModel({
                          ...model,
                          streams: model.streams.map((s) =>
                            s.id === selectedStream.id
                              ? { ...s, properties: { ...s.properties, mass_flow: e.target.value } }
                              : s
                          ),
                        })
                      }
                      className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                    />
                  </div>
                </div>
              </div>
            )}

            {selectedInst && (
              <div className="space-y-2.5 text-xs">
                <div>
                  <label className="block text-slate-500 dark:text-slate-400 mb-1">Instrument Tag</label>
                  <input
                    value={selectedInst.tag}
                    onChange={(e) =>
                      commitModel({
                        ...model,
                        instruments: model.instruments.map((i) =>
                          i.id === selectedInst.id ? { ...i, tag: e.target.value } : i
                        ),
                      })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-500 dark:text-slate-400 mb-1">Setpoint / Range</label>
                  <input
                    value={selectedInst.setpoint || ''}
                    placeholder="e.g. 65 C"
                    onChange={(e) =>
                      commitModel({
                        ...model,
                        instruments: model.instruments.map((i) =>
                          i.id === selectedInst.id ? { ...i, setpoint: e.target.value } : i
                        ),
                      })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                  />
                </div>
                <div className="pt-2 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-400">
                  <div>Origin: <span className="font-mono">{selectedInst.origin}</span></div>
                  <div className="mt-1">Justification: {selectedInst.rationale}</div>
                </div>
              </div>
            )}

            {!selectedEq && !selectedStream && !selectedInst && (
              <div className="text-xs text-slate-600 dark:text-slate-400 space-y-2.5">
                <p>Click any equipment unit, pipeline, or instrument bubble to edit tags, operating parameters, or inspect design rationale.</p>
                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200 dark:border-slate-800 font-mono tabular-nums">
                  <div>Equipment: {model.equipment.length}</div>
                  <div>Streams: {model.streams.length}</div>
                  <div>Instruments: {model.instruments.length}</div>
                  <div>Loops: {model.control_loops.length}</div>
                </div>
                {model.assumptions.length > 0 && (
                  <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
                    <div className="font-semibold text-slate-800 dark:text-slate-200 mb-1">Assumptions</div>
                    <ul className="list-disc pl-4 space-y-1">
                      {model.assumptions.slice(0, 4).map((a, i) => (
                        <li key={i}>{a}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </aside>
        )}
      </div>

      {/* Interactive AI Natural-Language Refinement Bar */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3">
        <form onSubmit={handleRunRefinement} className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 text-xs font-medium text-blue-600 dark:text-cyan-400 shrink-0">
            <Sparkles className="w-4 h-4" />
            AI Refine P&ID:
          </div>
          <input
            type="text"
            value={refineCmd}
            onChange={(e) => setRefineCmd(e.target.value)}
            placeholder='e.g. "Add a heat exchanger before the reactor" or "Add a bypass line around HX-101"'
            className="flex-1 min-w-[240px] px-3 py-2 min-h-[40px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <button
            type="submit"
            disabled={refining || !refineCmd.trim()}
            className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs font-medium hover:bg-slate-800 dark:hover:bg-blue-700 disabled:opacity-50"
          >
            {refining ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            {refining ? 'Evaluating…' : 'Propose Change'}
          </button>
        </form>

        {refineError && (
          <div className="mt-2 text-xs text-rose-600 dark:text-rose-400">{refineError}</div>
        )}

        {proposal && (
          <div className="mt-3 p-3 rounded-lg border border-blue-200 dark:border-cyan-800 bg-blue-50/70 dark:bg-cyan-950/30 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-slate-800 dark:text-slate-200">
              <div className="font-semibold">Proposed Modification (Awaiting Confirmation)</div>
              <div className="mt-0.5">{proposal.changesSummary}</div>
              {proposal.affectedTags.length > 0 && (
                <div className="mt-1 font-mono text-[11px] text-blue-700 dark:text-cyan-300">
                  Affected tags: {proposal.affectedTags.join(', ')}
                </div>
              )}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => setProposal(null)}
                className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800"
              >
                Discard
              </button>
              <button
                onClick={applyProposal}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
              >
                <Eye className="w-3.5 h-3.5" />
                Approve & Apply
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
