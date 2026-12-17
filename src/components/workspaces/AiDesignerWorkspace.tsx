import React, { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Database,
  FileSpreadsheet,
  HelpCircle,
  Info,
  Loader2,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { ProcessDataset, ProcessModel } from '../../types/engineering';

interface AiDesignerWorkspaceProps {
  activeModel: ProcessModel | null;
  datasets: ProcessDataset[];
  aiModel: string;
  tagConvention: string;
  initialMode?: 'quick' | 'detailed' | 'data_driven';
  initialDatasetId?: string;
  onModelGenerated: (model: ProcessModel) => void;
  onOpenPidStudio: () => void;
}

const EXAMPLE_PROMPTS = [
  {
    label: 'Biodiesel Production (WCO + MeOH + NaOH)',
    prompt:
      'Design a continuous biodiesel production process from waste cooking oil using methanol and sodium hydroxide as catalyst. Include oil pretreatment, feed storage, metering pumps, catalyst mixing, transesterification reactor, glycerol phase separation, methanol recovery column, water washing, vacuum drying, and final biodiesel storage with temperature, pressure, and flow control loops and preliminary safety relief.',
  },
  {
    label: 'Green Ammonia Synthesis Loop (Novel Flowsheet)',
    prompt:
      'Design a continuous green ammonia synthesis process from electrolytic hydrogen and air-separated nitrogen. Include multi-stage gas compression with intercooling, feed-effluent heat exchanger, catalytic Haber-Bosch synthesis reactor, high-pressure ammonia condenser, flash separator with unreacted gas recycle and purge stream, and liquid ammonia storage.',
  },
  {
    label: 'Bio-Succinic Acid Fermentation & Crystallization',
    prompt:
      'Design a process for bio-succinic acid recovery from fermentation broth including cell filtration, acidification mixing tank, vacuum evaporation concentration, cooling crystallization, crystal filtration, and rotary drying.',
  },
];

export const AiDesignerWorkspace: React.FC<AiDesignerWorkspaceProps> = ({
  activeModel,
  datasets,
  aiModel,
  tagConvention,
  initialMode = 'detailed',
  initialDatasetId,
  onModelGenerated,
  onOpenPidStudio,
}) => {
  const initialDs = datasets.find((d) => d.id === initialDatasetId);
  const [prompt, setPrompt] = useState(
    initialDs
      ? `Construct a data-driven P&ID from uploaded dataset "${initialDs.name}" containing ${initialDs.rows.length} process records with columns (${initialDs.headers.join(', ')}). Preserve user-specified conditions and clearly label inferred equipment.`
      : EXAMPLE_PROMPTS[0].prompt
  );
  const [genMode, setGenMode] = useState<'quick' | 'detailed' | 'data_driven'>(initialMode);
  const [selectedDatasetId, setSelectedDatasetId] = useState<string>(initialDatasetId || datasets[0]?.id || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pipelineTrace, setPipelineTrace] = useState<Array<{ stage: string; status: string }>>([]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) return;
    setLoading(true);
    setError(null);
    setPipelineTrace([]);

    try {
      const ds = genMode === 'data_driven' ? datasets.find((d) => d.id === selectedDatasetId) : null;
      const res = await fetch('/api/ai/generate-pid', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: prompt.trim(),
          mode: genMode,
          model: aiModel,
          tagConvention,
          dataContext: ds
            ? { name: ds.name, headers: ds.headers, columnMapping: ds.columnMapping, sampleRows: ds.rows.slice(0, 12) }
            : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to synthesize process diagram.');
      }
      setPipelineTrace(data.pipelineTrace || []);
      onModelGenerated(data.processModel);
    } catch (err: any) {
      setError(err.message || 'An unexpected error occurred during AI process synthesis.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-[1200px] mx-auto">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Autonomous AI Process Designer
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 max-w-2xl">
            Describe any chemical process in natural language. The engine decomposes unit operations, selects equipment, designs ISA-5.1 control loops, validates topology, and builds an editable P&ID without relying on canned templates.
          </p>
        </div>
        {activeModel && (
          <button
            onClick={onOpenPidStudio}
            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 transition-colors shrink-0"
          >
            Open in P&ID Studio
            <ArrowRight className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Prompt & Mode Builder Card */}
      <form
        onSubmit={handleGenerate}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
            {(
              [
                { id: 'quick', label: 'Quick Generation' },
                { id: 'detailed', label: 'Detailed Engineering' },
                { id: 'data_driven', label: 'Data-Driven' },
              ] as const
            ).map((m) => (
              <button
                type="button"
                key={m.id}
                onClick={() => setGenMode(m.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                  genMode === m.id
                    ? 'bg-white dark:bg-slate-950 text-blue-600 dark:text-cyan-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div className="text-xs text-slate-500 dark:text-slate-400">
            Tag standard: <span className="font-mono font-medium text-slate-800 dark:text-slate-200">{tagConvention}</span>
          </div>
        </div>

        {genMode === 'data_driven' && (
          <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex flex-wrap items-center gap-3 text-xs">
            <FileSpreadsheet className="w-4 h-4 text-cyan-600" />
            <span className="font-medium text-slate-700 dark:text-slate-300">Process Dataset Source:</span>
            {datasets.length === 0 ? (
              <span className="text-slate-500">No datasets uploaded yet — upload CSV/XLSX/JSON in Process Data tab first, or describe data inline below.</span>
            ) : (
              <select
                value={selectedDatasetId}
                onChange={(e) => setSelectedDatasetId(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              >
                {datasets.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.rows.length} rows)
                  </option>
                ))}
              </select>
            )}
          </div>
        )}

        <div>
          <label htmlFor="process-prompt" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
            Process Engineering Specification Prompt
          </label>
          <textarea
            id="process-prompt"
            rows={4}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Describe raw materials, unit operations, reaction/separation conditions, products, recycle streams, and control/safety requirements..."
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        {/* Example Presets */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-slate-500 dark:text-slate-400">Example prompts:</span>
          {EXAMPLE_PROMPTS.map((ex) => (
            <button
              type="button"
              key={ex.label}
              onClick={() => setPrompt(ex.prompt)}
              className="text-xs text-blue-600 dark:text-cyan-400 hover:underline px-1.5 py-0.5"
            >
              {ex.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
            <span>Outputs are marked preliminary and require review by a qualified chemical/process engineer.</span>
          </div>
          <button
            type="submit"
            disabled={loading || prompt.trim().length < 8}
            className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50 transition-colors"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {loading ? 'Synthesizing & Validating P&ID…' : 'Generate Autonomous P&ID'}
          </button>
        </div>
      </form>

      {/* Error State */}
      {error && (
        <div className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 p-4 flex items-start gap-3 text-sm text-rose-800 dark:text-rose-200">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <div>
            <div className="font-semibold">AI Generation Error</div>
            <div className="text-xs mt-1">{error}</div>
          </div>
        </div>
      )}

      {/* AI Reasoning Pipeline Trace */}
      {pipelineTrace.length > 0 && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 mb-3">
            Autonomous AI Reasoning Pipeline Execution
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {pipelineTrace.map((step, idx) => (
              <div key={idx} className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
                <div className="flex items-center justify-between text-[11px] font-mono text-slate-500">
                  <span>Stage 0{idx + 1}</span>
                  {step.status === 'completed' ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                  )}
                </div>
                <div className="text-xs font-medium text-slate-800 dark:text-slate-200 mt-1">{step.stage}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Structured Process Output & Transparency Review */}
      {activeModel && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Summary Metrics */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 lg:col-span-2">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">{activeModel.project.name}</h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">{activeModel.project.description}</p>
                </div>
                <span className="text-xs font-mono text-amber-700 dark:text-amber-400">
                  Preliminary · {activeModel.project.operationMode}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4 pt-4 border-t border-slate-200 dark:border-slate-800">
                <div>
                  <div className="text-xs text-slate-500">Equipment</div>
                  <div className="text-xl font-mono font-semibold tabular-nums mt-0.5">{activeModel.equipment.length}</div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Streams</div>
                  <div className="text-xl font-mono font-semibold tabular-nums mt-0.5">{activeModel.streams.length}</div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Instruments</div>
                  <div className="text-xl font-mono font-semibold tabular-nums mt-0.5">{activeModel.instruments.length}</div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Control Loops</div>
                  <div className="text-xl font-mono font-semibold tabular-nums mt-0.5">{activeModel.control_loops.length}</div>
                </div>
              </div>
            </div>

            {/* Missing Information & Clarifications */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100 mb-2">
                <HelpCircle className="w-4 h-4 text-blue-600 dark:text-cyan-400" />
                Missing Information & Clarifications
              </div>
              {activeModel.missing_information.length === 0 && activeModel.clarification_questions.length === 0 ? (
                <p className="text-xs text-slate-500">No critical missing specifications flagged.</p>
              ) : (
                <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300 list-disc pl-4">
                  {activeModel.missing_information.map((m, i) => (
                    <li key={`m-${i}`}>{m}</li>
                  ))}
                  {activeModel.clarification_questions.map((q, i) => (
                    <li key={`q-${i}`} className="text-blue-700 dark:text-cyan-300">{q}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Equipment Selection Decisions & Rationale Table */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                <Database className="w-4 h-4 text-blue-600 dark:text-cyan-400" />
                Synthesized Equipment Schedule & Selection Provenance
              </div>
              <button
                onClick={onOpenPidStudio}
                className="text-xs font-medium text-blue-600 dark:text-cyan-400 hover:underline"
              >
                Edit in P&ID Studio →
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="py-2.5 px-4 font-medium">Tag</th>
                    <th className="py-2.5 px-4 font-medium">Equipment</th>
                    <th className="py-2.5 px-4 font-medium">Type</th>
                    <th className="py-2.5 px-4 font-medium">Stage</th>
                    <th className="py-2.5 px-4 font-medium">Provenance</th>
                    <th className="py-2.5 px-4 font-medium">Engineering Rationale</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {activeModel.equipment.map((eq) => (
                    <tr key={eq.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 px-4 font-mono font-semibold text-slate-900 dark:text-slate-100">{eq.tag}</td>
                      <td className="py-2.5 px-4 text-slate-800 dark:text-slate-200">{eq.name}</td>
                      <td className="py-2.5 px-4 font-mono text-slate-500">{eq.type}</td>
                      <td className="py-2.5 px-4 text-slate-600 dark:text-slate-400">{eq.stage || '—'}</td>
                      <td className="py-2.5 px-4 font-mono text-slate-600 dark:text-slate-300">{eq.origin}</td>
                      <td className="py-2.5 px-4 text-slate-600 dark:text-slate-400 max-w-md">{eq.rationale || eq.description}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Control Loops & Assumptions */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
                Control Loops & Safety Devices
              </h3>
              <div className="space-y-2.5 text-xs">
                {activeModel.control_loops.map((cl) => (
                  <div key={cl.id} className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800">
                    <div className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                      Loop {cl.loopNumber}: {cl.sensorTag} → {cl.controllerTag} → {cl.finalElementTag}
                    </div>
                    <div className="text-slate-600 dark:text-slate-400 mt-0.5">
                      {cl.controlledVariable} ({cl.strategy}) — {cl.rationale}
                    </div>
                  </div>
                ))}
                {activeModel.safety_devices.map((sd) => (
                  <div key={sd.id} className="p-2.5 rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50/40 dark:bg-amber-950/20">
                    <div className="font-mono font-semibold text-amber-800 dark:text-amber-300">
                      {sd.tag} ({sd.type}) protecting {sd.protectedEquipment}
                    </div>
                    <div className="text-amber-700 dark:text-amber-400 mt-0.5">{sd.preliminaryNote}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <div>
                <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-slate-100 mb-2">
                  <Info className="w-4 h-4 text-blue-600 dark:text-cyan-400" />
                  Disclosed Assumptions
                </div>
                <ul className="list-disc pl-4 space-y-1 text-xs text-slate-600 dark:text-slate-400">
                  {activeModel.assumptions.map((a, i) => (
                    <li key={i}>{a}</li>
                  ))}
                </ul>
              </div>
              {activeModel.warnings.length > 0 && (
                <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
                  <div className="flex items-center gap-1.5 text-sm font-semibold text-amber-700 dark:text-amber-400 mb-2">
                    <AlertTriangle className="w-4 h-4" />
                    Engineering & Safety Warnings
                  </div>
                  <ul className="list-disc pl-4 space-y-1 text-xs text-amber-800 dark:text-amber-300">
                    {activeModel.warnings.map((w, i) => (
                      <li key={i}>{w}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
