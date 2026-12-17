import React, { useState } from 'react';
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  BookOpen,
  Box,
  Calculator,
  CheckCircle2,
  Code2,
  Cpu,
  FileSpreadsheet,
  FileText,
  Flame,
  GitBranch,
  Layers,
  Menu,
  ShieldCheck,
  Sparkles,
  Thermometer,
  Waves,
  Wind,
  X,
} from 'lucide-react';
import { PROCESS_TEMPLATES } from '../../data/engineeringLibrary';
import { ProcessModel, WorkspaceId } from '../../types/engineering';
import { PidPreviewGraphic } from './PidPreviewGraphic';

interface LandingPageProps {
  onEnterWorkspace: (
    target?: WorkspaceId,
    options?: { openNewProject?: boolean; templateModel?: ProcessModel }
  ) => void;
}

// Full-width responsive container spanning large displays with balanced edge gutters
const CONTAINER = 'w-full max-w-[1840px] mx-auto px-4 md:px-8 xl:px-10';

const FEATURE_STRIP: Array<{
  title: string;
  desc: string;
  icon: React.ReactNode;
  target: WorkspaceId;
}> = [
  {
    title: 'AI Process Design',
    desc: 'Generate flowsheets from natural-language prompts.',
    icon: <Sparkles className="w-5 h-5 text-blue-600 shrink-0" />,
    target: 'ai-designer',
  },
  {
    title: 'Editable P&IDs',
    desc: 'Edit layouts on a vector CAD canvas with ISA-5.1 tags.',
    icon: <GitBranch className="w-5 h-5 text-blue-600 shrink-0" />,
    target: 'pid-studio',
  },
  {
    title: 'Unit Calculations',
    desc: 'Solve mass, energy, hydraulic, and heat transfer duties.',
    icon: <Calculator className="w-5 h-5 text-blue-600 shrink-0" />,
    target: 'mass-balance',
  },
  {
    title: 'Data Diagnostics',
    desc: 'Import CSV, XLSX, and JSON plant tables for closure audits.',
    icon: <FileSpreadsheet className="w-5 h-5 text-blue-600 shrink-0" />,
    target: 'process-data',
  },
  {
    title: 'MATLAB Export',
    desc: 'Produce commented .m scripts matched to your operating inputs.',
    icon: <Code2 className="w-5 h-5 text-blue-600 shrink-0" />,
    target: 'matlab-generator',
  },
];

const PLATFORM_CAPABILITIES: Array<{
  id: WorkspaceId;
  title: string;
  desc: string;
  icon: React.ReactNode;
}> = [
  {
    id: 'ai-designer',
    title: 'AI Process Designer',
    desc: 'Translate plain-English process descriptions into structured unit operations, stream topologies, and control instrumentation.',
    icon: <Sparkles className="w-5 h-5 text-blue-600" />,
  },
  {
    id: 'pid-studio',
    title: 'P&ID Studio',
    desc: 'Inspect, drag, connect, and refine engineering diagrams on a vector CAD canvas with 19 equipment symbols and valve types.',
    icon: <GitBranch className="w-5 h-5 text-blue-600" />,
  },
  {
    id: 'dashboard',
    title: 'Engineering Calculations',
    desc: 'Access deterministic calculation workspaces covering stoichiometry, reaction kinetics, fluid hydraulics, and unit sizing.',
    icon: <Calculator className="w-5 h-5 text-blue-600" />,
  },
  {
    id: 'mass-balance',
    title: 'Mass & Energy Balance',
    desc: 'Solve steady-state component balances, recycle and purge loops, sensible enthalpy duties, and reaction heat loads.',
    icon: <Flame className="w-5 h-5 text-blue-600" />,
  },
  {
    id: 'equipment-design',
    title: 'Equipment Design',
    desc: 'Perform preliminary sizing for pressure vessels, reactors, separation columns, and shell-and-tube heat exchangers.',
    icon: <Box className="w-5 h-5 text-blue-600" />,
  },
  {
    id: 'thermodynamics',
    title: 'Thermodynamic Analysis',
    desc: 'Evaluate Peng-Robinson compressibility, vapor pressure correlations, and binary Raoult vapor-liquid equilibrium curves.',
    icon: <Activity className="w-5 h-5 text-blue-600" />,
  },
  {
    id: 'process-data',
    title: 'Process Data Analysis',
    desc: 'Upload plant operating tables in CSV, XLSX, or JSON formats, map engineering columns, and diagnose mass closure errors.',
    icon: <FileSpreadsheet className="w-5 h-5 text-blue-600" />,
  },
  {
    id: 'matlab-generator',
    title: 'MATLAB Code Generator',
    desc: 'Produce clean, commented, execution-ready .m scripts synchronized with your current operating parameters and plots.',
    icon: <Code2 className="w-5 h-5 text-blue-600" />,
  },
  {
    id: 'reports',
    title: 'Engineering Reports',
    desc: 'Compile project summaries, P&ID drawings, stream schedules, and calculation logs into PDF, Excel, SVG, and PNG exports.',
    icon: <FileText className="w-5 h-5 text-blue-600" />,
  },
];

