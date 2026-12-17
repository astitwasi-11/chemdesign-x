import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  BookOpen,
  Box,
  Calculator,
  Code2,
  FileSpreadsheet,
  FileText,
  Flame,
  FolderPlus,
  GitBranch,
  LayoutDashboard,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  Sparkles,
  Sun,
  Thermometer,
  Waves,
  Wind,
  X,
} from 'lucide-react';
import { parseRoute, WORKSPACE_PATHS } from './utils/routes';
import { LandingPage } from './components/landing/LandingPage';
import { PROCESS_TEMPLATES } from './data/engineeringLibrary';
import { MatlabOperationType } from './engine/matlabGenerator';
import {
  AppSettings,
  CalculationRecord,
  EngineeringProject,
  LibraryComponent,
  ProcessDataset,
  ProcessModel,
  WorkspaceId,
} from './types/engineering';
import { PidEditor } from './components/pid/PidEditor';
import { AiAssistantDrawer } from './components/workspaces/AiAssistantDrawer';
import { AiDesignerWorkspace } from './components/workspaces/AiDesignerWorkspace';
import { CalculationWorkspaces } from './components/workspaces/CalculationWorkspaces';
import { DashboardWorkspace } from './components/workspaces/DashboardWorkspace';
import {
  GraphsWorkspace,
  MatlabGeneratorWorkspace,
  ProcessDataWorkspace,
  ProcessLibraryWorkspace,
  ReportsWorkspace,
  SettingsWorkspace,
} from './components/workspaces/DataAndLibraryWorkspaces';

const DEFAULT_PROJECT: EngineeringProject = {
  id: 'proj-default-distillation',
  name: 'Benzene–Toluene Separation Study',
  description: 'Initial benchmark workspace loaded with a reference continuous distillation flowsheet.',
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  processModel: PROCESS_TEMPLATES[0].model,
  calculations: [],
  datasets: [],
  notes: '',
};

