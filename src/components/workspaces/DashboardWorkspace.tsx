import React from 'react';
import {
  Activity,
  ArrowRight,
  BarChart3,
  BookOpen,
  Calculator,
  Code2,
  FileSpreadsheet,
  Flame,
  FolderPlus,
  GitBranch,
  Layers,
  Sparkles,
  Thermometer,
  Waves,
} from 'lucide-react';
import { EngineeringProject, WorkspaceId } from '../../types/engineering';

interface DashboardWorkspaceProps {
  projects: EngineeringProject[];
  activeProject: EngineeringProject;
  onSelectProject: (id: string) => void;
  onCreateProject: () => void;
  onNavigate: (ws: WorkspaceId) => void;
}

const QUICK_MODULES: Array<{ id: WorkspaceId; title: string; subtitle: string; icon: React.ReactNode }> = [
  { id: 'ai-designer', title: 'AI Process Designer', subtitle: 'Prompt-to-P&ID synthesis', icon: <Sparkles className="w-4 h-4 text-blue-600 dark:text-cyan-400" /> },
  { id: 'pid-studio', title: 'P&ID CAD Studio', subtitle: 'Edit equipment, pipes & ISA loops', icon: <GitBranch className="w-4 h-4 text-blue-600 dark:text-cyan-400" /> },
  { id: 'mass-balance', title: 'Mass Balance', subtitle: 'Stoichiometry, recycle & purge', icon: <Layers className="w-4 h-4 text-blue-600 dark:text-cyan-400" /> },
  { id: 'energy-balance', title: 'Energy Balance', subtitle: 'Enthalpy, reaction & duties', icon: <Flame className="w-4 h-4 text-blue-600 dark:text-cyan-400" /> },
  { id: 'heat-transfer', title: 'Heat Transfer', subtitle: 'LMTD & ε-NTU exchanger sizing', icon: <Thermometer className="w-4 h-4 text-blue-600 dark:text-cyan-400" /> },
  { id: 'fluid-mechanics', title: 'Fluid Mechanics', subtitle: 'Darcy-Weisbach & pump power', icon: <Waves className="w-4 h-4 text-blue-600 dark:text-cyan-400" /> },
  { id: 'separation-processes', title: 'Separation Processes', subtitle: 'McCabe-Thiele & distillation', icon: <Activity className="w-4 h-4 text-blue-600 dark:text-cyan-400" /> },
  { id: 'process-data', title: 'Process Data Analysis', subtitle: 'CSV/XLSX/JSON mapping & audit', icon: <FileSpreadsheet className="w-4 h-4 text-blue-600 dark:text-cyan-400" /> },
  { id: 'matlab-generator', title: 'MATLAB Generator', subtitle: 'Execution-ready .m scripts', icon: <Code2 className="w-4 h-4 text-blue-600 dark:text-cyan-400" /> },
  { id: 'graphs', title: 'Graphs & Plots', subtitle: 'VLE, Sankey & ternary curves', icon: <BarChart3 className="w-4 h-4 text-blue-600 dark:text-cyan-400" /> },
  { id: 'process-library', title: 'Engineering Library', subtitle: '19 unit ops, properties & refs', icon: <BookOpen className="w-4 h-4 text-blue-600 dark:text-cyan-400" /> },
  { id: 'equipment-design', title: 'Equipment Sizing', subtitle: 'Vessel geometry & shell check', icon: <Calculator className="w-4 h-4 text-blue-600 dark:text-cyan-400" /> },
];

