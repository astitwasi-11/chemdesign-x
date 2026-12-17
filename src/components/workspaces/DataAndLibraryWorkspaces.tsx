import React, { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  AlertTriangle,
  BookOpen,
  Check,
  Code2,
  Copy,
  Download,
  FileSpreadsheet,
  FileText,
  Layers,
  Plus,
  Search,
  Sparkles,
  Upload,
} from 'lucide-react';
import {
  ENGINEERING_LIBRARY,
  MATERIAL_PROPERTIES_DB,
  PROCESS_TEMPLATES,
} from '../../data/engineeringLibrary';
import { generateMatlabScript, MatlabOperationType } from '../../engine/matlabGenerator';
import {
  AppSettings,
  CalculationRecord,
  EngineeringProject,
  LibraryComponent,
  ProcessDataset,
  ProcessModel,
} from '../../types/engineering';
import {
  exportCsvRows,
  exportProjectExcel,
  exportProjectReportPdf,
} from '../../utils/exportUtils';
import {
  ScientificBarChart,
  ScientificLineChart,
  SimpleSankeyFlow,
  TernaryDiagram,
} from '../charts/EngineeringCharts';

// 1. PROCESS LIBRARY WORKSPACE
export const ProcessLibraryWorkspace: React.FC<{
  customComponents: LibraryComponent[];
  onAddCustomComponent: (comp: LibraryComponent) => void;
  onLoadTemplate: (model: ProcessModel) => void;
}> = ({ customComponents, onAddCustomComponent, onLoadTemplate }) => {
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState<'components' | 'materials' | 'templates'>('components');
  const [catFilter, setCatFilter] = useState<string>('all');
  const [showAddForm, setShowAddForm] = useState(false);

  const [newName, setNewName] = useState('');
  const [newCat, setNewCat] = useState<LibraryComponent['category']>('equipment');
  const [newPrefix, setNewPrefix] = useState('U');
  const [newDesc, setNewDesc] = useState('');
  const [newEq, setNewEq] = useState('');

  const allComponents = useMemo(
    () => [...ENGINEERING_LIBRARY, ...customComponents],
    [customComponents]
  );

  const filteredComponents = allComponents.filter((c) => {
    const matchCat = catFilter === 'all' || c.category === catFilter;
    const matchSearch =
      !search.trim() ||
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.description.toLowerCase().includes(search.toLowerCase()) ||
      c.subType.toLowerCase().includes(search.toLowerCase());
    return matchCat && matchSearch;
  });

  const handleCreateCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    onAddCustomComponent({
      id: `custom-${Date.now().toString(36)}`,
      name: newName.trim(),
      category: newCat,
      subType: newName.trim().toLowerCase().replace(/\s+/g, '_'),
      defaultTagPrefix: newPrefix || 'U',
      description: newDesc.trim() || 'User-defined custom engineering component.',
      parameters: ['Capacity', 'Operating Temp', 'Operating Pressure'],
      supportedConnections: ['inlet', 'outlet'],
      equations: newEq.trim() ? [newEq.trim()] : [],
      referenceNotes: 'User custom library entry (unverified).',
      source: 'User Custom Entry',
      isCustom: true,
    });
    setNewName('');
    setNewDesc('');
    setNewEq('');
    setShowAddForm(false);
  };

  return (
    <div className="space-y-6 max-w-[1200px] mx-auto">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Engineering Knowledge Library</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Structured equipment specifications, ISA-5.1 instrumentation, material properties, thermodynamic models, and reference templates.
          </p>
        </div>
        <button
          onClick={() => setShowAddForm((v) => !v)}
          className="inline-flex items-center gap-2 px-4 py-2 min-h-[44px] rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
        >
          <Plus className="w-4 h-4" />
          Add Custom Component
        </button>
      </div>

      {showAddForm && (
        <form onSubmit={handleCreateCustom} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <input required value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Component Name (e.g. Membrane Bioreactor)" className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
          <div className="grid grid-cols-2 gap-2">
            <select value={newCat} onChange={(e) => setNewCat(e.target.value as any)} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950">
              <option value="equipment">Equipment</option>
              <option value="instrumentation">Instrumentation</option>
              <option value="valve">Valve</option>
              <option value="thermodynamic_model">Thermodynamic Model</option>
            </select>
            <input value={newPrefix} onChange={(e) => setNewPrefix(e.target.value)} placeholder="Tag Prefix (e.g. MBR)" className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono" />
          </div>
          <input value={newDesc} onChange={(e) => setNewDesc(e.target.value)} placeholder="Technical description" className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
          <input value={newEq} onChange={(e) => setNewEq(e.target.value)} placeholder="Governing equation (optional)" className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono" />
          <div className="md:col-span-2 flex justify-end gap-2">
            <button type="button" onClick={() => setShowAddForm(false)} className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700">Cancel</button>
            <button type="submit" className="px-4 py-1.5 rounded-lg bg-blue-600 text-white font-medium">Save Component</button>
          </div>
        </form>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
          {[
            { id: 'components', label: 'Equipment & Instrumentation' },
            { id: 'materials', label: 'Material Properties DB' },
            { id: 'templates', label: 'Reference Process Templates' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id as any)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap ${
                tab === t.id ? 'bg-white dark:bg-slate-950 text-blue-600 dark:text-cyan-400 shadow-xs' : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === 'components' && (
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search equipment or equations..."
                className="pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs w-56"
              />
            </div>
            <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs">
              <option value="all">All Categories</option>
              <option value="equipment">Equipment</option>
              <option value="instrumentation">Instrumentation</option>
              <option value="valve">Valves</option>
              <option value="thermodynamic_model">Thermo Models</option>
            </select>
          </div>
        )}
      </div>

      {tab === 'components' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredComponents.map((c) => (
            <div key={c.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between text-[11px] font-mono text-slate-500">
                  <span>{c.category} · {c.defaultTagPrefix}-###</span>
                  <span>{c.isCustom ? 'Custom' : 'Library'}</span>
                </div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mt-1">{c.name}</h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">{c.description}</p>
                {c.equations.length > 0 && (
                  <div className="mt-2.5 p-2 rounded-lg bg-slate-50 dark:bg-slate-950 font-mono text-[11px] text-slate-700 dark:text-slate-300 overflow-x-auto">
                    {c.equations[0]}
                  </div>
                )}
              </div>
              <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500">
                Source: {c.source}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'materials' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-2.5 px-4 text-left">Compound</th>
                <th className="py-2.5 px-4 text-left">Formula</th>
                <th className="py-2.5 px-4 text-right">MW (g/mol)</th>
                <th className="py-2.5 px-4 text-right">Normal BP (°C)</th>
                <th className="py-2.5 px-4 text-right">Density (kg/m³)</th>
                <th className="py-2.5 px-4 text-right">Cp (J/mol·K)</th>
                <th className="py-2.5 px-4 text-left">Reference Source</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums">
              {MATERIAL_PROPERTIES_DB.map((m) => (
                <tr key={m.id}>
                  <td className="py-2.5 px-4 font-sans font-medium text-slate-900 dark:text-slate-100">{m.name}</td>
                  <td className="py-2.5 px-4">{m.formula}</td>
                  <td className="py-2.5 px-4 text-right">{m.mw.toFixed(2)}</td>
                  <td className="py-2.5 px-4 text-right">{m.normalBpC.toFixed(1)}</td>
                  <td className="py-2.5 px-4 text-right">{m.densityKgM3.toFixed(1)}</td>
                  <td className="py-2.5 px-4 text-right">{m.cpJmolK.toFixed(1)}</td>
                  <td className="py-2.5 px-4 font-sans text-slate-500">{m.source}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'templates' && (
        <div className="space-y-3">
          <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs text-slate-600 dark:text-slate-400">
            <BookOpen className="w-4 h-4 inline mr-1.5 text-blue-600" />
            Reference Templates are documented benchmark flowsheets for educational inspection and quick starting points. Use the Autonomous AI Process Designer to synthesize novel flowsheets from natural language.
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {PROCESS_TEMPLATES.map((tpl) => (
              <div key={tpl.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between">
                <div>
                  <div className="text-xs font-mono text-blue-600 dark:text-cyan-400">{tpl.category}</div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mt-1">{tpl.name}</h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">{tpl.summary}</p>
                  <div className="mt-2.5 text-[11px] font-mono text-slate-500">
                    Equipment: {tpl.keyEquipment.join(', ')}
                  </div>
                </div>
                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                  <span className="text-[11px] text-slate-500">{tpl.referenceBasis}</span>
                  <button
                    onClick={() => onLoadTemplate(tpl.model)}
                    className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs font-medium hover:bg-slate-800 dark:hover:bg-blue-700"
                  >
                    Load Reference
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

// 2. PROCESS DATA INPUT & AUTOMATIC ANALYSIS WORKSPACE
export const ProcessDataWorkspace: React.FC<{
  datasets: ProcessDataset[];
  isDark: boolean;
  onAddDataset: (ds: ProcessDataset) => void;
  onGeneratePidFromData: (ds: ProcessDataset) => void;
}> = ({ datasets, isDark, onAddDataset, onGeneratePidFromData }) => {
  const [selectedId, setSelectedId] = useState<string>(datasets[0]?.id || '');
  const [manualText, setManualText] = useState(
    'Stream,Temperature_C,Pressure_bar,MassFlow_kghr,Cp_kJkgK\nFeed_Oil,25,1.2,1200,2.1\nFeed_MeOH,25,1.5,260,2.53\nReactor_Out,65,1.4,1460,2.21\nBiodiesel_Prod,45,1.1,1195,2.05\nGlycerol_Byprod,45,1.1,125,2.40'
  );
  const [uploadError, setUploadError] = useState<string | null>(null);

  const activeDs = datasets.find((d) => d.id === selectedId) || datasets[0] || null;

  const parseCsvOrJson = (name: string, text: string, fmt: 'csv' | 'json') => {
    setUploadError(null);
    try {
      if (fmt === 'json') {
        const parsed = JSON.parse(text);
        const rows = Array.isArray(parsed) ? parsed : [parsed];
        if (rows.length === 0) throw new Error('JSON file contains no rows.');
        const headers = Object.keys(rows[0]);
        const ds: ProcessDataset = {
          id: `ds-${Date.now().toString(36)}`,
          name,
          sourceFormat: 'json',
          uploadedAt: new Date().toISOString(),
          headers,
          rows,
          columnMapping: autoMapHeaders(headers),
        };
        onAddDataset(ds);
        setSelectedId(ds.id);
        return;
      }

      const lines = text.trim().split(/\r?\n/).filter(Boolean);
      if (lines.length < 2) throw new Error('Provide at least a header row and one data row.');
      const headers = lines[0].split(',').map((h) => h.trim());
      const rows = lines.slice(1).map((line) => {
        const vals = line.split(',').map((v) => v.trim());
        const obj: Record<string, string | number> = {};
        headers.forEach((h, i) => {
          const num = Number(vals[i]);
          obj[h] = vals[i] !== '' && !Number.isNaN(num) ? num : vals[i] ?? '';
        });
        return obj;
      });
      const ds: ProcessDataset = {
        id: `ds-${Date.now().toString(36)}`,
        name,
        sourceFormat: fmt,
        uploadedAt: new Date().toISOString(),
        headers,
        rows,
        columnMapping: autoMapHeaders(headers),
      };
      onAddDataset(ds);
      setSelectedId(ds.id);
    } catch (err: any) {
      setUploadError(err.message || 'Failed to parse process data.');
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    const ext = file.name.split('.').pop()?.toLowerCase();
    try {
      if (ext === 'xlsx' || ext === 'xls') {
        const buf = await file.arrayBuffer();
        const wb = XLSX.read(buf);
        const sheet = wb.Sheets[wb.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json<Record<string, string | number>>(sheet);
        if (rows.length === 0) throw new Error('Excel sheet is empty.');
        const headers = Object.keys(rows[0]);
        const ds: ProcessDataset = {
          id: `ds-${Date.now().toString(36)}`,
          name: file.name,
          sourceFormat: 'xlsx',
          uploadedAt: new Date().toISOString(),
          headers,
          rows,
          columnMapping: autoMapHeaders(headers),
        };
        onAddDataset(ds);
        setSelectedId(ds.id);
      } else {
        const text = await file.text();
        parseCsvOrJson(file.name, text, ext === 'json' ? 'json' : 'csv');
      }
    } catch (err: any) {
      setUploadError(err.message || 'File upload failed.');
    }
  };

  // Automatic engineering diagnostics on active dataset
  const analysis = useMemo(() => {
    if (!activeDs) return null;
    const missingCells: string[] = [];
    const flowCol = Object.entries(activeDs.columnMapping).find(([, role]) => role === 'mass_flow')?.[0];
    const tempCol = Object.entries(activeDs.columnMapping).find(([, role]) => role === 'temperature')?.[0];
    const pressCol = Object.entries(activeDs.columnMapping).find(([, role]) => role === 'pressure')?.[0];
    const cpCol = Object.entries(activeDs.columnMapping).find(([, role]) => role === 'cp')?.[0];

    let totalInletMass = 0;
    let totalOutletMass = 0;
    const tempPoints: Array<{ x: number; y: number }> = [];

    activeDs.rows.forEach((row, idx) => {
      activeDs.headers.forEach((h) => {
        if (row[h] === '' || row[h] === undefined || row[h] === null) {
          missingCells.push(`Row ${idx + 1}: "${h}" is empty`);
        }
      });
      const flowVal = flowCol ? Number(row[flowCol]) : NaN;
      const streamLabel = String(row[activeDs.headers[0]] || `Row ${idx + 1}`).toLowerCase();
      if (Number.isFinite(flowVal)) {
        if (streamLabel.includes('feed') || streamLabel.includes('in')) totalInletMass += flowVal;
        else if (streamLabel.includes('prod') || streamLabel.includes('out') || streamLabel.includes('byprod')) {
          totalOutletMass += flowVal;
        }
      }
      const tVal = tempCol ? Number(row[tempCol]) : NaN;
      if (Number.isFinite(tVal)) tempPoints.push({ x: idx + 1, y: tVal });
    });

    const missingVars: string[] = [];
    if (!flowCol) missingVars.push('Mass Flow column not mapped');
    if (!tempCol) missingVars.push('Temperature column not mapped');
    if (!pressCol) missingVars.push('Pressure column not mapped');
    if (!cpCol) missingVars.push('Specific Heat Cp column not mapped (needed for sensible enthalpy)');

    const imbalancePct =
      totalInletMass > 0 && totalOutletMass > 0
        ? (Math.abs(totalInletMass - totalOutletMass) / totalInletMass) * 100
        : null;

    return {
      missingCells,
      missingVars,
      flowCol,
      tempCol,
      totalInletMass,
      totalOutletMass,
      imbalancePct,
      tempPoints,
    };
  }, [activeDs]);

  return (
    <div className="space-y-6 max-w-[1200px] mx-auto">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Process Data Input & Automatic Analysis</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Import CSV, XLSX, or JSON plant/experimental data, map columns to engineering variables, audit mass closure & missing parameters, and synthesize an editable P&ID.
          </p>
        </div>
        {activeDs && (
          <button
            onClick={() => onGeneratePidFromData(activeDs)}
            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
          >
            <Sparkles className="w-4 h-4" />
            Generate P&ID from Dataset
          </button>
        )}
      </div>

      {/* Upload & Manual Entry */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Upload className="w-4 h-4 text-blue-600" />
            Upload Process File (CSV, XLSX, JSON)
          </div>
          <label className="flex flex-col items-center justify-center border border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-6 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-950 transition-colors">
            <FileSpreadsheet className="w-7 h-7 text-slate-400 mb-2" />
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Click to select .csv, .xlsx, or .json file</span>
            <input type="file" accept=".csv,.xlsx,.xls,.json" onChange={handleFileUpload} className="hidden" />
          </label>
          {uploadError && <div className="text-xs text-rose-600">{uploadError}</div>}
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <div className="text-sm font-semibold">Manual CSV / Tabular Entry</div>
          <textarea
            rows={5}
            value={manualText}
            onChange={(e) => setManualText(e.target.value)}
            className="w-full p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-xs"
          />
          <button
            onClick={() => parseCsvOrJson(`Manual_Run_${datasets.length + 1}.csv`, manualText, 'csv')}
            className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs font-medium hover:bg-slate-800 dark:hover:bg-blue-700"
          >
            Parse & Analyze Process Data
          </button>
        </div>
      </div>

      {/* Active Dataset Diagnostics */}
      {activeDs && analysis && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <div className="text-xs text-slate-500">User-Provided Rows</div>
              <div className="text-xl font-mono font-semibold tabular-nums mt-1">{activeDs.rows.length} rows</div>
              <div className="text-[11px] text-slate-500 mt-1">Source: {activeDs.name} ({activeDs.sourceFormat.toUpperCase()})</div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <div className="text-xs text-slate-500">Automated Mass Audit</div>
              <div className="text-xl font-mono font-semibold tabular-nums mt-1">
                {analysis.imbalancePct !== null ? `${analysis.imbalancePct.toFixed(2)}% delta` : 'Map Feed/Prod flows'}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                In: {analysis.totalInletMass.toFixed(1)} · Out: {analysis.totalOutletMass.toFixed(1)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <div className="text-xs text-slate-500">Missing Variables / Cells</div>
              <div className="text-xl font-mono font-semibold tabular-nums mt-1">
                {analysis.missingVars.length + analysis.missingCells.length}
              </div>
              <div className="text-[11px] text-amber-600 mt-1">
                {analysis.missingVars[0] || (analysis.missingCells.length > 0 ? analysis.missingCells[0] : 'All core columns mapped')}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  {activeDs.headers.map((h) => (
                    <th key={h} className="py-2.5 px-4 text-left font-medium">
                      <div>{h}</div>
                      <div className="text-[10px] font-mono text-blue-600 dark:text-cyan-400">
                        {activeDs.columnMapping[h] || 'unmapped'}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums">
                {activeDs.rows.slice(0, 20).map((r, i) => (
                  <tr key={i}>
                    {activeDs.headers.map((h) => (
                      <td key={h} className="py-2 px-4">{String(r[h] ?? '')}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {analysis.tempPoints.length >= 2 && (
            <ScientificLineChart
              title={`Measured Temperature Trend (${activeDs.name})`}
              xLabel="Record Index"
              yLabel="Temperature (°C)"
              isDark={isDark}
              series={[{ name: 'Measured T', color: '#2563eb', data: analysis.tempPoints }]}
            />
          )}
        </div>
      )}
    </div>
  );
};

function autoMapHeaders(headers: string[]): Record<string, string> {
  const map: Record<string, string> = {};
  for (const h of headers) {
    const low = h.toLowerCase();
    if (low.includes('temp')) map[h] = 'temperature';
    else if (low.includes('press')) map[h] = 'pressure';
    else if (low.includes('flow') || low.includes('mass')) map[h] = 'mass_flow';
    else if (low.includes('cp') || low.includes('heat')) map[h] = 'cp';
    else if (low.includes('stream') || low.includes('name')) map[h] = 'stream_name';
    else map[h] = 'attribute';
  }
  return map;
}

// 3. MATLAB CODE GENERATOR WORKSPACE
export const MatlabGeneratorWorkspace: React.FC<{
  initialOp: MatlabOperationType;
  initialParams: Record<string, number | string>;
}> = ({ initialOp, initialParams }) => {
  const [operation, setOperation] = useState<MatlabOperationType>(initialOp);
  const [param1, setParam1] = useState<number>(Number(initialParams.feedFlow ?? initialParams.massFlowKgHr ?? initialParams.U ?? 1000));
  const [param2, setParam2] = useState<number>(Number(initialParams.conversion ?? initialParams.tHotIn ?? 0.85));
  const [copied, setCopied] = useState(false);

  const bundle = useMemo(
    () =>
      generateMatlabScript(operation, {
        ...initialParams,
        feedFlow: param1,
        massFlowKgHr: param1,
        U: param1,
        conversion: param2 <= 1 ? param2 : 0.85,
        tHotIn: param2 > 1 ? param2 : 140,
      }),
    [operation, param1, param2, initialParams]
  );

  const handleCopy = () => {
    navigator.clipboard.writeText(bundle.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownloadM = () => {
    const blob = new Blob([bundle.code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = bundle.filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 max-w-[1200px] mx-auto">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">MATLAB Code Generator</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Translate engineering operations and workspace parameters into clean, commented, execution-ready MATLAB (.m) scripts.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : 'Copy Code'}
          </button>
          <button
            onClick={handleDownloadM}
            className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[44px] rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
          >
            <Download className="w-3.5 h-3.5" />
            Download {bundle.filename}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 text-xs">
          <div>
            <label className="block text-slate-500 mb-1">Engineering Operation</label>
            <select
              value={operation}
              onChange={(e) => setOperation(e.target.value as MatlabOperationType)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            >
              <option value="mass_balance">Mass Balance</option>
              <option value="energy_balance">Energy Balance</option>
              <option value="heat_exchanger">Heat Exchanger (LMTD)</option>
              <option value="fluid_flow">Fluid Flow & Pump Power</option>
              <option value="distillation">Distillation (McCabe-Thiele)</option>
              <option value="reactor_design">Reactor Design & Kinetics (ode45)</option>
              <option value="thermo_vle">Thermodynamic VLE (Antoine)</option>
              <option value="data_fitting">Process Data Regression</option>
            </select>
          </div>
          <div>
            <label className="block text-slate-500 mb-1">Primary Flow / U Parameter</label>
            <input type="number" value={param1} onChange={(e) => setParam1(Number(e.target.value))} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono" />
          </div>
          <div>
            <label className="block text-slate-500 mb-1">Secondary Conversion / Temp Parameter</label>
            <input type="number" step="0.05" value={param2} onChange={(e) => setParam2(Number(e.target.value))} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono" />
          </div>

          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
            <div className="font-semibold text-slate-800 dark:text-slate-200">Code Explanation</div>
            <p className="text-slate-600 dark:text-slate-400">{bundle.explanation}</p>
            <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 text-[11px]">
              {bundle.executionNotice}
            </div>
          </div>
        </div>

        <div className="lg:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-950 text-slate-100 p-4 overflow-x-auto">
          <div className="flex items-center justify-between pb-2 mb-3 border-b border-slate-800 text-xs font-mono text-slate-400">
            <span>{bundle.filename}</span>
            <span>MATLAB / GNU Octave</span>
          </div>
          <pre className="text-xs leading-relaxed font-mono">{bundle.code}</pre>
        </div>
      </div>
    </div>
  );
};

// 4. GRAPH & VISUALIZATION STUDIO
export const GraphsWorkspace: React.FC<{
  project: EngineeringProject;
  isDark: boolean;
}> = ({ project, isDark }) => {
  const hasCalcs = project.calculations.length > 0;
  const hasData = project.datasets.length > 0;

  return (
    <div className="space-y-6 max-w-[1200px] mx-auto">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Engineering Graphs & Visualization</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Interactive plots with engineering units, crosshair inspection, CSV/PNG export, phase diagrams, and Sankey distributions generated strictly from valid project data.
        </p>
      </div>

      {!hasCalcs && !hasData && !project.processModel && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 p-8 text-center text-sm text-slate-500">
          No calculation outputs or uploaded datasets exist in the current project yet. Run a calculation in Mass Balance, Heat Transfer, or upload data to generate engineering graphs.
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {project.calculations.map((c) => {
          const items = Object.entries(c.outputs).map(([k, v]) => ({
            label: k,
            value: Number(v) || 0,
          }));
          return (
            <ScientificBarChart
              key={c.id}
              title={`${c.title} (${c.module})`}
              yLabel="Magnitude"
              primaryName="Calculated Output"
              items={items}
              isDark={isDark}
            />
          );
        })}

        {project.datasets.map((ds) => {
          const numericCols = ds.headers.filter((h) => ds.rows.some((r) => typeof r[h] === 'number'));
          if (numericCols.length === 0) return null;
          const col = numericCols[0];
          return (
            <ScientificLineChart
              key={ds.id}
              title={`${ds.name} — ${col}`}
              xLabel="Sample Index"
              yLabel={col}
              isDark={isDark}
              series={[
                {
                  name: col,
                  color: '#2563eb',
                  data: ds.rows.map((r, i) => ({ x: i + 1, y: Number(r[col]) || 0 })),
                },
              ]}
            />
          );
        })}

        {project.processModel && (
          <>
            <SimpleSankeyFlow
              title={`Equipment-to-Stage Distribution (${project.processModel.project.name})`}
              unit="units"
              isDark={isDark}
              links={Array.from(
                project.processModel.equipment.reduce((acc, eq) => {
                  const st = eq.stage || 'Core Process';
                  acc.set(st, (acc.get(st) ?? 0) + 1);
                  return acc;
                }, new Map<string, number>())
              ).map(([stage, count]) => ({ source: 'Process Flowsheet', target: stage, value: count }))}
            />
            <TernaryDiagram
              title="Ternary Composition Reference Space (Water – Methanol – FAME)"
              aLabel="Methanol"
              bLabel="Water"
              cLabel="Biodiesel (FAME)"
              isDark={isDark}
              points={[
                { a: 0.7, b: 0.25, c: 0.05, label: 'Wash Extract' },
                { a: 0.05, b: 0.02, c: 0.93, label: 'Product Phase' },
                { a: 0.35, b: 0.15, c: 0.5, label: 'Reactor Eff' },
              ]}
            />
          </>
        )}
      </div>
    </div>
  );
};

// 5. REPORTS & EXPORT WORKSPACE
export const ReportsWorkspace: React.FC<{
  project: EngineeringProject;
}> = ({ project }) => {
  const m = project.processModel;
  return (
    <div className="space-y-6 max-w-[1200px] mx-auto">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Engineering Reports & Export</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Compile project equipment schedules, stream tables, deterministic calculations, assumptions, and warnings into PDF, Excel, or CSV deliverables.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => exportProjectReportPdf(project, project.calculations)}
            className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[44px] rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
          >
            <FileText className="w-4 h-4" />
            Export PDF Report
          </button>
          <button
            onClick={() => exportProjectExcel(project, project.calculations)}
            className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[44px] rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Export Excel (.xlsx)
          </button>
          {m && (
            <button
              onClick={() =>
                exportCsvRows(
                  m.streams.map((s) => ({
                    StreamID: s.id,
                    Name: s.name,
                    Phase: s.properties.phase,
                    Temp: s.properties.temperature || '',
                    Pressure: s.properties.pressure || '',
                    Origin: s.origin,
                  })),
                  `${project.name.toLowerCase().replace(/\s+/g, '_')}_streams.csv`
                )
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[44px] rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Download className="w-4 h-4" />
              Streams CSV
            </button>
          )}
        </div>
      </div>

      <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/30 p-4 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
        <span>
          Exports explicitly distinguish deterministic engineering calculations from preliminary AI-generated recommendations. All P&ID designs require sign-off by a licensed/qualified engineer.
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="text-xs text-slate-500">Active Project</div>
          <div className="text-base font-semibold mt-1">{project.name}</div>
          <div className="text-xs text-slate-500 mt-1">Updated {new Date(project.updatedAt).toLocaleDateString()}</div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="text-xs text-slate-500">Diagram Assets</div>
          <div className="text-base font-mono font-semibold mt-1">
            {m ? `${m.equipment.length} Units · ${m.streams.length} Streams · ${m.instruments.length} Inst` : 'No P&ID attached'}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="text-xs text-slate-500">Verified Calculations</div>
          <div className="text-base font-mono font-semibold mt-1">{project.calculations.length} Saved Runs</div>
        </div>
      </div>
    </div>
  );
};

// 6. SETTINGS WORKSPACE (No API key input UI per security guidelines)
export const SettingsWorkspace: React.FC<{
  settings: AppSettings;
  onChange: (next: AppSettings) => void;
}> = ({ settings, onChange }) => (
  <div className="space-y-6 max-w-[820px] mx-auto">
    <div>
      <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Workspace Settings</h1>
      <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
        Configure AI reasoning model selection, P&ID tagging standards, engineering unit preferences, and CAD grid behavior.
      </p>
    </div>

    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5 text-sm">
      <div>
        <label className="block font-medium text-slate-800 dark:text-slate-200 mb-1">
          External AI Reasoning Model (Server-Side Provider)
        </label>
        <select
          value={settings.aiModel}
          onChange={(e) => onChange({ ...settings, aiModel: e.target.value as any })}
          className="w-full px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
        >
          <option value="gemini-4-hydrogen">Gemini 4 Flash / Hydrogen (Default · Fast Structured Engineering)</option>
          <option value="gemini-3.5-flash-lite">Gemini Flash Lite (Low-Latency Mode)</option>
        </select>
        <p className="text-xs text-slate-500 mt-1">
          AI inference executes exclusively on the server backend; credentials are managed in Settings &gt; Secrets.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block font-medium text-slate-800 dark:text-slate-200 mb-1">Tagging Convention</label>
          <select
            value={settings.tagConvention}
            onChange={(e) => onChange({ ...settings, tagConvention: e.target.value as any })}
            className="w-full px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
          >
            <option value="ISA-5.1">ISA-5.1 Instrumentation Convention</option>
            <option value="ISO-10628">ISO-10628 Process Flow Convention</option>
          </select>
        </div>

        <div>
          <label className="block font-medium text-slate-800 dark:text-slate-200 mb-1">Default Unit System</label>
          <select
            value={settings.unitSystem}
            onChange={(e) => onChange({ ...settings, unitSystem: e.target.value as any })}
            className="w-full px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
          >
            <option value="SI">SI (kg/s, K, bar/Pa, kW)</option>
            <option value="Metric_Industrial">Metric Industrial (kg/hr, °C, barg, kW)</option>
            <option value="US_Customary">US Customary (lb/hr, °F, psi, BTU/hr)</option>
          </select>
        </div>
      </div>

      <label className="flex items-center gap-3 cursor-pointer text-xs">
        <input
          type="checkbox"
          checked={settings.gridSnap}
          onChange={(e) => onChange({ ...settings, gridSnap: e.target.checked })}
        />
        <span>Enable 20px snap-to-grid by default in P&ID Studio</span>
      </label>
    </div>
  </div>
);