const AI_PIPELINE = [
  {
    step: '01',
    short: 'User Prompt',
    title: 'User Prompt',
    detail: 'Describe feedstocks, unit operations, operating conditions, and product targets in plain language.',
    artifact: 'Input: "Continuous benzene–toluene distillation at 100 kmol/h with feed preheater, overhead total condenser, reflux drum, and kettle reboiler."',
    checks: ['Captures feed composition and phase state', 'Records user constraints and control targets'],
  },
  {
    step: '02',
    short: 'AI Understanding',
    title: 'AI Understanding',
    detail: 'Extracts chemical species, thermodynamic regimes, separation objectives, and operating boundaries.',
    artifact: 'Scope: Binary hydrocarbon fractionation · Vapor–liquid equilibrium · Atmospheric column train.',
    checks: ['Identifies thermal and hydraulic boundaries', 'Flags unspecified operating assumptions'],
  },
  {
    step: '03',
    short: 'Process Reasoning',
    title: 'Process Reasoning',
    detail: 'Decomposes the flowsheet from first principles without relying on static catalog lookups.',
    artifact: 'Sequence: Feed Preheating → Multi-Stage Separation → Overhead Condensation → Bottoms Reboiling.',
    checks: ['Builds forward, reflux, and boil-up paths', 'Separates process streams from utility loops'],
  },
  {
    step: '04',
    short: 'Equipment Selection',
    title: 'Equipment Selection',
    detail: 'Assigns columns, exchangers, drums, pumps, ISA-5.1 transmitters, and control valves.',
    artifact: 'Tags: P-101, HX-101, C-101, CND-101, V-101, B-101 · Loops: FIC-101, LIC-102, LIC-103.',
    checks: ['Follows ISA-5.1 loop naming conventions', 'Connects controllers to measuring points and valves'],
  },
  {
    step: '05',
    short: 'P&ID Generation',
    title: 'P&ID Generation',
    detail: 'Emits a structured JSON flowsheet with equipment coordinates, streams, and valve placements.',
    artifact: 'Model: 6 Equipment Units · 10 Typed Streams · 3 Complete Feedback Control Loops.',
    checks: ['Computes non-overlapping CAD coordinates', 'Assigns stream phases (liquid, vapor, utility)'],
  },
  {
    step: '06',
    short: 'Validation',
    title: 'Validation',
    detail: 'Runs deterministic topology checks for duplicate tags and broken lines before rendering.',
    artifact: 'Checks: 0 duplicate tags · 0 dangling streams · Ready for interactive P&ID Studio editing.',
    checks: ['Verifies every stream endpoint exists', 'Labels AI-generated specs for engineer review'],
  },
];

const WORKSPACE_MODULES: Array<{
  id: WorkspaceId;
  name: string;
  desc: string;
  icon: React.ReactNode;
}> = [
  {
    id: 'mass-balance',
    name: 'Mass Balance',
    desc: 'Component balances, conversion, selectivity, recycle, and purge streams.',
    icon: <Box className="w-4 h-4 text-blue-600" />,
  },
  {
    id: 'energy-balance',
    name: 'Energy Balance',
    desc: 'Sensible heat, phase change enthalpy, and reactor heat duties.',
    icon: <Flame className="w-4 h-4 text-blue-600" />,
  },
  {
    id: 'heat-transfer',
    name: 'Heat Transfer',
    desc: 'Shell-and-tube LMTD, correction factors, and effectiveness-NTU rating.',
    icon: <Thermometer className="w-4 h-4 text-blue-600" />,
  },
  {
    id: 'fluid-mechanics',
    name: 'Fluid Mechanics',
    desc: 'Reynolds number, Haaland friction factor, pressure drop, and pump power.',
    icon: <Waves className="w-4 h-4 text-blue-600" />,
  },
  {
    id: 'mass-transfer',
    name: 'Mass Transfer',
    desc: 'Interphase mass transfer coefficients and counter-current stage sizing.',
    icon: <Wind className="w-4 h-4 text-blue-600" />,
  },
  {
    id: 'separation-processes',
    name: 'Separation Processes',
    desc: 'McCabe-Thiele distillation stages and minimum reflux calculations.',
    icon: <Layers className="w-4 h-4 text-blue-600" />,
  },
  {
    id: 'reaction-engineering',
    name: 'Reaction Engineering',
    desc: 'Arrhenius rate kinetics and CSTR, PFR, and batch reactor volume sizing.',
    icon: <Cpu className="w-4 h-4 text-blue-600" />,
  },
  {
    id: 'thermodynamics',
    name: 'Thermodynamic Analysis',
    desc: 'Peng-Robinson real gas EOS and binary T-x-y / x-y phase diagrams.',
    icon: <Activity className="w-4 h-4 text-blue-600" />,
  },
  {
    id: 'equipment-design',
    name: 'Equipment Design',
    desc: 'Cylindrical shell thickness, L/D ratios, and preliminary vessel sizing.',
    icon: <Calculator className="w-4 h-4 text-blue-600" />,
  },
  {
    id: 'graphs',
    name: 'Graph & Visualization',
    desc: 'Interactive engineering curves, Sankey mass flows, and ternary plots.',
    icon: <BarChart3 className="w-4 h-4 text-blue-600" />,
  },
];