export const DashboardWorkspace: React.FC<DashboardWorkspaceProps> = ({
  projects,
  activeProject,
  onSelectProject,
  onCreateProject,
  onNavigate,
}) => {
  const totalCalculations = projects.reduce((acc, p) => acc + p.calculations.length, 0);
  const totalDiagrams = projects.filter((p) => p.processModel !== null).length;

  return (
    <div className="space-y-8 max-w-[1200px] mx-auto">
      {/* Primary Hero / Action Row */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <div className="text-xs font-medium text-blue-600 dark:text-cyan-400">
            CHEMDESIGN X · AI Process Intelligence Studio
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Autonomous P&ID Synthesis & Chemical Process Engineering
          </h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400">
            Describe a chemical process to generate an editable, validated P&ID, run deterministic mass and energy balances, analyze plant datasets, and export MATLAB scripts and engineering reports.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row md:flex-col gap-2.5 shrink-0">
          <button
            onClick={onCreateProject}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 transition-colors whitespace-nowrap"
          >
            <FolderPlus className="w-4 h-4" />
            Create New Engineering Project
          </button>
          <button
            onClick={() => onNavigate('ai-designer')}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <Sparkles className="w-4 h-4" />
            Open AI Process Designer
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500">Engineering Projects</div>
          <div className="text-2xl font-mono font-semibold tabular-nums mt-1">{projects.length}</div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500">Saved P&ID Diagrams</div>
          <div className="text-2xl font-mono font-semibold tabular-nums mt-1">{totalDiagrams}</div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500">Verified Calculations</div>
          <div className="text-2xl font-mono font-semibold tabular-nums mt-1">{totalCalculations}</div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500">Active Project Equipment</div>
          <div className="text-2xl font-mono font-semibold tabular-nums mt-1">
            {activeProject.processModel?.equipment.length ?? 0}
          </div>
        </div>
      </div>

      {/* Recent Projects & Active Calculations */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Engineering Projects & Saved P&IDs</h2>
            <button onClick={onCreateProject} className="text-xs font-medium text-blue-600 dark:text-cyan-400 hover:underline">
              + New Project
            </button>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {projects.map((p) => {
              const isCurrent = p.id === activeProject.id;
              return (
                <div
                  key={p.id}
                  onClick={() => onSelectProject(p.id)}
                  className={`py-3 px-3 -mx-3 rounded-lg flex flex-wrap items-center justify-between gap-3 cursor-pointer transition-colors ${
                    isCurrent ? 'bg-blue-50/60 dark:bg-blue-950/30' : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {p.name}
                    </div>
                    <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5">
                      <span>{p.processModel ? `${p.processModel.equipment.length} units · ${p.processModel.streams.length} streams` : 'No diagram yet'}</span>
                      <span aria-hidden="true">·</span>
                      <span>{p.calculations.length} calculations</span>
                      <span aria-hidden="true">·</span>
                      <span>Updated {new Date(p.updatedAt).toLocaleDateString()}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {p.processModel && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectProject(p.id);
                          onNavigate('pid-studio');
                        }}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-white dark:hover:bg-slate-900"
                      >
                        Open P&ID
                      </button>
                    )}
                    <ArrowRight className="w-4 h-4 text-slate-400" />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Recent Calculations */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-4">Recent Calculations</h2>
          {activeProject.calculations.length === 0 ? (
            <div className="text-xs text-slate-500 py-6 text-center">
              No saved calculations in "{activeProject.name}" yet. Open Mass Balance or Heat Transfer to run and save a calculation.
            </div>
          ) : (
            <div className="space-y-3">
              {activeProject.calculations.slice(0, 5).map((c) => (
                <div key={c.id} className="pb-3 border-b border-slate-100 dark:border-slate-800 last:border-0 text-xs">
                  <div className="font-medium text-slate-800 dark:text-slate-200">{c.title}</div>
                  <div className="text-slate-500 mt-0.5">{c.module} · {new Date(c.timestamp).toLocaleTimeString()}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Quick Access Engineering Modules */}
      <div>
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-3">Engineering Modules</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {QUICK_MODULES.map((m) => (
            <button
              key={m.id}
              onClick={() => onNavigate(m.id)}
              className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-blue-400 dark:hover:border-cyan-600 transition-colors"
            >
              <div className="flex items-center justify-between">
                {m.icon}
                <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
              </div>
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 mt-2.5">{m.title}</div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{m.subtitle}</div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