const NAV_ITEMS: Array<{ id: WorkspaceId; label: string; icon: React.ReactNode; group: string }> = [
  { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" />, group: 'Workspace' },
  { id: 'ai-designer', label: 'AI Process Designer', icon: <Sparkles className="w-4 h-4" />, group: 'Design' },
  { id: 'pid-studio', label: 'P&ID Studio', icon: <GitBranch className="w-4 h-4" />, group: 'Design' },
  { id: 'process-library', label: 'Process Library', icon: <BookOpen className="w-4 h-4" />, group: 'Design' },
  { id: 'mass-balance', label: 'Mass Balance', icon: <Box className="w-4 h-4" />, group: 'Simulation & Balances' },
  { id: 'energy-balance', label: 'Energy Balance', icon: <Flame className="w-4 h-4" />, group: 'Simulation & Balances' },
  { id: 'equipment-design', label: 'Equipment Design', icon: <Calculator className="w-4 h-4" />, group: 'Simulation & Balances' },
  { id: 'thermodynamics', label: 'Thermodynamic Analysis', icon: <Activity className="w-4 h-4" />, group: 'Unit Operations' },
  { id: 'heat-transfer', label: 'Heat Transfer', icon: <Thermometer className="w-4 h-4" />, group: 'Unit Operations' },
  { id: 'fluid-mechanics', label: 'Fluid Mechanics', icon: <Waves className="w-4 h-4" />, group: 'Unit Operations' },
  { id: 'separation-processes', label: 'Separation Processes', icon: <Wind className="w-4 h-4" />, group: 'Unit Operations' },
  { id: 'mass-transfer', label: 'Mass Transfer', icon: <Wind className="w-4 h-4" />, group: 'Unit Operations' },
  { id: 'reaction-engineering', label: 'Reaction Engineering', icon: <Activity className="w-4 h-4" />, group: 'Unit Operations' },
  { id: 'process-data', label: 'Process Data Analysis', icon: <FileSpreadsheet className="w-4 h-4" />, group: 'Data & Deliverables' },
  { id: 'matlab-generator', label: 'MATLAB Code Generator', icon: <Code2 className="w-4 h-4" />, group: 'Data & Deliverables' },
  { id: 'graphs', label: 'Graph & Visualization', icon: <BarChart3 className="w-4 h-4" />, group: 'Data & Deliverables' },
  { id: 'reports', label: 'Reports & Export', icon: <FileText className="w-4 h-4" />, group: 'Data & Deliverables' },
  { id: 'settings', label: 'Settings', icon: <Settings className="w-4 h-4" />, group: 'System' },
];

export default function App() {
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem('chemdesign_theme') === 'dark';
    } catch {
      return false;
    }
  });

  const initialRoute = useMemo(() => parseRoute(window.location.pathname), []);
  const [inWorkspace, setInWorkspace] = useState<boolean>(initialRoute.isWorkspace);
  const [activeWorkspace, setActiveWorkspace] = useState<WorkspaceId>(initialRoute.workspace);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const [projects, setProjects] = useState<EngineeringProject[]>(() => {
    try {
      const saved = localStorage.getItem('chemdesign_projects');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return [DEFAULT_PROJECT];
  });
  const [activeProjectId, setActiveProjectId] = useState<string>(() => projects[0]?.id || DEFAULT_PROJECT.id);
  const [customComponents, setCustomComponents] = useState<LibraryComponent[]>([]);
  const [settings, setSettings] = useState<AppSettings>({
    aiModel: 'gemini-4-hydrogen',
    tagConvention: 'ISA-5.1',
    unitSystem: 'Metric_Industrial',
    gridSnap: true,
    showPreliminaryBanner: true,
  });

  const [newProjectModal, setNewProjectModal] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');
  const [newProjectDesc, setNewProjectDesc] = useState('');

  const [matlabContext, setMatlabContext] = useState<{
    op: MatlabOperationType;
    params: Record<string, number | string>;
  }>({ op: 'mass_balance', params: { feedFlow: 1000, conversion: 0.85, selectivity: 0.95 } });
  const [aiDesignerInit, setAiDesignerInit] = useState<{
    mode: 'quick' | 'detailed' | 'data_driven';
    datasetId?: string;
  }>({ mode: 'detailed' });

  // Sync browser Back/Forward navigation
  useEffect(() => {
    const onPopState = () => {
      const parsed = parseRoute(window.location.pathname);
      setInWorkspace(parsed.isWorkspace);
      setActiveWorkspace(parsed.workspace);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Sync dark mode class on <html> (apply dark theme only inside workspace; keep landing page light & crisp)
  useEffect(() => {
    document.documentElement.classList.toggle('dark', inWorkspace && isDark);
    try {
      localStorage.setItem('chemdesign_theme', isDark ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [isDark, inWorkspace]);

  // Load persisted projects & custom components from backend on mount
  useEffect(() => {
    fetch('/api/projects')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.projects && Array.isArray(data.projects) && data.projects.length > 0) {
          setProjects(data.projects);
          setActiveProjectId(data.projects[0].id);
        }
      })
      .catch(() => {});

    fetch('/api/library/custom')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.components && Array.isArray(data.components)) {
          setCustomComponents(data.components);
        }
      })
      .catch(() => {});
  }, []);

  const persistProject = (proj: EngineeringProject) => {
    setProjects((prev) => {
      const next = prev.some((p) => p.id === proj.id)
        ? prev.map((p) => (p.id === proj.id ? proj : p))
        : [proj, ...prev];
      try {
        localStorage.setItem('chemdesign_projects', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });

    fetch('/api/projects', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(proj),
    }).catch(() => {});
  };

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) || projects[0] || DEFAULT_PROJECT,
    [projects, activeProjectId]
  );

  const handleUpdateModel = (nextModel: ProcessModel) => {
    persistProject({
      ...activeProject,
      updatedAt: new Date().toISOString(),
      processModel: nextModel,
    });
  };

  const handleSaveCalculation = (rec: CalculationRecord) => {
    persistProject({
      ...activeProject,
      updatedAt: new Date().toISOString(),
      calculations: [rec, ...activeProject.calculations],
    });
  };

  const handleAddDataset = (ds: ProcessDataset) => {
    persistProject({
      ...activeProject,
      updatedAt: new Date().toISOString(),
      datasets: [ds, ...activeProject.datasets],
    });
  };

  const handleCreateProject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProjectName.trim()) return;
    const proj: EngineeringProject = {
      id: `proj-${Date.now().toString(36)}`,
      name: newProjectName.trim(),
      description: newProjectDesc.trim() || 'Custom chemical process engineering project',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      processModel: null,
      calculations: [],
      datasets: [],
      notes: '',
    };
    persistProject(proj);
    setActiveProjectId(proj.id);
    setNewProjectName('');
    setNewProjectDesc('');
    setNewProjectModal(false);
    navigateWorkspace('ai-designer');
  };

  const handleAddCustomComponent = (comp: LibraryComponent) => {
    setCustomComponents((c) => [...c, comp]);
    fetch('/api/library/custom', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(comp),
    }).catch(() => {});
  };

  const navigateWorkspace = (ws: WorkspaceId) => {
    setInWorkspace(true);
    setActiveWorkspace(ws);
    const targetPath = WORKSPACE_PATHS[ws] || '/workspace';
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
  };

  const navigateToLanding = () => {
    setInWorkspace(false);
    setAssistantOpen(false);
    if (window.location.pathname !== '/') {
      window.history.pushState({}, '', '/');
    }
    window.scrollTo({ top: 0 });
  };

  const handleEnterFromLanding = (
    target: WorkspaceId = 'dashboard',
    options?: { openNewProject?: boolean; templateModel?: ProcessModel }
  ) => {
    if (options?.templateModel) {
      handleUpdateModel(options.templateModel);
    }
    if (options?.openNewProject) {
      setNewProjectModal(true);
    }
    navigateWorkspace(target);
    window.scrollTo({ top: 0 });
  };

  const handleGeneratePidFromData = async (ds: ProcessDataset) => {
    setAiDesignerInit({ mode: 'data_driven', datasetId: ds.id });
    navigateWorkspace('ai-designer');
  };

  const filteredNav = NAV_ITEMS.filter(
    (item) =>
      !searchQuery.trim() ||
      item.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.group.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const isCalcWorkspace = [
    'mass-balance',
    'energy-balance',
    'equipment-design',
    'thermodynamics',
    'heat-transfer',
    'fluid-mechanics',
    'separation-processes',
    'mass-transfer',
    'reaction-engineering',
  ].includes(activeWorkspace);

  if (!inWorkspace) {
    return <LandingPage onEnterWorkspace={handleEnterFromLanding} />;
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50/70 dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100">
      {/* Top Header (72px desktop / 60px mobile) */}
      <header className="h-[60px] lg:h-[72px] shrink-0 sticky top-0 z-40 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 lg:px-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="lg:hidden p-2 rounded-lg border border-slate-200 dark:border-slate-700"
            aria-label="Toggle Navigation"
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>

          <button
            onClick={() => setSidebarCollapsed((c) => !c)}
            className="hidden lg:inline-flex p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Toggle Sidebar"
            title={sidebarCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
          >
            {sidebarCollapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>

          <button
            onClick={() => navigateWorkspace('dashboard')}
            className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0"
          >
            <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center font-display font-bold text-sm">
              CX
            </div>
            <span className="font-display font-bold text-base sm:text-lg tracking-tight text-slate-900 dark:text-slate-100">
              CHEMDESIGN X
            </span>
          </button>

          <div className="hidden md:flex items-center gap-2 pl-3 border-l border-slate-200 dark:border-slate-800 min-w-0">
            <select
              aria-label="Select Project"
              value={activeProject.id}
              onChange={(e) => setActiveProjectId(e.target.value)}
              className="max-w-[220px] truncate px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-medium"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <div className="hidden sm:block relative">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter modules..."
              className="pl-8 pr-3 py-1.5 w-44 lg:w-56 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <button
            onClick={() => setAssistantOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5 text-blue-600 dark:text-cyan-400" />
            <span className="hidden sm:inline">AI Assistant</span>
          </button>

          <button
            onClick={() => setIsDark((d) => !d)}
            aria-label="Toggle Color Theme"
            className="p-2 min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-700" />}
          </button>

          <button
            onClick={() => setNewProjectModal(true)}
            className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 whitespace-nowrap"
          >
            <FolderPlus className="w-3.5 h-3.5" />
            New Project
          </button>
        </div>
      </header>

      {/* Main Workspace Frame */}
      <div className="flex-1 flex min-h-0 relative">
        {/* Left Navigation Sidebar (Collapsible on desktop, drawer on mobile) */}
        <aside
          className={`${
            mobileMenuOpen ? 'fixed inset-y-[60px] left-0 z-40 block' : 'hidden'
          } ${sidebarCollapsed ? 'lg:hidden' : 'lg:flex'} flex-col justify-between w-60 shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-y-auto py-4 px-3`}
        >
          <nav className="space-y-4">
            {Array.from(new Set(filteredNav.map((n) => n.group))).map((grp) => (
              <div key={grp}>
                <div className="px-2.5 mb-1.5 text-[11px] font-semibold text-slate-400 dark:text-slate-500">
                  {grp}
                </div>
                <div className="space-y-0.5">
                  {filteredNav
                    .filter((n) => n.group === grp)
                    .map((item) => {
                      const active = activeWorkspace === item.id;
                      return (
                        <button
                          key={item.id}
                          onClick={() => {
                            navigateWorkspace(item.id);
                            setMobileMenuOpen(false);
                          }}
                          className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                            active
                              ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-cyan-300'
                              : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                        >
                          {item.icon}
                          <span className="truncate">{item.label}</span>
                        </button>
                      );
                    })}
                </div>
              </div>
            ))}
          </nav>

          <div className="pt-4 mt-4 border-t border-slate-200 dark:border-slate-800">
            <button
              onClick={navigateToLanding}
              className="w-full text-left px-2.5 py-2 rounded-lg text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              ← Back to Product Overview
            </button>
          </div>
        </aside>

        {/* Central Dynamic Workspace */}
        <main className="flex-1 min-w-0 overflow-y-auto p-4 sm:p-6">
          {activeWorkspace === 'dashboard' && (
            <DashboardWorkspace
              projects={projects}
              activeProject={activeProject}
              onSelectProject={setActiveProjectId}
              onCreateProject={() => setNewProjectModal(true)}
              onNavigate={navigateWorkspace}
            />
          )}

          {activeWorkspace === 'ai-designer' && (
            <AiDesignerWorkspace
              key={`${aiDesignerInit.mode}-${aiDesignerInit.datasetId || 'none'}`}
              activeModel={activeProject.processModel}
              datasets={activeProject.datasets}
              aiModel={settings.aiModel}
              tagConvention={settings.tagConvention}
              initialMode={aiDesignerInit.mode}
              initialDatasetId={aiDesignerInit.datasetId}
              onModelGenerated={(model) => handleUpdateModel(model)}
              onOpenPidStudio={() => navigateWorkspace('pid-studio')}
            />
          )}

          {activeWorkspace === 'pid-studio' && (
            <PidEditor
              model={activeProject.processModel}
              onChangeModel={handleUpdateModel}
              isDark={isDark}
              aiModel={settings.aiModel}
              onOpenAiDesigner={() => navigateWorkspace('ai-designer')}
            />
          )}

          {activeWorkspace === 'process-library' && (
            <ProcessLibraryWorkspace
              customComponents={customComponents}
              onAddCustomComponent={handleAddCustomComponent}
              onLoadTemplate={(tplModel) => {
                handleUpdateModel(tplModel);
                navigateWorkspace('pid-studio');
              }}
            />
          )}

          {isCalcWorkspace && (
            <CalculationWorkspaces
              activeWorkspace={activeWorkspace}
              isDark={isDark}
              onSaveCalculation={handleSaveCalculation}
              onSendToMatlab={(op, params) => {
                setMatlabContext({ op, params });
                navigateWorkspace('matlab-generator');
              }}
            />
          )}

          {activeWorkspace === 'process-data' && (
            <ProcessDataWorkspace
              datasets={activeProject.datasets}
              isDark={isDark}
              onAddDataset={handleAddDataset}
              onGeneratePidFromData={handleGeneratePidFromData}
            />
          )}

          {activeWorkspace === 'matlab-generator' && (
            <MatlabGeneratorWorkspace
              initialOp={matlabContext.op}
              initialParams={matlabContext.params}
            />
          )}

          {activeWorkspace === 'graphs' && (
            <GraphsWorkspace project={activeProject} isDark={isDark} />
          )}

          {activeWorkspace === 'reports' && <ReportsWorkspace project={activeProject} />}

          {activeWorkspace === 'settings' && (
            <SettingsWorkspace settings={settings} onChange={setSettings} />
          )}
        </main>
      </div>

      {/* Create New Project Modal */}
      {newProjectModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateProject}
            className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">Create New Engineering Project</h2>
              <button type="button" onClick={() => setNewProjectModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-500 mb-1">Project Name</label>
                <input
                  required
                  value={newProjectName}
                  onChange={(e) => setNewProjectName(e.target.value)}
                  placeholder="e.g. Waste Cooking Oil Biodiesel Plant"
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
                />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Process Scope / Notes</label>
                <textarea
                  rows={3}
                  value={newProjectDesc}
                  onChange={(e) => setNewProjectDesc(e.target.value)}
                  placeholder="Continuous transesterification and methanol recovery..."
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setNewProjectModal(false)} className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700">
                Create Project
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Contextual AI Engineering Assistant */}
      <AiAssistantDrawer
        open={assistantOpen}
        onClose={() => setAssistantOpen(false)}
        activeWorkspace={activeWorkspace}
        activeProject={activeProject}
        aiModel={settings.aiModel}
      />
    </div>
  );
}