const HOW_IT_WORKS = [
  {
    num: '01',
    title: 'Describe Your Process',
    text: 'Enter a chemical process prompt in plain language or import operating plant tables from CSV, Excel, or JSON files.',
    icon: <BookOpen className="w-5 h-5 text-blue-600" />,
  },
  {
    num: '02',
    title: 'Generate Your Engineering Diagram',
    text: 'Let AI synthesize unit operations, ISA-5.1 instrumentation, and stream lines, then refine the layout in P&ID Studio.',
    icon: <GitBranch className="w-5 h-5 text-blue-600" />,
  },
  {
    num: '03',
    title: 'Perform Calculations',
    text: 'Run deterministic mass balances, energy balances, heat transfer, fluid hydraulics, thermodynamics, and reactor sizing.',
    icon: <Calculator className="w-5 h-5 text-blue-600" />,
  },
  {
    num: '04',
    title: 'Analyze and Export Results',
    text: 'Inspect interactive scientific plots, generate execution-ready MATLAB .m scripts, and export PDF or Excel documentation.',
    icon: <FileText className="w-5 h-5 text-blue-600" />,
  },
];

const DOMAIN_SHOWCASE = [
  {
    id: 'benzene-toluene',
    title: 'Benzene–Toluene Separation',
    category: 'Fractional Distillation',
    summary:
      'Continuous distillation column with feed preheater, overhead total condenser, reflux drum, and kettle reboiler.',
    templateModel: PROCESS_TEMPLATES[0].model,
  },
  {
    id: 'absorption',
    title: 'Gas Absorption & Scrubbing',
    category: 'Mass Transfer Operations',
    summary:
      'Counter-current packed absorption tower with lean solvent circulation pump and sump level control.',
    templateModel: PROCESS_TEMPLATES[1].model,
  },
  {
    id: 'wastewater',
    title: 'Wastewater & Water Treatment',
    category: 'Clarification & Filtration',
    summary:
      'Equalization tank, coagulant rapid mixer, gravity clarifier, dual-media filtration, and treated effluent storage.',
    templateModel: PROCESS_TEMPLATES[2].model,
  },
  {
    id: 'heat-recovery',
    title: 'Feed–Effluent Heat Integration',
    category: 'Thermal Integration',
    summary:
      'Process-to-process heat recovery exchanger paired with utility steam trim heating and temperature control.',
    templateModel: PROCESS_TEMPLATES[3].model,
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({ onEnterWorkspace }) => {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [activeStageIdx, setActiveStageIdx] = useState(0);
  const [selectedShowcaseId, setSelectedShowcaseId] = useState(DOMAIN_SHOWCASE[0].id);
  const [signInModalOpen, setSignInModalOpen] = useState(false);
  const [engineerEmail, setEngineerEmail] = useState('');

  const activeStage = AI_PIPELINE[activeStageIdx] || AI_PIPELINE[0];
  const selectedShowcase =
    DOMAIN_SHOWCASE.find((c) => c.id === selectedShowcaseId) || DOMAIN_SHOWCASE[0];

  const scrollToSection = (id: string) => {
    setMobileNavOpen(false);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleSignInSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSignInModalOpen(false);
    onEnterWorkspace('dashboard');
  };

  return (
    <div className="min-h-screen bg-white text-slate-900 font-sans overflow-x-hidden">
      {/* 1. Sticky 72px Header aligned to 1280px container */}
      <header className="sticky top-0 z-40 w-full h-[72px] bg-white/95 backdrop-blur-xs border-b border-slate-200">
        <div className={`${CONTAINER} h-full flex items-center justify-between gap-8`}>
          {/* Brand Logo */}
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="flex items-center gap-3 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-600 rounded-md"
          >
            <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center font-display font-bold text-[15px]">
              CX
            </div>
            <span className="font-display font-bold text-[18px] tracking-tight text-slate-900">
              CHEMDESIGN X
            </span>
          </a>

          {/* Navigation Links (15px) */}
          <nav className="hidden lg:flex items-center justify-center gap-8 text-[15px] leading-[22px] font-medium text-slate-700">
            <button
              type="button"
              onClick={() => scrollToSection('overview')}
              className="hover:text-slate-950 transition-colors whitespace-nowrap shrink-0"
            >
              Overview
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('capabilities')}
              className="hover:text-slate-950 transition-colors whitespace-nowrap shrink-0"
            >
              Capabilities
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('modules')}
              className="hover:text-slate-950 transition-colors whitespace-nowrap shrink-0"
            >
              Engineering Modules
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('ai-technology')}
              className="hover:text-slate-950 transition-colors whitespace-nowrap shrink-0"
            >
              AI Technology
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('about')}
              className="hover:text-slate-950 transition-colors whitespace-nowrap shrink-0"
            >
              About
            </button>
          </nav>

          {/* Header Actions (15px) */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setSignInModalOpen(true)}
              className="hidden sm:inline-flex items-center justify-center text-[15px] leading-[20px] font-medium text-slate-700 hover:text-slate-950 transition-colors whitespace-nowrap shrink-0 px-3 py-2 min-h-[44px]"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => onEnterWorkspace('dashboard')}
              className="hidden sm:inline-flex items-center justify-center px-5 py-2.5 min-h-[44px] rounded-lg bg-blue-600 text-white text-[15px] leading-[20px] font-medium hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
            >
              Get Started
            </button>
            <button
              type="button"
              onClick={() => setMobileNavOpen((v) => !v)}
              className="lg:hidden p-2 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg border border-slate-200 text-slate-700"
              aria-label="Toggle Menu"
            >
              {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileNavOpen && (
          <div className="lg:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-2 shadow-lg">
            <button
              type="button"
              onClick={() => scrollToSection('overview')}
              className="block w-full text-left py-2.5 px-3 rounded-lg text-[15px] font-medium text-slate-700 hover:bg-slate-50"
            >
              Overview
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('capabilities')}
              className="block w-full text-left py-2.5 px-3 rounded-lg text-[15px] font-medium text-slate-700 hover:bg-slate-50"
            >
              Capabilities
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('modules')}
              className="block w-full text-left py-2.5 px-3 rounded-lg text-[15px] font-medium text-slate-700 hover:bg-slate-50"
            >
              Engineering Modules
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('ai-technology')}
              className="block w-full text-left py-2.5 px-3 rounded-lg text-[15px] font-medium text-slate-700 hover:bg-slate-50"
            >
              AI Technology
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('about')}
              className="block w-full text-left py-2.5 px-3 rounded-lg text-[15px] font-medium text-slate-700 hover:bg-slate-50"
            >
              About
            </button>
            <div className="pt-3 border-t border-slate-200 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  setMobileNavOpen(false);
                  setSignInModalOpen(true);
                }}
                className="w-full py-2.5 min-h-[44px] rounded-lg border border-slate-300 text-[15px] font-medium text-slate-800"
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => onEnterWorkspace('dashboard')}
                className="w-full py-2.5 min-h-[44px] rounded-lg bg-blue-600 text-white text-[15px] font-medium"
              >
                Get Started
              </button>
            </div>
          </div>
        )}
      </header>

      {/* 2. Hero Section: 5 cols text / 7 cols preview, upward headline alignment */}
      <section id="overview" className="border-b border-slate-200 bg-white">
        <div
          className={`${CONTAINER} py-8 lg:pt-8 lg:pb-12 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start`}
        >
          {/* Left Text Column (5 cols, aligned upward with preview card top) */}
          <div className="lg:col-span-5 lg:pt-2 space-y-5">
            <p className="text-[14px] leading-[20px] font-semibold text-blue-700">
              AI Process Intelligence Studio
            </p>
            <h1 className="font-display font-bold text-slate-900 tracking-[-0.03em] text-[36px] leading-[44px] lg:text-[56px] lg:leading-[64px]">
              <span className="lg:block">Process Design.</span>{' '}
              <span className="lg:block">Beyond Limits.</span>
            </h1>
            <p className="text-[18px] leading-[28px] text-slate-600 max-w-[540px]">
              An AI-powered chemical engineering platform that turns natural-language process descriptions into editable P&amp;IDs, runs unit calculations, analyzes plant data, and exports MATLAB code.
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                type="button"
                onClick={() => onEnterWorkspace('dashboard')}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[48px] rounded-lg bg-blue-600 text-white text-[16px] leading-[24px] font-medium hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
              >
                Start Designing
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('capabilities')}
                className="inline-flex items-center justify-center px-6 py-3 min-h-[48px] rounded-lg border border-slate-300 text-slate-800 text-[16px] leading-[24px] font-medium hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
              >
                Explore Capabilities
              </button>
            </div>
            <div className="pt-6 mt-2 border-t border-slate-200 grid grid-cols-3 gap-6 max-w-[540px]">
              <div>
                <div className="font-mono text-[15px] leading-[22px] font-semibold text-slate-900 tabular-nums">
                  19 ISA-5.1
                </div>
                <div className="text-[13px] leading-[18px] text-slate-600 mt-0.5">
                  Equipment symbols
                </div>
              </div>
              <div>
                <div className="font-mono text-[15px] leading-[22px] font-semibold text-slate-900 tabular-nums">
                  10 Modules
                </div>
                <div className="text-[13px] leading-[18px] text-slate-600 mt-0.5">
                  Unit calculators
                </div>
              </div>
              <div>
                <div className="font-mono text-[15px] leading-[22px] font-semibold text-slate-900 tabular-nums">
                  .m &amp; PDF
                </div>
                <div className="text-[13px] leading-[18px] text-slate-600 mt-0.5">
                  MATLAB &amp; reports
                </div>
              </div>
            </div>
          </div>

          {/* Right P&ID Preview Column (7 cols) */}
          <div className="lg:col-span-7 w-full min-w-0">
            <PidPreviewGraphic
              model={PROCESS_TEMPLATES[0].model}
              heroSize
              title="Binary Benzene–Toluene Distillation — Live P&ID Preview"
              onInspectInStudio={() =>
                onEnterWorkspace('pid-studio', { templateModel: PROCESS_TEMPLATES[0].model })
              }
            />
          </div>
        </div>
      </section>

      {/* 3. Feature Strip: Five equal cards, 24px padding, 18px title, 15px text; 5 cols desktop / 3 cols tablet / 1 col mobile */}
      <section className="py-8 lg:py-10 border-b border-slate-200 bg-slate-50">
        <div className={CONTAINER}>
          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
            {FEATURE_STRIP.map((item) => (
              <button
                key={item.title}
                type="button"
                onClick={() => onEnterWorkspace(item.target)}
                className="group text-left rounded-xl border border-slate-200 bg-white p-6 flex flex-col justify-between transition-colors hover:border-blue-400 focus-visible:outline-2 focus-visible:outline-blue-600"
              >
                <div>
                  <div className="w-10 h-10 rounded-lg bg-blue-50 flex items-center justify-center mb-4">
                    {item.icon}
                  </div>
                  <h2 className="font-display text-[18px] leading-[24px] font-semibold text-slate-900 group-hover:text-blue-700 transition-colors">
                    {item.title}
                  </h2>
                  <p className="text-[15px] leading-[22px] text-slate-600 mt-2">
                    {item.desc}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Platform Capabilities Section: 3-Column Desktop Grid (9 Cards) */}
      <section id="capabilities" className="py-16 lg:py-20 bg-white border-b border-slate-200">
        <div className={`${CONTAINER} space-y-12`}>
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-3xl space-y-3">
              <h2 className="font-display text-[28px] leading-[36px] lg:text-[36px] lg:leading-[44px] font-bold tracking-tight text-slate-900">
                Everything You Need for Chemical Process Engineering.
              </h2>
              <p className="text-[18px] leading-[28px] text-slate-600">
                Explore an integrated engineering environment built to connect process design, unit calculations, scientific analysis, and computational exports.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onEnterWorkspace('dashboard')}
              className="inline-flex items-center gap-2 text-[15px] leading-[22px] font-semibold text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0"
            >
              Launch Workspace
              <ArrowUpRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {PLATFORM_CAPABILITIES.map((cap) => (
              <button
                key={cap.title}
                type="button"
                onClick={() => onEnterWorkspace(cap.id)}
                className="group text-left rounded-xl border border-slate-200 bg-white p-6 flex flex-col justify-between transition-all hover:border-blue-400 hover:shadow-sm focus-visible:outline-2 focus-visible:outline-blue-600"
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-10 h-10 rounded-lg bg-blue-50 flex items-center justify-center">
                      {cap.icon}
                    </div>
                    <ArrowUpRight className="w-4 h-4 text-slate-500 group-hover:text-blue-700 transition-colors" />
                  </div>
                  <h3 className="font-display text-[18px] leading-[26px] font-semibold text-slate-900 group-hover:text-blue-700 transition-colors">
                    {cap.title}
                  </h3>
                  <p className="text-[15px] leading-[24px] text-slate-600 mt-2">{cap.desc}</p>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 5. AI Technology Section: Horizontal 6-Stage Pipeline + Live Flowsheet Preview */}
      <section id="ai-technology" className="py-16 lg:py-20 bg-slate-50 border-b border-slate-200">
        <div className={`${CONTAINER} space-y-10`}>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
            <div className="lg:col-span-8 space-y-3">
              <h2 className="font-display text-[28px] leading-[36px] lg:text-[36px] lg:leading-[44px] font-bold tracking-tight text-slate-900">
                From Process Description to Intelligent Engineering.
              </h2>
              <p className="text-[18px] leading-[28px] text-slate-600">
                Instead of pulling static templates from a fixed catalog, CHEMDESIGN X reasons from chemical engineering fundamentals to synthesize equipment tags, typed process streams, and ISA-5.1 control loops.
              </p>
            </div>
            <div className="lg:col-span-4 flex lg:justify-end">
              <button
                type="button"
                onClick={() => onEnterWorkspace('ai-designer')}
                className="inline-flex items-center gap-2 px-6 py-3 min-h-[48px] rounded-lg bg-slate-900 text-white text-[15px] leading-[22px] font-medium hover:bg-slate-800 transition-colors whitespace-nowrap"
              >
                Try AI Process Designer
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Horizontal 6-Stage Workflow on Desktop / Vertical on Mobile */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
            {AI_PIPELINE.map((st, idx) => {
              const active = activeStageIdx === idx;
              return (
                <button
                  key={st.step}
                  type="button"
                  onClick={() => setActiveStageIdx(idx)}
                  className={`text-left rounded-xl border p-4 transition-all focus-visible:outline-2 focus-visible:outline-blue-600 ${
                    active
                      ? 'border-blue-600 bg-white shadow-sm'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span
                      className={`font-mono tabular-nums text-[13px] font-semibold ${
                        active ? 'text-blue-700' : 'text-slate-600'
                      }`}
                    >
                      {st.step}
                    </span>
                    {idx < AI_PIPELINE.length - 1 && (
                      <span className="text-[14px] font-mono text-slate-500" aria-hidden="true">
                        <span className="hidden lg:inline">→</span>
                        <span className="lg:hidden">↓</span>
                      </span>
                    )}
                  </div>
                  <div className="font-display text-[15px] leading-[20px] font-semibold text-slate-900">
                    {st.short}
                  </div>
                  <p className="text-[13px] leading-[19px] text-slate-600 mt-1.5">{st.detail}</p>
                </button>
              );
            })}
          </div>

          {/* Stage Specification + Real Live Flowsheet Canvas */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-6 flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                  <span className="font-mono text-[13px] font-semibold text-blue-700">
                    Stage {activeStage.step} · {activeStage.title}
                  </span>
                  <span className="text-[12px] font-mono text-slate-600">Reasoning Pipeline</span>
                </div>
                <p className="text-[15px] leading-[24px] text-slate-700">{activeStage.detail}</p>
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 font-mono text-[13px] leading-[20px] text-slate-700">
                  {activeStage.artifact}
                </div>
                <div className="space-y-2.5 pt-1">
                  {activeStage.checks.map((chk) => (
                    <div key={chk} className="flex items-start gap-2.5 text-[14px] leading-[20px] text-slate-700">
                      <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                      <span>{chk}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[13px] text-slate-600">
                <span>Preliminary outputs require engineer review.</span>
                <button
                  type="button"
                  onClick={() => onEnterWorkspace('ai-designer')}
                  className="font-semibold text-blue-700 hover:text-blue-800 whitespace-nowrap"
                >
                  Generate Custom P&amp;ID →
                </button>
              </div>
            </div>

            <div className="lg:col-span-7 min-w-0">
              <PidPreviewGraphic
                model={PROCESS_TEMPLATES[3].model}
                title="Technical Output Preview — Feed–Effluent Heat Recovery Train"
                onInspectInStudio={() =>
                  onEnterWorkspace('pid-studio', { templateModel: PROCESS_TEMPLATES[3].model })
                }
              />
            </div>
          </div>
        </div>
      </section>

      {/* 6. Engineering Modules Section: 10 Core Modules */}
      <section id="modules" className="py-16 lg:py-20 bg-white border-b border-slate-200">
        <div className={`${CONTAINER} space-y-12`}>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="max-w-2xl space-y-2">
              <h2 className="font-display text-[28px] leading-[36px] lg:text-[36px] lg:leading-[44px] font-bold tracking-tight text-slate-900">
                Explore the Engineering Workspace.
              </h2>
              <p className="text-[18px] leading-[28px] text-slate-600">
                Select any chemical engineering discipline to open its dedicated calculation workspace, live plots, and MATLAB script export.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onEnterWorkspace('dashboard')}
              className="inline-flex items-center gap-2 text-[15px] leading-[22px] font-semibold text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0"
            >
              Open Full Workspace
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
            {WORKSPACE_MODULES.map((mod) => (
              <button
                key={mod.id}
                type="button"
                onClick={() => onEnterWorkspace(mod.id)}
                className="group text-left rounded-xl border border-slate-200 bg-white p-6 flex flex-col justify-between transition-all hover:border-blue-500 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-blue-600"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <div className="w-9 h-9 rounded-lg bg-blue-50 flex items-center justify-center">
                      {mod.icon}
                    </div>
                    <ArrowRight className="w-4 h-4 text-slate-500 group-hover:text-blue-700 transition-colors" />
                  </div>
                  <h3 className="font-display text-[17px] leading-[24px] font-semibold text-slate-900 mt-4">
                    {mod.name}
                  </h3>
                  <p className="text-[14px] leading-[21px] text-slate-600 mt-2">{mod.desc}</p>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 7. How It Works Section: 4-Step Engineering Timeline */}
      <section className="py-16 lg:py-20 bg-slate-50 border-b border-slate-200">
        <div className={`${CONTAINER} space-y-12`}>
          <div className="max-w-2xl space-y-2">
            <h2 className="font-display text-[28px] leading-[36px] lg:text-[36px] lg:leading-[44px] font-bold tracking-tight text-slate-900">
              How It Works.
            </h2>
            <p className="text-[18px] leading-[28px] text-slate-600">
              A four-step engineering workflow connecting conceptual synthesis with quantitative verification and technical deliverables.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            {HOW_IT_WORKS.map((step, idx) => (
              <div key={step.num} className="relative flex flex-col">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-lg border border-blue-200 bg-white text-blue-700 font-mono tabular-nums text-[14px] font-semibold flex items-center justify-center shrink-0">
                    {step.num}
                  </div>
                  <div className="w-10 h-10 rounded-lg bg-blue-50 flex items-center justify-center shrink-0">
                    {step.icon}
                  </div>
                  {idx < HOW_IT_WORKS.length - 1 && (
                    <div className="hidden lg:block flex-1 h-px bg-slate-300" aria-hidden="true" />
                  )}
                </div>
                <h3 className="font-display text-[18px] leading-[24px] font-semibold text-slate-900">
                  {step.num} — {step.title}
                </h3>
                <p className="text-[15px] leading-[24px] text-slate-600 mt-2">{step.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 8. Process Domains Showcase */}
      <section className="py-16 lg:py-20 bg-white border-b border-slate-200">
        <div className={`${CONTAINER} space-y-10`}>
          <div className="max-w-2xl space-y-2">
            <h2 className="font-display text-[28px] leading-[36px] lg:text-[36px] lg:leading-[44px] font-bold tracking-tight text-slate-900">
              Built Across Chemical Process Domains.
            </h2>
            <p className="text-[18px] leading-[28px] text-slate-600">
              Inspect reference process diagrams below or open any flowsheet directly in P&amp;ID Studio for stream and equipment editing.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 space-y-3">
              {DOMAIN_SHOWCASE.map((sc) => {
                const active = sc.id === selectedShowcase.id;
                return (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => setSelectedShowcaseId(sc.id)}
                    className={`w-full text-left rounded-xl border p-5 transition-colors ${
                      active
                        ? 'border-blue-600 bg-blue-50/40 shadow-xs'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="text-[13px] font-mono text-blue-700">{sc.category}</div>
                    <div className="font-display text-[17px] leading-[24px] font-semibold text-slate-900 mt-1">
                      {sc.title}
                    </div>
                    <div className="text-[14px] leading-[21px] text-slate-600 mt-1.5">{sc.summary}</div>
                  </button>
                );
              })}
            </div>

            <div className="lg:col-span-7 min-w-0">
              <PidPreviewGraphic
                model={selectedShowcase.templateModel}
                title={`Reference Flowsheet — ${selectedShowcase.title}`}
                onInspectInStudio={() =>
                  onEnterWorkspace('pid-studio', { templateModel: selectedShowcase.templateModel })
                }
              />
            </div>
          </div>
        </div>
      </section>

      {/* 9. Wide Final Call to Action */}
      <section className="py-16 lg:py-20 bg-slate-50 border-b border-slate-200">
        <div className={CONTAINER}>
          <div className="rounded-2xl border border-slate-200 bg-white px-6 py-12 sm:px-12 sm:py-16 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8">
            <div className="max-w-2xl space-y-3">
              <h2 className="font-display text-[28px] leading-[36px] lg:text-[36px] lg:leading-[44px] font-bold tracking-tight text-slate-900">
                Turn Your Engineering Ideas Into Reality.
              </h2>
              <p className="text-[18px] leading-[28px] text-slate-600">
                Start designing processes, performing calculations, and exploring intelligent engineering workflows with CHEMDESIGN X.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-4 shrink-0">
              <button
                type="button"
                onClick={() => onEnterWorkspace('dashboard', { openNewProject: true })}
                className="inline-flex items-center justify-center gap-2 px-7 py-3.5 min-h-[48px] rounded-lg bg-blue-600 text-white text-[16px] leading-[24px] font-medium hover:bg-blue-700 transition-colors whitespace-nowrap"
              >
                Start Designing
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onEnterWorkspace('ai-designer')}
                className="inline-flex items-center justify-center px-6 py-3.5 min-h-[48px] rounded-lg border border-slate-300 text-slate-800 text-[16px] leading-[24px] font-medium hover:bg-slate-50 transition-colors whitespace-nowrap"
              >
                Open AI Designer
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 10. Structured Wide Footer */}
      <footer id="about" className="bg-white py-12 lg:py-16">
        <div className={CONTAINER}>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 pb-10 border-b border-slate-200">
            <div className="space-y-3">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-md bg-blue-600 text-white flex items-center justify-center font-display font-bold text-[12px]">
                  CX
                </div>
                <span className="font-display font-bold text-[16px] text-slate-900">
                  CHEMDESIGN X
                </span>
              </div>
              <p className="text-[14px] leading-[21px] text-slate-600 max-w-xs">
                AI Process Intelligence Studio combining natural-language P&amp;ID synthesis, deterministic chemical engineering calculators, process data diagnostics, and MATLAB code generation.
              </p>
              <div className="flex items-start gap-2 text-[13px] leading-[19px] text-slate-600 pt-1">
                <ShieldCheck className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                <span>AI-generated diagrams and preliminary sizing require qualified engineering review.</span>
              </div>
            </div>

            <div className="space-y-3 text-[14px]">
              <div className="font-semibold text-slate-900">Platform</div>
              <div className="flex flex-col gap-2 text-slate-600">
                <button
                  type="button"
                  onClick={() => scrollToSection('overview')}
                  className="text-left hover:text-slate-950"
                >
                  Overview
                </button>
                <button
                  type="button"
                  onClick={() => scrollToSection('capabilities')}
                  className="text-left hover:text-slate-950"
                >
                  Platform Capabilities
                </button>
                <button
                  type="button"
                  onClick={() => scrollToSection('ai-technology')}
                  className="text-left hover:text-slate-950"
                >
                  AI Technology
                </button>
                <button
                  type="button"
                  onClick={() => onEnterWorkspace('process-library')}
                  className="text-left hover:text-slate-950"
                >
                  Process Library
                </button>
              </div>
            </div>

            <div className="space-y-3 text-[14px]">
              <div className="font-semibold text-slate-900">Engineering Modules</div>
              <div className="flex flex-col gap-2 text-slate-600">
                <button
                  type="button"
                  onClick={() => onEnterWorkspace('mass-balance')}
                  className="text-left hover:text-slate-950"
                >
                  Mass &amp; Energy Balance
                </button>
                <button
                  type="button"
                  onClick={() => onEnterWorkspace('heat-transfer')}
                  className="text-left hover:text-slate-950"
                >
                  Heat Transfer &amp; Hydraulics
                </button>
                <button
                  type="button"
                  onClick={() => onEnterWorkspace('thermodynamics')}
                  className="text-left hover:text-slate-950"
                >
                  Thermodynamics &amp; Separations
                </button>
                <button
                  type="button"
                  onClick={() => onEnterWorkspace('reaction-engineering')}
                  className="text-left hover:text-slate-950"
                >
                  Reaction Engineering
                </button>
              </div>
            </div>

            <div className="space-y-3 text-[14px]">
              <div className="font-semibold text-slate-900">Workspace &amp; Tools</div>
              <div className="flex flex-col gap-2 text-slate-600">
                <button
                  type="button"
                  onClick={() => onEnterWorkspace('dashboard')}
                  className="text-left hover:text-slate-950"
                >
                  Engineering Dashboard
                </button>
                <button
                  type="button"
                  onClick={() => onEnterWorkspace('pid-studio')}
                  className="text-left hover:text-slate-950"
                >
                  P&amp;ID CAD Studio
                </button>
                <button
                  type="button"
                  onClick={() => onEnterWorkspace('matlab-generator')}
                  className="text-left hover:text-slate-950"
                >
                  MATLAB Code Generator
                </button>
                <button
                  type="button"
                  onClick={() => onEnterWorkspace('reports')}
                  className="text-left hover:text-slate-950"
                >
                  Engineering Reports
                </button>
              </div>
            </div>
          </div>

          <div className="pt-6 flex flex-wrap items-center justify-between gap-4 text-[13px] text-slate-600">
            <span>© {new Date().getFullYear()} CHEMDESIGN X. All rights reserved.</span>
            <span>Chemical Process Design · Deterministic Simulation · Scientific Computing</span>
          </div>
        </div>
      </footer>

      {/* Engineer Workspace Entry / Sign In Modal */}
      {signInModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSignInSubmit}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-[18px] font-semibold text-slate-900">
                Enter Engineering Workspace
              </h3>
              <button
                type="button"
                onClick={() => setSignInModalOpen(false)}
                className="text-slate-500 hover:text-slate-700"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-[14px] leading-[20px] text-slate-600">
              Sign in with your engineering email to open your CHEMDESIGN X workspace, or continue directly without an account.
            </p>
            <div>
              <label className="block text-[13px] font-medium text-slate-700 mb-1.5">
                Engineer Email (optional)
              </label>
              <input
                type="email"
                value={engineerEmail}
                onChange={(e) => setEngineerEmail(e.target.value)}
                placeholder="engineer@processlab.org"
                className="w-full px-3 py-2.5 min-h-[44px] rounded-lg border border-slate-300 text-[15px] focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setSignInModalOpen(false);
                  onEnterWorkspace('dashboard');
                }}
                className="px-4 py-2 min-h-[44px] rounded-lg border border-slate-300 text-[14px] font-medium text-slate-700 hover:bg-slate-50"
              >
                Continue as Guest
              </button>
              <button
                type="submit"
                className="px-4 py-2 min-h-[44px] rounded-lg bg-blue-600 text-white text-[14px] font-medium hover:bg-blue-700"
              >
                Open Workspace
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
