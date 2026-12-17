import React, { useMemo, useState } from 'react';
import { Calculator, Code2, Plus, Save, Trash2 } from 'lucide-react';
import {
  MassBalanceComponent,
  MassFlowUnit,
  solveDistillation,
  solveEnergyBalance,
  solveFluidMechanics,
  solveHeatExchanger,
  solveMassBalance,
  solveReactionEngineering,
  solveThermodynamics,
} from '../../engine/calculations';
import { MatlabOperationType } from '../../engine/matlabGenerator';
import { CalculationRecord, WorkspaceId } from '../../types/engineering';
import { ScientificBarChart, ScientificLineChart, SimpleSankeyFlow } from '../charts/EngineeringCharts';

interface CalcWorkspaceProps {
  activeWorkspace: WorkspaceId;
  isDark: boolean;
  onSaveCalculation: (rec: CalculationRecord) => void;
  onSendToMatlab: (op: MatlabOperationType, params: Record<string, number | string>) => void;
}

export const CalculationWorkspaces: React.FC<CalcWorkspaceProps> = ({
  activeWorkspace,
  isDark,
  onSaveCalculation,
  onSendToMatlab,
}) => {
  // === 1. MASS BALANCE STATE ===
  const [mbMode, setMbMode] = useState<'steady_state' | 'unsteady_state' | 'recycle_purge' | 'bypass'>('steady_state');
  const [mbFeed, setMbFeed] = useState(1000);
  const [mbUnit, setMbUnit] = useState<MassFlowUnit>('kg/hr');
  const [mbConv, setMbConv] = useState(0.85);
  const [mbSel, setMbSel] = useState(0.95);
  const [mbRecycle, setMbRecycle] = useState(0.4);
  const [mbPurge, setMbPurge] = useState(0.1);
  const [mbBypass, setMbBypass] = useState(0.15);
  const [mbAccum, setMbAccum] = useState(25);
  const [mbLimIdx, setMbLimIdx] = useState(1);
  const [mbComps, setMbComps] = useState<MassBalanceComponent[]>([
    { name: 'Methanol', mw: 32.04, feedMassFrac: 0.25, stoichCoeff: -3 },
    { name: 'Triolein (Oil)', mw: 885.43, feedMassFrac: 0.75, stoichCoeff: -1 },
    { name: 'Biodiesel (FAME)', mw: 296.49, feedMassFrac: 0.0, stoichCoeff: 3 },
    { name: 'Glycerol', mw: 92.09, feedMassFrac: 0.0, stoichCoeff: 1 },
  ]);

  const mbResult = useMemo(
    () =>
      solveMassBalance({
        mode: mbMode,
        feedFlow: mbFeed,
        feedUnit: mbUnit,
        components: mbComps,
        limitingComponentIndex: mbLimIdx,
        fractionalConversion: mbConv,
        selectivity: mbSel,
        recycleRatio: mbRecycle,
        purgeFraction: mbPurge,
        bypassFraction: mbBypass,
        accumulationKgPerHr: mbAccum,
      }),
    [mbMode, mbFeed, mbUnit, mbComps, mbLimIdx, mbConv, mbSel, mbRecycle, mbPurge, mbBypass, mbAccum]
  );

  // === 2. ENERGY BALANCE STATE ===
  const [ebSys, setEbSys] = useState<'open_steady' | 'closed' | 'unsteady'>('open_steady');
  const [ebMassFlow, setEbMassFlow] = useState(5000);
  const [ebCpIn, setEbCpIn] = useState(2.2);
  const [ebCpOut, setEbCpOut] = useState(2.35);
  const [ebTIn, setEbTIn] = useState(25);
  const [ebTOut, setEbTOut] = useState(85);
  const [ebTRef, setEbTRef] = useState(25);
  const [ebLatent, setEbLatent] = useState(0);
  const [ebRxnHeat, setEbRxnHeat] = useState(-45);
  const [ebRxnRate, setEbRxnRate] = useState(5);
  const [ebWork, setEbWork] = useState(0);
  const [ebSolveQ, setEbSolveQ] = useState(true);
  const [ebQAdded, setEbQAdded] = useState(150);

  const ebResult = useMemo(
    () =>
      solveEnergyBalance({
        systemType: ebSys,
        massFlowKgHr: ebMassFlow,
        cpInKJkgK: ebCpIn,
        cpOutKJkgK: ebCpOut,
        tInC: ebTIn,
        tOutC: ebTOut,
        tRefC: ebTRef,
        latentHeatKJkg: ebLatent,
        reactionHeatKJmol: ebRxnHeat,
        molarReactionRateKmolHr: ebRxnRate,
        shaftWorkKW: ebWork,
        heatAddedKW: ebQAdded,
        solveForRequiredDuty: ebSolveQ,
      }),
    [ebSys, ebMassFlow, ebCpIn, ebCpOut, ebTIn, ebTOut, ebTRef, ebLatent, ebRxnHeat, ebRxnRate, ebWork, ebQAdded, ebSolveQ]
  );

  // === 3. HEAT TRANSFER STATE ===
  const [hxMethod, setHxMethod] = useState<'LMTD' | 'NTU'>('LMTD');
  const [hxArr, setHxArr] = useState<'counter_current' | 'co_current' | 'shell_tube_1_2'>('shell_tube_1_2');
  const [hxMHot, setHxMHot] = useState(3.5);
  const [hxCpHot, setHxCpHot] = useState(2.4);
  const [hxTHIn, setHxTHIn] = useState(140);
  const [hxTHOut, setHxTHOut] = useState(75);
  const [hxMCold, setHxMCold] = useState(4.2);
  const [hxCpCold, setHxCpCold] = useState(4.18);
  const [hxTCIn, setHxTCIn] = useState(25);
  const [hxU, setHxU] = useState(550);
  const [hxArea, setHxArea] = useState(25);

  const hxResult = useMemo(
    () =>
      solveHeatExchanger({
        method: hxMethod,
        flowArrangement: hxArr,
        mHotKgS: hxMHot,
        cpHotKJkgK: hxCpHot,
        tHotInC: hxTHIn,
        tHotOutC: hxTHOut,
        mColdKgS: hxMCold,
        cpColdKJkgK: hxCpCold,
        tColdInC: hxTCIn,
        tColdOutC: 65,
        overallUWm2K: hxU,
        areaM2: hxArea,
      }),
    [hxMethod, hxArr, hxMHot, hxCpHot, hxTHIn, hxTHOut, hxMCold, hxCpCold, hxTCIn, hxU, hxArea]
  );

  // === 4. FLUID MECHANICS STATE ===
  const [fmMass, setFmMass] = useState(12);
  const [fmRho, setFmRho] = useState(997);
  const [fmMu, setFmMu] = useState(0.00089);
  const [fmDiam, setFmDiam] = useState(0.1);
  const [fmLen, setFmLen] = useState(150);
  const [fmRough, setFmRough] = useState(0.045);
  const [fmElev, setFmElev] = useState(12);
  const [fmMinorK, setFmMinorK] = useState(4.5);
  const [fmEta, setFmEta] = useState(0.72);

  const fmResult = useMemo(
    () =>
      solveFluidMechanics({
        massFlowKgS: fmMass,
        densityKgM3: fmRho,
        viscosityPaS: fmMu,
        pipeDiameterM: fmDiam,
        pipeLengthM: fmLen,
        roughnessMm: fmRough,
        elevationChangeM: fmElev,
        minorLossK: fmMinorK,
        pumpEfficiency: fmEta,
      }),
    [fmMass, fmRho, fmMu, fmDiam, fmLen, fmRough, fmElev, fmMinorK, fmEta]
  );

  // === 5. REACTION ENGINEERING STATE ===
  const [rxType, setRxType] = useState<'CSTR' | 'PFR' | 'Batch'>('PFR');
  const [rxOrder, setRxOrder] = useState(1);
  const [rxK0, setRxK0] = useState(1200);
  const [rxEa, setRxEa] = useState(42000);
  const [rxTemp, setRxTemp] = useState(65);
  const [rxCa0, setRxCa0] = useState(2.0);
  const [rxFa0, setRxFa0] = useState(0.5);
  const [rxX, setRxX] = useState(0.85);

  const rxResult = useMemo(
    () =>
      solveReactionEngineering({
        reactorType: rxType,
        orderN: rxOrder,
        k0: rxK0,
        eaJmol: rxEa,
        tempC: rxTemp,
        ca0MolL: rxCa0,
        fa0MolS: rxFa0,
        targetConversion: rxX,
      }),
    [rxType, rxOrder, rxK0, rxEa, rxTemp, rxCa0, rxFa0, rxX]
  );

  // === 6. SEPARATION PROCESSES STATE ===
  const [distAlpha, setDistAlpha] = useState(2.4);
  const [distZF, setDistZF] = useState(0.5);
  const [distXD, setDistXD] = useState(0.96);
  const [distXW, setDistXW] = useState(0.04);
  const [distR, setDistR] = useState(1.8);
  const [distQ, setDistQ] = useState(1.0);

  const distResult = useMemo(
    () =>
      solveDistillation({
        alpha: distAlpha,
        zF: distZF,
        xD: distXD,
        xW: distXW,
        refluxRatio: distR,
        qFeed: distQ,
      }),
    [distAlpha, distZF, distXD, distXW, distR, distQ]
  );

  // === 7. THERMODYNAMICS STATE ===
  const [thP, setThP] = useState(1.013);
  const [thT, setThT] = useState(360);
  const [thTc, setThTc] = useState(562.05);
  const [thPc, setThPc] = useState(48.95);
  const [thOmega, setThOmega] = useState(0.21);

  const thResult = useMemo(
    () =>
      solveThermodynamics({
        mode: 'vle_binary',
        pressureBar: thP,
        tempK: thT,
        tcK: thTc,
        pcBar: thPc,
        omega: thOmega,
        // Benzene & Toluene default Antoine constants
        antoineA1: 6.90565,
        antoineB1: 1211.033,
        antoineC1: 220.79,
        antoineA2: 6.95464,
        antoineB2: 1344.8,
        antoineC2: 219.482,
      }),
    [thP, thT, thTc, thPc, thOmega]
  );

  // === 8. EQUIPMENT DESIGN STATE (Cylindrical Vessel + Thin-Wall Check) ===
  const [eqVol, setEqVol] = useState(25);
  const [eqLD, setEqLD] = useState(2.5);
  const [eqPressBar, setEqPressBar] = useState(4.5);
  const [eqAllowStressMPa, setEqAllowStressMPa] = useState(138);
  const [eqJointEff, setEqJointEff] = useState(0.85);
  const [eqCorrAllowMm, setEqCorrAllowMm] = useState(3.0);

  const eqDiamM = Math.pow((4 * eqVol) / (Math.PI * Math.max(0.5, eqLD)), 1 / 3);
  const eqHeightM = eqDiamM * eqLD;
  const pDesignMPa = eqPressBar * 0.1 * 1.1; // 10% design margin
  const reqThickMm =
    ((pDesignMPa * (eqDiamM * 500)) / (eqAllowStressMPa * eqJointEff - 0.6 * pDesignMPa)) + eqCorrAllowMm;

  const saveCalc = (module: string, title: string, inputs: Record<string, any>, outputs: Record<string, any>, units: Record<string, string>, equations: string[], assumptions: string[]) => {
    onSaveCalculation({
      id: `calc-${Date.now().toString(36)}`,
      module,
      title,
      timestamp: new Date().toISOString(),
      inputs,
      outputs,
      units,
      equations,
      assumptions,
      status: 'verified_deterministic',
    });
  };

  if (activeWorkspace === 'mass-balance') {
    return (
      <div className="space-y-6 max-w-[1200px] mx-auto">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Mass Balance Studio</h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Deterministic overall & component material balance solver with reaction stoichiometry, recycle/purge, bypass, and dimensional unit conversion.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() =>
                saveCalc(
                  'Mass Balance',
                  `${mbMode.replace('_', ' ')} Material Balance`,
                  { feedFlow: mbFeed, feedUnit: mbUnit, conversion: mbConv, selectivity: mbSel },
                  {
                    totalInputKgHr: Number(mbResult.totalInputKgHr.toFixed(2)),
                    totalProductKgHr: Number(mbResult.totalProductKgHr.toFixed(2)),
                    massBalanceErrorPct: Number(mbResult.massBalanceErrorPct.toFixed(4)),
                    percentageYield: Number(mbResult.percentageYield.toFixed(2)),
                  },
                  { totalInputKgHr: 'kg/hr', totalProductKgHr: 'kg/hr', massBalanceErrorPct: '%', percentageYield: '%' },
                  mbResult.equations,
                  mbResult.assumptions
                )
              }
              disabled={!mbResult.valid}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              Save to Project
            </button>
            <button
              onClick={() => onSendToMatlab('mass_balance', { feedFlow: mbFeed, conversion: mbConv, selectivity: mbSel })}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
            >
              <Code2 className="w-3.5 h-3.5" />
              Generate MATLAB
            </button>
          </div>
        </div>

        {/* Configuration */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <h2 className="text-sm font-semibold">System Basis & Mode</h2>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-500 mb-1">Balance Mode</label>
                <select
                  value={mbMode}
                  onChange={(e) => setMbMode(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  <option value="steady_state">Steady-State Reactive / Non-Reactive</option>
                  <option value="unsteady_state">Unsteady-State (With Accumulation)</option>
                  <option value="recycle_purge">Recycle & Purge Loop</option>
                  <option value="bypass">Bypass Stream System</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-slate-500 mb-1">Feed Flow</label>
                  <input type="number" value={mbFeed} onChange={(e) => setMbFeed(Number(e.target.value))} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono" />
                </div>
                <div>
                  <label className="block text-slate-500 mb-1">Unit</label>
                  <select value={mbUnit} onChange={(e) => setMbUnit(e.target.value as MassFlowUnit)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono">
                    <option value="kg/s">kg/s</option>
                    <option value="kg/hr">kg/hr</option>
                    <option value="kg/day">kg/day</option>
                    <option value="kmol/hr">kmol/hr</option>
                    <option value="mol/s">mol/s</option>
                    <option value="tonne/day">tonne/day</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-slate-500 mb-1">Conversion (0–1)</label>
                  <input type="number" step="0.05" min="0" max="1" value={mbConv} onChange={(e) => setMbConv(Number(e.target.value))} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono" />
                </div>
                <div>
                  <label className="block text-slate-500 mb-1">Selectivity (0–1)</label>
                  <input type="number" step="0.05" min="0" max="1" value={mbSel} onChange={(e) => setMbSel(Number(e.target.value))} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono" />
                </div>
              </div>

              {mbMode === 'recycle_purge' && (
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-slate-500 mb-1">Recycle Ratio (R/F)</label>
                    <input type="number" step="0.1" value={mbRecycle} onChange={(e) => setMbRecycle(Number(e.target.value))} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono" />
                  </div>
                  <div>
                    <label className="block text-slate-500 mb-1">Purge Fraction</label>
                    <input type="number" step="0.05" value={mbPurge} onChange={(e) => setMbPurge(Number(e.target.value))} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono" />
                  </div>
                </div>
              )}

              {mbMode === 'bypass' && (
                <div>
                  <label className="block text-slate-500 mb-1">Bypass Fraction (0–0.95)</label>
                  <input type="number" step="0.05" value={mbBypass} onChange={(e) => setMbBypass(Number(e.target.value))} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono" />
                </div>
              )}

              {mbMode === 'unsteady_state' && (
                <div>
                  <label className="block text-slate-500 mb-1">Accumulation (kg/hr)</label>
                  <input type="number" value={mbAccum} onChange={(e) => setMbAccum(Number(e.target.value))} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono" />
                </div>
              )}
            </div>
          </div>

          {/* Components Table */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 lg:col-span-2">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold">Component Feed Composition & Stoichiometry</h2>
              <button
                onClick={() =>
                  setMbComps((c) => [...c, { name: `Comp ${c.length + 1}`, mw: 50, feedMassFrac: 0, stoichCoeff: 0 }])
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Component
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="text-slate-500 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="py-2 text-left">Limiting</th>
                    <th className="py-2 text-left">Component</th>
                    <th className="py-2 text-right">MW (kg/kmol)</th>
                    <th className="py-2 text-right">Feed Mass Frac</th>
                    <th className="py-2 text-right">Stoich ν</th>
                    <th className="py-2" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {mbComps.map((c, idx) => (
                    <tr key={idx}>
                      <td className="py-2">
                        <input type="radio" checked={mbLimIdx === idx} onChange={() => setMbLimIdx(idx)} />
                      </td>
                      <td className="py-2 pr-2">
                        <input
                          value={c.name}
                          onChange={(e) => setMbComps((arr) => arr.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x)))}
                          className="w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-transparent"
                        />
                      </td>
                      <td className="py-2 pr-2">
                        <input
                          type="number"
                          value={c.mw}
                          onChange={(e) => setMbComps((arr) => arr.map((x, i) => (i === idx ? { ...x, mw: Number(e.target.value) } : x)))}
                          className="w-24 ml-auto block text-right px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-transparent font-mono"
                        />
                      </td>
                      <td className="py-2 pr-2">
                        <input
                          type="number"
                          step="0.05"
                          value={c.feedMassFrac}
                          onChange={(e) => setMbComps((arr) => arr.map((x, i) => (i === idx ? { ...x, feedMassFrac: Number(e.target.value) } : x)))}
                          className="w-24 ml-auto block text-right px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-transparent font-mono"
                        />
                      </td>
                      <td className="py-2 pr-2">
                        <input
                          type="number"
                          value={c.stoichCoeff}
                          onChange={(e) => setMbComps((arr) => arr.map((x, i) => (i === idx ? { ...x, stoichCoeff: Number(e.target.value) } : x)))}
                          className="w-20 ml-auto block text-right px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-transparent font-mono"
                        />
                      </td>
                      <td className="py-2 text-right">
                        {mbComps.length > 1 && (
                          <button onClick={() => setMbComps((arr) => arr.filter((_, i) => i !== idx))} className="text-rose-500 p-1">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {!mbResult.valid && (
              <div className="mt-3 p-3 rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 text-xs text-rose-700 dark:text-rose-300">
                {mbResult.errors.map((er, i) => (
                  <div key={i}>• {er}</div>
                ))}
              </div>
            )}
            {mbResult.warnings.length > 0 && (
              <div className="mt-3 p-3 rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 text-xs text-amber-800 dark:text-amber-300">
                {mbResult.warnings.map((w, i) => (
                  <div key={i}>• {w}</div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Outputs & Visualization */}
        {mbResult.valid && (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <MetricBox label="Total Mass Entering" value={mbResult.totalInputKgHr.toFixed(2)} unit="kg/hr" />
              <MetricBox label="Total Mass Leaving" value={mbResult.totalOutputKgHr.toFixed(2)} unit="kg/hr" />
              <MetricBox label="Effective Conversion" value={mbResult.effectiveConversionPct.toFixed(2)} unit="%" />
              <MetricBox label="Mass Closure Error" value={mbResult.massBalanceErrorPct.toFixed(4)} unit="%" />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <ScientificBarChart
                title="Component Input vs. Output Flow"
                yLabel="Mass Flow (kg/hr)"
                primaryName="Input"
                secondaryName="Output"
                isDark={isDark}
                items={mbResult.rows.map((r) => ({
                  label: r.component,
                  value: Number(r.feedKgHr.toFixed(2)),
                  secondaryValue: Number(r.productKgHr.toFixed(2)),
                }))}
              />
              <SimpleSankeyFlow title="Process Mass Flow Distribution" links={mbResult.sankeyLinks} unit="kg/hr" isDark={isDark} />
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="py-2.5 px-4 text-left">Component</th>
                    <th className="py-2.5 px-4 text-right">Feed (kg/hr)</th>
                    <th className="py-2.5 px-4 text-right">Feed (kmol/hr)</th>
                    <th className="py-2.5 px-4 text-right">Product (kg/hr)</th>
                    <th className="py-2.5 px-4 text-right">Product (kmol/hr)</th>
                    <th className="py-2.5 px-4 text-right">Delta (kg/hr)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums">
                  {mbResult.rows.map((r) => (
                    <tr key={r.component}>
                      <td className="py-2.5 px-4 font-sans font-medium">{r.component}</td>
                      <td className="py-2.5 px-4 text-right">{r.feedKgHr.toFixed(2)}</td>
                      <td className="py-2.5 px-4 text-right">{r.feedKmolHr.toFixed(3)}</td>
                      <td className="py-2.5 px-4 text-right">{r.productKgHr.toFixed(2)}</td>
                      <td className="py-2.5 px-4 text-right">{r.productKmolHr.toFixed(3)}</td>
                      <td className="py-2.5 px-4 text-right">{r.deltaKgHr >= 0 ? `+${r.deltaKgHr.toFixed(2)}` : r.deltaKgHr.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <MethodologyFooter equations={mbResult.equations} assumptions={mbResult.assumptions} />
          </>
        )}
      </div>
    );
  }

  if (activeWorkspace === 'energy-balance') {
    return (
      <div className="space-y-6 max-w-[1200px] mx-auto">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Energy Balance Studio</h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Open-system, closed-system, and unsteady thermal energy balance solving sensible heat, latent phase change, heat of reaction, and net heating/cooling duties.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() =>
                saveCalc(
                  'Energy Balance',
                  `${ebSys} Energy Balance`,
                  { massFlowKgHr: ebMassFlow, tInC: ebTIn, tOutC: ebTOut },
                  {
                    requiredHeatDutyKW: Number(ebResult.requiredHeatDutyKW.toFixed(2)),
                    sensibleHeatKW: Number(ebResult.sensibleHeatKW.toFixed(2)),
                    reactionHeatKW: Number(ebResult.reactionHeatKW.toFixed(2)),
                  },
                  { requiredHeatDutyKW: 'kW', sensibleHeatKW: 'kW', reactionHeatKW: 'kW' },
                  ebResult.equations,
                  ebResult.assumptions
                )
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium"
            >
              <Save className="w-3.5 h-3.5" /> Save to Project
            </button>
            <button
              onClick={() => onSendToMatlab('energy_balance', { massFlowKgHr: ebMassFlow, cp: ebCpIn, tIn: ebTIn, tOut: ebTOut })}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
            >
              <Code2 className="w-3.5 h-3.5" /> Generate MATLAB
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 text-xs">
            <h2 className="text-sm font-semibold">Thermal & Reaction Inputs</h2>
            <select value={ebSys} onChange={(e) => setEbSys(e.target.value as any)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950">
              <option value="open_steady">Open-System Steady State</option>
              <option value="closed">Closed System (1-hr Basis)</option>
              <option value="unsteady">Unsteady Thermal Accumulation</option>
            </select>
            <div className="grid grid-cols-2 gap-2">
              <NumField label="Mass Flow (kg/hr)" value={ebMassFlow} onChange={setEbMassFlow} />
              <NumField label="Ref Temp (°C)" value={ebTRef} onChange={setEbTRef} />
              <NumField label="Inlet Temp (°C)" value={ebTIn} onChange={setEbTIn} />
              <NumField label="Outlet Temp (°C)" value={ebTOut} onChange={setEbTOut} />
              <NumField label="Cp In (kJ/kg·K)" value={ebCpIn} step={0.1} onChange={setEbCpIn} />
              <NumField label="Cp Out (kJ/kg·K)" value={ebCpOut} step={0.1} onChange={setEbCpOut} />
              <NumField label="Latent ΔH (kJ/kg)" value={ebLatent} onChange={setEbLatent} />
              <NumField label="Shaft Work (kW)" value={ebWork} onChange={setEbWork} />
              <NumField label="ΔH_rxn (kJ/mol)" value={ebRxnHeat} onChange={setEbRxnHeat} />
              <NumField label="Rxn Rate (kmol/hr)" value={ebRxnRate} onChange={setEbRxnRate} />
            </div>
            <label className="flex items-center gap-2 pt-1">
              <input type="checkbox" checked={ebSolveQ} onChange={(e) => setEbSolveQ(e.target.checked)} />
              <span>Solve directly for required heating/cooling duty</span>
            </label>
            {!ebSolveQ && <NumField label="Measured Heat Added Q (kW)" value={ebQAdded} onChange={setEbQAdded} />}
          </div>

          <div className="lg:col-span-2 space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <MetricBox label="Required Net Duty Q" value={ebResult.requiredHeatDutyKW.toFixed(2)} unit="kW" />
              <MetricBox label="Heating / Cooling" value={(ebResult.heatingDutyKW > 0 ? ebResult.heatingDutyKW : ebResult.coolingDutyKW).toFixed(2)} unit={ebResult.heatingDutyKW > 0 ? 'kW Heat' : 'kW Cool'} />
              <MetricBox label="Sensible Delta" value={ebResult.sensibleHeatKW.toFixed(2)} unit="kW" />
              <MetricBox label="Reaction Heat" value={ebResult.reactionHeatKW.toFixed(2)} unit="kW" />
            </div>
            <ScientificBarChart
              title="Energy Balance Term Distribution"
              yLabel="Thermal Power (kW)"
              primaryName="Magnitude (kW)"
              isDark={isDark}
              items={ebResult.distributionData.map((d) => ({ label: d.label, value: d.valueKW }))}
            />
            <MethodologyFooter equations={ebResult.equations} assumptions={ebResult.assumptions} />
          </div>
        </div>
      </div>
    );
  }

  if (activeWorkspace === 'heat-transfer') {
    return (
      <div className="space-y-6 max-w-[1200px] mx-auto">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Heat Transfer & Exchanger Design</h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              LMTD (with Bowman F_T shell-pass correction) and ε-NTU rating/sizing solver with axial temperature profiles.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() =>
                saveCalc(
                  'Heat Transfer',
                  `${hxMethod} Heat Exchanger (${hxArr})`,
                  { mHot: hxMHot, tHotIn: hxTHIn, tHotOut: hxTHOut, U: hxU },
                  { heatDutyKW: Number(hxResult.heatDutyKW.toFixed(2)), requiredAreaM2: Number(hxResult.requiredAreaM2.toFixed(2)), lmtdK: Number(hxResult.lmtdK.toFixed(2)) },
                  { heatDutyKW: 'kW', requiredAreaM2: 'm²', lmtdK: 'K' },
                  hxResult.equations,
                  ['Steady-state adiabatic shell without ambient heat loss.']
                )
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium"
            >
              <Save className="w-3.5 h-3.5" /> Save
            </button>
            <button
              onClick={() => onSendToMatlab('heat_exchanger', { U: hxU, tHotIn: hxTHIn, tHotOut: hxTHOut, tColdIn: hxTCIn, tColdOut: hxResult.tColdOutCalcC, mHot: hxMHot })}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
            >
              <Code2 className="w-3.5 h-3.5" /> MATLAB
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-slate-500 mb-1">Method</label>
                <select value={hxMethod} onChange={(e) => setHxMethod(e.target.value as any)} className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950">
                  <option value="LMTD">LMTD Sizing</option>
                  <option value="NTU">ε-NTU Rating</option>
                </select>
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Flow Type</label>
                <select value={hxArr} onChange={(e) => setHxArr(e.target.value as any)} className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950">
                  <option value="counter_current">Counter-Current</option>
                  <option value="co_current">Co-Current</option>
                  <option value="shell_tube_1_2">1-2 Shell & Tube</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <NumField label="Hot Flow (kg/s)" value={hxMHot} step={0.1} onChange={setHxMHot} />
              <NumField label="Cold Flow (kg/s)" value={hxMCold} step={0.1} onChange={setHxMCold} />
              <NumField label="Hot Cp (kJ/kg·K)" value={hxCpHot} step={0.1} onChange={setHxCpHot} />
              <NumField label="Cold Cp (kJ/kg·K)" value={hxCpCold} step={0.1} onChange={setHxCpCold} />
              <NumField label="Hot In (°C)" value={hxTHIn} onChange={setHxTHIn} />
              {hxMethod === 'LMTD' && <NumField label="Hot Out (°C)" value={hxTHOut} onChange={setHxTHOut} />}
              <NumField label="Cold In (°C)" value={hxTCIn} onChange={setHxTCIn} />
              <NumField label="Overall U (W/m²·K)" value={hxU} onChange={setHxU} />
              {hxMethod === 'NTU' && <NumField label="Area A (m²)" value={hxArea} onChange={setHxArea} />}
            </div>
            {!hxResult.valid && (
              <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300">
                {hxResult.errors.join(' ')}
              </div>
            )}
          </div>

          <div className="lg:col-span-2 space-y-4">
            {hxResult.valid && (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <MetricBox label="Heat Duty Q" value={hxResult.heatDutyKW.toFixed(2)} unit="kW" />
                  <MetricBox label="Required Area" value={hxResult.requiredAreaM2.toFixed(2)} unit="m²" />
                  <MetricBox label="LMTD / F_T" value={`${hxResult.lmtdK.toFixed(1)} K`} unit={`F=${hxResult.ftFactor.toFixed(2)}`} />
                  <MetricBox label="NTU / Effectiveness" value={hxResult.ntu.toFixed(2)} unit={`ε=${(hxResult.effectiveness * 100).toFixed(1)}%`} />
                </div>
                <ScientificLineChart
                  title="Heat Exchanger Axial Temperature Profile"
                  xLabel="Normalized Length (x/L)"
                  yLabel="Temperature (°C)"
                  isDark={isDark}
                  series={[
                    { name: 'Hot Stream', color: '#dc2626', data: hxResult.profilePoints.map((p) => ({ x: p.xNorm, y: p.tHot })) },
                    { name: 'Cold Stream', color: '#2563eb', dashed: true, data: hxResult.profilePoints.map((p) => ({ x: p.xNorm, y: p.tCold })) },
                  ]}
                />
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (activeWorkspace === 'fluid-mechanics') {
    return (
      <div className="space-y-6 max-w-[1200px] mx-auto">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Fluid Mechanics & Pipe Hydraulics</h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Reynolds regime classification, Haaland friction factor, Darcy-Weisbach pressure drop, Bernoulli head loss, and centrifugal pump shaft power.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() =>
                saveCalc(
                  'Fluid Mechanics',
                  'Pipe Hydraulics & Pump Power',
                  { massFlow: fmMass, diameter: fmDiam, length: fmLen },
                  { reynolds: Math.round(fmResult.reynoldsNumber), pressureDropKPa: Number(fmResult.pressureDropKPa.toFixed(2)), shaftPowerKW: Number(fmResult.shaftPowerKW.toFixed(2)) },
                  { reynolds: '-', pressureDropKPa: 'kPa', shaftPowerKW: 'kW' },
                  fmResult.equations,
                  ['Incompressible Newtonian isothermal pipe flow.']
                )
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium"
            >
              <Save className="w-3.5 h-3.5" /> Save
            </button>
            <button
              onClick={() => onSendToMatlab('fluid_flow', { massFlow: fmMass, diameter: fmDiam, length: fmLen })}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
            >
              <Code2 className="w-3.5 h-3.5" /> MATLAB
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 grid grid-cols-2 gap-2.5 text-xs">
            <NumField label="Mass Flow (kg/s)" value={fmMass} step={0.5} onChange={setFmMass} />
            <NumField label="Density (kg/m³)" value={fmRho} onChange={setFmRho} />
            <NumField label="Viscosity (Pa·s)" value={fmMu} step={0.0001} onChange={setFmMu} />
            <NumField label="Pipe ID (m)" value={fmDiam} step={0.01} onChange={setFmDiam} />
            <NumField label="Pipe Length (m)" value={fmLen} onChange={setFmLen} />
            <NumField label="Roughness (mm)" value={fmRough} step={0.005} onChange={setFmRough} />
            <NumField label="Elevation Δz (m)" value={fmElev} onChange={setFmElev} />
            <NumField label="Minor Loss ΣK" value={fmMinorK} onChange={setFmMinorK} />
            <NumField label="Pump η (0–1)" value={fmEta} step={0.05} onChange={setFmEta} />
          </div>

          <div className="lg:col-span-2 space-y-4">
            {fmResult.valid && (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <MetricBox label="Reynolds Number" value={Math.round(fmResult.reynoldsNumber).toLocaleString()} unit={fmResult.flowRegime} />
                  <MetricBox label="Fluid Velocity" value={fmResult.velocityMS.toFixed(2)} unit="m/s" />
                  <MetricBox label="Friction ΔP" value={fmResult.pressureDropKPa.toFixed(2)} unit="kPa" />
                  <MetricBox label="Pump Shaft Power" value={fmResult.shaftPowerKW.toFixed(2)} unit="kW" />
                </div>
                <ScientificLineChart
                  title="System Head Curve (Friction + Static Elevation)"
                  xLabel="Volumetric Flow Rate (m³/hr)"
                  yLabel="Total Required Head (m)"
                  isDark={isDark}
                  series={[{ name: 'System Head', color: '#2563eb', data: fmResult.pumpCurvePoints.map((p) => ({ x: p.flowM3Hr, y: p.systemHeadM })) }]}
                />
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (activeWorkspace === 'reaction-engineering') {
    return (
      <div className="space-y-6 max-w-[1200px] mx-auto">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Reaction Engineering & Kinetics</h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Arrhenius kinetics and reactor sizing for CSTR, PFR (numerical Simpson integration), and Batch reactors.
            </p>
          </div>
          <button
            onClick={() => onSendToMatlab('reactor_design', { k0: rxK0, ea: rxEa, tempC: rxTemp, ca0: rxCa0, fa0: rxFa0 })}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
          >
            <Code2 className="w-3.5 h-3.5" /> MATLAB Script
          </button>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 text-xs">
            <select value={rxType} onChange={(e) => setRxType(e.target.value as any)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950">
              <option value="PFR">Plug Flow Reactor (PFR)</option>
              <option value="CSTR">Continuous Stirred Tank (CSTR)</option>
              <option value="Batch">Isothermal Batch Reactor</option>
            </select>
            <div className="grid grid-cols-2 gap-2">
              <NumField label="Reaction Order n" value={rxOrder} step={1} onChange={setRxOrder} />
              <NumField label="Temp (°C)" value={rxTemp} onChange={setRxTemp} />
              <NumField label="k0 (pre-exp)" value={rxK0} onChange={setRxK0} />
              <NumField label="Ea (J/mol)" value={rxEa} onChange={setRxEa} />
              <NumField label="CA0 (mol/L)" value={rxCa0} step={0.1} onChange={setRxCa0} />
              <NumField label="FA0 (mol/s)" value={rxFa0} step={0.1} onChange={setRxFa0} />
              <NumField label="Target X (0–0.99)" value={rxX} step={0.05} onChange={setRxX} />
            </div>
          </div>
          <div className="lg:col-span-2 space-y-4">
            {rxResult.valid && (
              <>
                <div className="grid grid-cols-3 gap-4">
                  <MetricBox label="Rate Constant k(T)" value={rxResult.rateConstantK.toExponential(3)} unit="SI" />
                  <MetricBox label={`${rxType} Volume`} value={rxResult.reactorVolumeL.toFixed(2)} unit="L" />
                  <MetricBox label="Residence Time τ" value={rxResult.residenceTimeS.toFixed(2)} unit="s" />
                </div>
                <ScientificLineChart
                  title="Reactant Concentration vs. Fractional Conversion"
                  xLabel="Conversion X (-)"
                  yLabel="Concentration CA (mol/L)"
                  isDark={isDark}
                  series={[{ name: 'CA(X)', color: '#0891b2', data: rxResult.conversionProfile.map((p) => ({ x: p.xOrTau, y: p.ca })) }]}
                />
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (activeWorkspace === 'separation-processes' || activeWorkspace === 'mass-transfer') {
    return (
      <div className="space-y-6 max-w-[1200px] mx-auto">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              {activeWorkspace === 'mass-transfer' ? 'Mass Transfer & Stage Operations' : 'Separation Processes (Distillation & Equilibrium)'}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Fenske minimum stages, Underwood minimum reflux, Gilliland correlation, and McCabe-Thiele VLE operating diagram.
            </p>
          </div>
          <button
            onClick={() => onSendToMatlab('distillation', { alpha: distAlpha, xD: distXD, xW: distXW, refluxRatio: distR })}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
          >
            <Code2 className="w-3.5 h-3.5" /> MATLAB Script
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 grid grid-cols-2 gap-2.5 text-xs">
            <NumField label="Rel. Volatility α" value={distAlpha} step={0.1} onChange={setDistAlpha} />
            <NumField label="Feed zF" value={distZF} step={0.05} onChange={setDistZF} />
            <NumField label="Distillate xD" value={distXD} step={0.01} onChange={setDistXD} />
            <NumField label="Bottoms xW" value={distXW} step={0.01} onChange={setDistXW} />
            <NumField label="Reflux Ratio R" value={distR} step={0.1} onChange={setDistR} />
            <NumField label="Feed Quality q" value={distQ} step={0.1} onChange={setDistQ} />
            {!distResult.valid && (
              <div className="col-span-2 p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300">
                {distResult.errors.join(' ')}
              </div>
            )}
          </div>
          <div className="lg:col-span-2 space-y-4">
            {distResult.valid && (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <MetricBox label="Min Stages (Fenske)" value={distResult.nMinFenske.toFixed(1)} unit="stages" />
                  <MetricBox label="Min Reflux R_min" value={distResult.rMinUnderwood.toFixed(2)} unit="-" />
                  <MetricBox label="Theoretical Stages" value={String(distResult.theoreticalStages)} unit="stages" />
                  <MetricBox label="Optimum Feed Stage" value={String(distResult.feedStage)} unit="from top" />
                </div>
                <ScientificLineChart
                  title="McCabe-Thiele Equilibrium & Operating Diagram"
                  xLabel="Liquid Mole Fraction x"
                  yLabel="Vapor Mole Fraction y"
                  showDiagonal
                  isDark={isDark}
                  series={[
                    { name: 'VLE Equilibrium', color: '#2563eb', data: distResult.eqCurve.map((p) => ({ x: p.x, y: p.yEq })) },
                    { name: 'Operating Lines', color: '#dc2626', dashed: true, data: distResult.eqCurve.map((p) => ({ x: p.x, y: p.yOp })) },
                  ]}
                />
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (activeWorkspace === 'thermodynamics') {
    return (
      <div className="space-y-6 max-w-[1200px] mx-auto">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Thermodynamic Analysis</h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Peng-Robinson cubic Equation of State (compressibility Z, fugacity coefficient φ) and Antoine/Raoult binary T-x-y phase equilibrium.
            </p>
          </div>
          <button
            onClick={() => onSendToMatlab('thermo_vle', { pressureBar: thP })}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
          >
            <Code2 className="w-3.5 h-3.5" /> MATLAB Script
          </button>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 grid grid-cols-2 gap-2.5 text-xs">
            <NumField label="Pressure (bar)" value={thP} step={0.1} onChange={setThP} />
            <NumField label="Temperature (K)" value={thT} onChange={setThT} />
            <NumField label="Critical Tc (K)" value={thTc} onChange={setThTc} />
            <NumField label="Critical Pc (bar)" value={thPc} onChange={setThPc} />
            <NumField label="Acentric Factor ω" value={thOmega} step={0.01} onChange={setThOmega} />
          </div>
          <div className="lg:col-span-2 space-y-4">
            {thResult.valid && (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <MetricBox label="Ideal Molar Vol" value={thResult.idealGasMolarVolLmol.toFixed(3)} unit="L/mol" />
                  <MetricBox label="PR Real Gas Z" value={thResult.realGasZ.toFixed(4)} unit="-" />
                  <MetricBox label="Real Molar Vol" value={thResult.realGasMolarVolLmol.toFixed(3)} unit="L/mol" />
                  <MetricBox label="Fugacity Coeff φ" value={thResult.fugacityCoeff.toFixed(4)} unit="-" />
                </div>
                <ScientificLineChart
                  title="Binary T-x-y Phase Equilibrium (Benzene / Toluene Reference)"
                  xLabel="Benzene Mole Fraction (x₁ / y₁)"
                  yLabel="Temperature (°C)"
                  isDark={isDark}
                  series={[
                    { name: 'Bubble Point (x₁)', color: '#2563eb', data: thResult.vlePoints.map((p) => ({ x: p.x1, y: p.tempC })) },
                    { name: 'Dew Point (y₁)', color: '#0891b2', dashed: true, data: thResult.vlePoints.map((p) => ({ x: p.y1, y: p.tempC })) },
                  ]}
                />
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  // EQUIPMENT DESIGN WORKSPACE
  return (
    <div className="space-y-6 max-w-[1200px] mx-auto">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Preliminary Equipment Sizing</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Preliminary cylindrical vessel geometry and thin-wall hoop stress thickness estimation (ASME Sec VIII Div 1 screening formula; mechanical certification required).
        </p>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 grid grid-cols-2 gap-2.5 text-xs">
          <NumField label="Required Vol (m³)" value={eqVol} onChange={setEqVol} />
          <NumField label="L/D Ratio" value={eqLD} step={0.1} onChange={setEqLD} />
          <NumField label="Operating P (bar)" value={eqPressBar} step={0.5} onChange={setEqPressBar} />
          <NumField label="Allow Stress (MPa)" value={eqAllowStressMPa} onChange={setEqAllowStressMPa} />
          <NumField label="Weld Joint Eff E" value={eqJointEff} step={0.05} onChange={setEqJointEff} />
          <NumField label="Corr. Allow (mm)" value={eqCorrAllowMm} step={0.5} onChange={setEqCorrAllowMm} />
        </div>
        <div className="lg:col-span-2 space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <MetricBox label="Vessel Diameter" value={eqDiamM.toFixed(2)} unit="m" />
            <MetricBox label="Tangent Height/Len" value={eqHeightM.toFixed(2)} unit="m" />
            <MetricBox label="Design Pressure (+10%)" value={pDesignMPa.toFixed(3)} unit="MPa" />
            <MetricBox label="Est. Wall Thickness" value={reqThickMm.toFixed(2)} unit="mm" />
          </div>
          <MethodologyFooter
            equations={[
              'V = (pi * D^2 / 4) * L, where L = (L/D) * D',
              't = P_design * R / (S * E - 0.6 * P_design) + Corrosion Allowance',
            ]}
            assumptions={[
              'Cylindrical shell only; dished head thickness and wind/seismic loads require detailed ASME mechanical calculation.',
            ]}
          />
        </div>
      </div>
    </div>
  );
};

const NumField: React.FC<{ label: string; value: number; step?: number; onChange: (n: number) => void }> = ({
  label,
  value,
  step = 1,
  onChange,
}) => (
  <div>
    <label className="block text-slate-500 dark:text-slate-400 mb-1 truncate">{label}</label>
    <input
      type="number"
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-xs"
    />
  </div>
);

const MetricBox: React.FC<{ label: string; value: string; unit: string }> = ({ label, value, unit }) => (
  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
    <div className="text-xs text-slate-500 dark:text-slate-400 truncate">{label}</div>
    <div className="mt-1 flex items-baseline gap-1.5">
      <span className="text-xl font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">{value}</span>
      <span className="text-xs font-mono text-slate-400">{unit}</span>
    </div>
  </div>
);

const MethodologyFooter: React.FC<{ equations: string[]; assumptions: string[] }> = ({ equations, assumptions }) => (
  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/60 p-4 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
    <div>
      <div className="flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
        <Calculator className="w-3.5 h-3.5 text-blue-600 dark:text-cyan-400" />
        Governing Equations
      </div>
      <ul className="space-y-1 font-mono text-[11px] text-slate-600 dark:text-slate-400">
        {equations.map((eq, i) => (
          <li key={i}>{eq}</li>
        ))}
      </ul>
    </div>
    <div>
      <div className="font-semibold text-slate-800 dark:text-slate-200 mb-1.5">Engineering Basis & Assumptions</div>
      <ul className="list-disc pl-4 space-y-1 text-slate-600 dark:text-slate-400">
        {assumptions.map((a, i) => (
          <li key={i}>{a}</li>
        ))}
      </ul>
    </div>
  </div>
);
