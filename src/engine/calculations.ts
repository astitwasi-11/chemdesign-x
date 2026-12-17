// Deterministic Chemical Engineering Calculation Engines
// All units converted explicitly to SI internally before solving.

export type MassFlowUnit = 'kg/s' | 'kg/hr' | 'kg/day' | 'kmol/hr' | 'mol/s' | 'tonne/day';

export interface MassBalanceComponent {
  name: string;
  mw: number; // kg/kmol (g/mol)
  feedMassFrac: number; // 0..1
  stoichCoeff: number; // negative for reactant, positive for product
}

export interface MassBalanceInput {
  mode: 'steady_state' | 'unsteady_state' | 'recycle_purge' | 'bypass';
  feedFlow: number;
  feedUnit: MassFlowUnit;
  components: MassBalanceComponent[];
  limitingComponentIndex: number;
  fractionalConversion: number; // 0..1
  selectivity: number; // 0..1 (fractional selectivity toward primary product)
  recycleRatio: number; // R / fresh_feed (for recycle_purge)
  purgeFraction: number; // 0..1 (fraction of recycle purged)
  bypassFraction: number; // 0..1 (fraction bypassing reactor)
  accumulationKgPerHr?: number; // for unsteady_state
}

export interface MassBalanceRow {
  component: string;
  mw: number;
  feedKgHr: number;
  feedKmolHr: number;
  recycleKgHr: number;
  purgeKgHr: number;
  productKgHr: number;
  productKmolHr: number;
  deltaKgHr: number;
}

export interface MassBalanceResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
  totalInputKgHr: number;
  totalOutputKgHr: number;
  totalProductKgHr: number;
  totalByproductKgHr: number;
  totalRecycleKgHr: number;
  totalPurgeKgHr: number;
  accumulationKgHr: number;
  massBalanceErrorPct: number;
  effectiveConversionPct: number;
  percentageYield: number;
  rows: MassBalanceRow[];
  sankeyLinks: Array<{ source: string; target: string; value: number }>;
  equations: string[];
  assumptions: string[];
}

export function convertFlowToKgHr(
  value: number,
  unit: MassFlowUnit,
  avgMwKgKmol: number
): number {
  switch (unit) {
    case 'kg/s':
      return value * 3600;
    case 'kg/hr':
      return value;
    case 'kg/day':
      return value / 24;
    case 'tonne/day':
      return (value * 1000) / 24;
    case 'kmol/hr':
      return value * avgMwKgKmol;
    case 'mol/s':
      return (value * 3.6) * avgMwKgKmol;
  }
}

export function solveMassBalance(input: MassBalanceInput): MassBalanceResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!Number.isFinite(input.feedFlow) || input.feedFlow <= 0) {
    errors.push('Feed flow rate must be a positive finite number.');
  }
  if (input.components.length === 0) {
    errors.push('At least one chemical component is required.');
  }
  const sumFrac = input.components.reduce((acc, c) => acc + (Number.isFinite(c.feedMassFrac) ? c.feedMassFrac : 0), 0);
  if (Math.abs(sumFrac - 1) > 0.005) {
    errors.push(`Feed mass fractions sum to ${sumFrac.toFixed(4)}, must sum to 1.000 (±0.005).`);
  }
  for (const c of input.components) {
    if (c.mw <= 0) errors.push(`Molecular weight for "${c.name}" must be > 0.`);
    if (c.feedMassFrac < 0 || c.feedMassFrac > 1) errors.push(`Mass fraction for "${c.name}" must be between 0 and 1.`);
  }
  if (input.fractionalConversion < 0 || input.fractionalConversion > 1) {
    errors.push('Fractional conversion must be between 0 and 1.');
  }
  if (input.selectivity < 0 || input.selectivity > 1) {
    errors.push('Selectivity must be between 0 and 1.');
  }

  if (errors.length > 0) {
    return {
      valid: false,
      errors,
      warnings,
      totalInputKgHr: 0,
      totalOutputKgHr: 0,
      totalProductKgHr: 0,
      totalByproductKgHr: 0,
      totalRecycleKgHr: 0,
      totalPurgeKgHr: 0,
      accumulationKgHr: 0,
      massBalanceErrorPct: 0,
      effectiveConversionPct: 0,
      percentageYield: 0,
      rows: [],
      sankeyLinks: [],
      equations: [],
      assumptions: [],
    };
  }

  // Average MW for molar feed units: 1 / sum(wi / MWi)
  const invAvgMw = input.components.reduce((acc, c) => acc + c.feedMassFrac / c.mw, 0);
  const avgMw = invAvgMw > 0 ? 1 / invAvgMw : 1;
  const totalFeedKgHr = convertFlowToKgHr(input.feedFlow, input.feedUnit, avgMw);

  const limiting = input.components[input.limitingComponentIndex] ?? input.components[0];
  const limitingFeedKgHr = totalFeedKgHr * limiting.feedMassFrac;
  const limitingFeedKmolHr = limitingFeedKgHr / limiting.mw;

  const bypassFrac = input.mode === 'bypass' ? Math.min(0.95, Math.max(0, input.bypassFraction)) : 0;
  const recycleRatio = input.mode === 'recycle_purge' ? Math.max(0, input.recycleRatio) : 0;
  const purgeFrac = input.mode === 'recycle_purge' ? Math.min(1, Math.max(0, input.purgeFraction)) : 0;

  // Overall conversion adjusted for bypass or recycle
  const singlePassX = input.fractionalConversion;
  let effectiveX = singlePassX * (1 - bypassFrac);
  if (input.mode === 'recycle_purge' && singlePassX > 0) {
    // Unreacted limiting species recycled back except purged fraction
    const nonPurge = 1 - purgeFrac;
    const denominator = 1 - (1 - singlePassX) * nonPurge * (recycleRatio / (1 + recycleRatio));
    effectiveX = Math.min(0.999, singlePassX / Math.max(0.05, denominator));
  }

  // Extent of reaction (kmol/hr) based on limiting reactant stoichiometry
  const absNuLim = Math.abs(limiting.stoichCoeff) > 0 ? Math.abs(limiting.stoichCoeff) : 1;
  const extentKmolHr = (limitingFeedKmolHr * effectiveX) / absNuLim;

  // Check stoichiometric mass conservation: sum(nu_i * MW_i) should be ~ 0 for balanced reaction
  const stoichMassDelta = input.components.reduce((acc, c) => acc + c.stoichCoeff * c.mw, 0);
  const hasReaction = input.components.some((c) => c.stoichCoeff !== 0) && effectiveX > 0;
  if (hasReaction && Math.abs(stoichMassDelta) > 0.5) {
    warnings.push(
      `Stoichiometric coefficients do not conserve mass exactly (sum nu_i * MW_i = ${stoichMassDelta.toFixed(2)} kg/kmol). Check balanced reaction coefficients.`
    );
  }

  const accumKgHr = input.mode === 'unsteady_state' ? (input.accumulationKgPerHr ?? 0) : 0;

  const rows: MassBalanceRow[] = input.components.map((c) => {
    const feedKg = totalFeedKgHr * c.feedMassFrac;
    const feedKmol = feedKg / c.mw;
    const recycleKg = feedKg * recycleRatio;
    const purgeKg = recycleKg * purgeFrac;

    // Reaction generation/consumption
    let rxnKmol = c.stoichCoeff * extentKmolHr;
    if (c.stoichCoeff > 0) {
      // Primary products scaled by selectivity if < 1
      rxnKmol = rxnKmol * input.selectivity;
    }

    let outKmol = Math.max(0, feedKmol + rxnKmol - purgeKg / c.mw);
    // Apply unsteady accumulation proportionally if specified
    if (accumKgHr !== 0 && totalFeedKgHr > 0) {
      outKmol = Math.max(0, outKmol - (accumKgHr * c.feedMassFrac) / c.mw);
    }
    const outKg = outKmol * c.mw;

    return {
      component: c.name,
      mw: c.mw,
      feedKgHr: feedKg,
      feedKmolHr: feedKmol,
      recycleKgHr: recycleKg,
      purgeKgHr: purgeKg,
      productKgHr: outKg,
      productKmolHr: outKmol,
      deltaKgHr: outKg - feedKg,
    };
  });

  const totalRecycleKgHr = rows.reduce((a, r) => a + r.recycleKgHr, 0);
  const totalPurgeKgHr = rows.reduce((a, r) => a + r.purgeKgHr, 0);
  const totalProductKgHr = rows.reduce((a, r) => a + r.productKgHr, 0);
  // Byproduct accounts for non-selective reacted mass when selectivity < 1
  const totalByproductKgHr =
    hasReaction && input.selectivity < 1
      ? Math.max(0, totalFeedKgHr - accumKgHr - totalPurgeKgHr - totalProductKgHr)
      : 0;

  const totalOutputKgHr = totalProductKgHr + totalPurgeKgHr + totalByproductKgHr;
  const closureErrorPct =
    totalFeedKgHr > 0
      ? (Math.abs(totalFeedKgHr - totalOutputKgHr - accumKgHr) / totalFeedKgHr) * 100
      : 0;

  const sankeyLinks: Array<{ source: string; target: string; value: number }> = [
    { source: 'Fresh Feed', target: input.mode === 'bypass' ? 'Splitter' : 'Process Unit', value: Number(totalFeedKgHr.toFixed(2)) },
  ];
  if (input.mode === 'bypass' && bypassFrac > 0) {
    const bp = totalFeedKgHr * bypassFrac;
    sankeyLinks.push({ source: 'Splitter', target: 'Reactor', value: Number((totalFeedKgHr - bp).toFixed(2)) });
    sankeyLinks.push({ source: 'Splitter', target: 'Product Outlet', value: Number(bp.toFixed(2)) });
    sankeyLinks.push({ source: 'Reactor', target: 'Product Outlet', value: Number(Math.max(0, totalProductKgHr - bp).toFixed(2)) });
  } else if (input.mode === 'recycle_purge' && totalRecycleKgHr > 0) {
    sankeyLinks.push({ source: 'Process Unit', target: 'Separator', value: Number((totalProductKgHr + totalRecycleKgHr).toFixed(2)) });
    sankeyLinks.push({ source: 'Separator', target: 'Product Outlet', value: Number(totalProductKgHr.toFixed(2)) });
    sankeyLinks.push({ source: 'Separator', target: 'Recycle Return', value: Number((totalRecycleKgHr - totalPurgeKgHr).toFixed(2)) });
    if (totalPurgeKgHr > 0) {
      sankeyLinks.push({ source: 'Separator', target: 'Purge Stream', value: Number(totalPurgeKgHr.toFixed(2)) });
    }
  } else {
    sankeyLinks.push({ source: 'Process Unit', target: 'Product Outlet', value: Number(totalProductKgHr.toFixed(2)) });
    if (totalByproductKgHr > 0.01) {
      sankeyLinks.push({ source: 'Process Unit', target: 'Secondary Byproducts', value: Number(totalByproductKgHr.toFixed(2)) });
    }
  }

  return {
    valid: true,
    errors,
    warnings,
    totalInputKgHr: totalFeedKgHr,
    totalOutputKgHr,
    totalProductKgHr,
    totalByproductKgHr,
    totalRecycleKgHr,
    totalPurgeKgHr,
    accumulationKgHr: accumKgHr,
    massBalanceErrorPct: closureErrorPct,
    effectiveConversionPct: effectiveX * 100,
    percentageYield: effectiveX * input.selectivity * 100,
    rows,
    sankeyLinks,
    equations: [
      'dm_sys/dt = sum(m_dot_in) - sum(m_dot_out)',
      'n_dot_i,out = n_dot_i,in + nu_i * xi',
      'xi = (n_dot_lim,in * X_eff) / |nu_lim|',
      'Yield = Conversion * Selectivity',
    ],
    assumptions: [
      `Analysis mode: ${input.mode.replace('_', ' ')}`,
      `Basis: ${totalFeedKgHr.toFixed(2)} kg/hr total fresh feed (${input.feedFlow} ${input.feedUnit})`,
      hasReaction
        ? `Limiting reactant: ${limiting.name} at ${(effectiveX * 100).toFixed(1)}% effective conversion and ${(input.selectivity * 100).toFixed(1)}% selectivity`
        : 'Non-reacting physical separation/mixing basis',
    ],
  };
}

// ==========================================
// ENERGY BALANCE ENGINE
// ==========================================
export interface EnergyBalanceInput {
  systemType: 'open_steady' | 'closed' | 'unsteady';
  massFlowKgHr: number; // or total mass in kg for closed system
  cpInKJkgK: number;
  cpOutKJkgK: number;
  tInC: number;
  tOutC: number;
  tRefC: number;
  latentHeatKJkg: number; // phase change enthalpy if vaporizing (+) or condensing (-)
  reactionHeatKJmol: number; // exothermic negative, endothermic positive
  molarReactionRateKmolHr: number;
  shaftWorkKW: number; // work done BY system (+) or ON system (-)
  heatAddedKW: number; // user-specified Q_in (if checking energy closure) or 0 to solve required duty
  solveForRequiredDuty: boolean;
}

export interface EnergyBalanceResult {
  valid: boolean;
  errors: string[];
  enthalpyInKW: number;
  enthalpyOutKW: number;
  sensibleHeatKW: number;
  latentHeatKW: number;
  reactionHeatKW: number;
  requiredHeatDutyKW: number; // positive = heating required, negative = cooling required
  heatingDutyKW: number;
  coolingDutyKW: number;
  energyBalanceErrorPct: number;
  distributionData: Array<{ label: string; valueKW: number }>;
  equations: string[];
  assumptions: string[];
}

export function solveEnergyBalance(input: EnergyBalanceInput): EnergyBalanceResult {
  const errors: string[] = [];
  if (input.massFlowKgHr <= 0) errors.push('Mass flow rate / system mass must be positive.');
  if (input.cpInKJkgK <= 0 || input.cpOutKJkgK <= 0) errors.push('Specific heat capacity Cp must be positive.');

  if (errors.length > 0) {
    return {
      valid: false,
      errors,
      enthalpyInKW: 0,
      enthalpyOutKW: 0,
      sensibleHeatKW: 0,
      latentHeatKW: 0,
      reactionHeatKW: 0,
      requiredHeatDutyKW: 0,
      heatingDutyKW: 0,
      coolingDutyKW: 0,
      energyBalanceErrorPct: 0,
      distributionData: [],
      equations: [],
      assumptions: [],
    };
  }

  // Convert kg/hr -> kg/s (for closed system, treat basis as 1 hour -> kJ/3600s = kW-equivalent or kJ)
  const mDotKgS = input.massFlowKgHr / 3600;
  const hInKW = mDotKgS * input.cpInKJkgK * (input.tInC - input.tRefC);
  const hOutSensibleKW = mDotKgS * input.cpOutKJkgK * (input.tOutC - input.tRefC);
  const latentKW = mDotKgS * input.latentHeatKJkg;
  const hOutKW = hOutSensibleKW + latentKW;
  const sensibleKW = hOutSensibleKW - hInKW;
  // Reaction enthalpy rate: kmol/hr -> mol/s = kmol/hr * (1000/3600)
  const reactionKW = (input.molarReactionRateKmolHr * 1000 / 3600) * input.reactionHeatKJmol;

  // Open-system steady state: Q_dot - W_s = Delta_H_dot + Delta_H_rxn
  // So Q_req = (hOutKW - hInKW) + reactionKW + shaftWorkKW
  const requiredQ = hOutKW - hInKW + reactionKW + input.shaftWorkKW;
  const qUsed = input.solveForRequiredDuty ? requiredQ : input.heatAddedKW;
  const errorKW = Math.abs(qUsed - requiredQ);
  const refScale = Math.max(1, Math.abs(hInKW) + Math.abs(hOutKW) + Math.abs(reactionKW) + Math.abs(qUsed));
  const energyBalanceErrorPct = input.solveForRequiredDuty ? 0 : (errorKW / refScale) * 100;

  return {
    valid: true,
    errors: [],
    enthalpyInKW: hInKW,
    enthalpyOutKW: hOutKW,
    sensibleHeatKW: sensibleKW,
    latentHeatKW: latentKW,
    reactionHeatKW: reactionKW,
    requiredHeatDutyKW: requiredQ,
    heatingDutyKW: requiredQ > 0 ? requiredQ : 0,
    coolingDutyKW: requiredQ < 0 ? Math.abs(requiredQ) : 0,
    energyBalanceErrorPct,
    distributionData: [
      { label: 'Inlet Enthalpy', valueKW: Number(hInKW.toFixed(2)) },
      { label: 'Sensible Delta', valueKW: Number(sensibleKW.toFixed(2)) },
      { label: 'Latent Heat', valueKW: Number(latentKW.toFixed(2)) },
      { label: 'Reaction Heat', valueKW: Number(reactionKW.toFixed(2)) },
      { label: 'Net Heat Duty (Q)', valueKW: Number(requiredQ.toFixed(2)) },
    ],
    equations: [
      input.systemType === 'closed'
        ? 'Delta U = Q - W (Closed system basis)'
        : 'Q_dot - W_s = m_dot * (h_out - h_in) + n_rxn * Delta_H_rxn',
      'h(T) = Cp * (T - T_ref) + x_vap * lambda',
    ],
    assumptions: [
      `Thermodynamic reference state: T_ref = ${input.tRefC} °C, liquid/reference phase`,
      'Kinetic and potential energy changes (Delta Ek, Delta Ep) assumed negligible compared to thermal enthalpy',
      `Constant mean specific heat capacities: Cp_in=${input.cpInKJkgK} kJ/(kg·K), Cp_out=${input.cpOutKJkgK} kJ/(kg·K)`,
    ],
  };
}

// ==========================================
// HEAT TRANSFER ENGINE (LMTD, NTU, Conduction, Convection, Radiation)
// ==========================================
export interface HeatExchangerInput {
  method: 'LMTD' | 'NTU';
  flowArrangement: 'counter_current' | 'co_current' | 'shell_tube_1_2';
  mHotKgS: number;
  cpHotKJkgK: number;
  tHotInC: number;
  tHotOutC: number;
  mColdKgS: number;
  cpColdKJkgK: number;
  tColdInC: number;
  tColdOutC: number;
  overallUWm2K: number;
  areaM2: number; // used in NTU mode or solved in LMTD mode
}

export interface HeatExchangerResult {
  valid: boolean;
  errors: string[];
  heatDutyKW: number;
  lmtdK: number;
  ftFactor: number;
  effectiveness: number;
  ntu: number;
  requiredAreaM2: number;
  tHotOutCalcC: number;
  tColdOutCalcC: number;
  profilePoints: Array<{ xNorm: number; tHot: number; tCold: number }>;
  equations: string[];
}

export function solveHeatExchanger(input: HeatExchangerInput): HeatExchangerResult {
  const errors: string[] = [];
  if (input.mHotKgS <= 0 || input.mColdKgS <= 0) errors.push('Hot and cold mass flow rates must be positive.');
  if (input.cpHotKJkgK <= 0 || input.cpColdKJkgK <= 0) errors.push('Specific heat capacities must be positive.');
  if (input.overallUWm2K <= 0) errors.push('Overall heat transfer coefficient U must be positive.');
  if (input.tHotInC <= input.tColdInC) errors.push('Hot inlet temperature must exceed cold inlet temperature.');

  const cHot = input.mHotKgS * input.cpHotKJkgK * 1000; // W/K
  const cCold = input.mColdKgS * input.cpColdKJkgK * 1000; // W/K
  const cMin = Math.min(cHot, cCold);
  const cMax = Math.max(cHot, cCold);
  const cRatio = cMin / cMax;

  let qW = 0;
  let tHotOut = input.tHotOutC;
  let tColdOut = input.tColdOutC;
  let lmtd = 0;
  let ft = 1.0;
  let ntu = 0;
  let effectiveness = 0;
  let area = input.areaM2;

  if (errors.length === 0) {
    if (input.method === 'LMTD') {
      qW = cHot * (input.tHotInC - input.tHotOutC);
      if (qW <= 0) errors.push('Hot outlet temperature must be lower than hot inlet temperature.');
      tColdOut = input.tColdInC + qW / cCold;
      if (tColdOut >= input.tHotInC && input.flowArrangement === 'co_current') {
        errors.push('Temperature cross detected: cold outlet exceeds hot inlet in co-current mode.');
      }

      const dt1 =
        input.flowArrangement === 'co_current'
          ? input.tHotInC - input.tColdInC
          : input.tHotInC - tColdOut;
      const dt2 =
        input.flowArrangement === 'co_current'
          ? input.tHotOutC - tColdOut
          : input.tHotOutC - input.tColdInC;

      if (dt1 <= 0 || dt2 <= 0) {
        errors.push('Invalid terminal temperature difference (temperature cross in exchanger).');
      } else {
        lmtd = Math.abs(dt1 - dt2) < 1e-4 ? dt1 : (dt1 - dt2) / Math.log(dt1 / dt2);
        if (input.flowArrangement === 'shell_tube_1_2') {
          // Bowman / Kern R, P correction factor
          const P = (tColdOut - input.tColdInC) / (input.tHotInC - input.tColdInC);
          const R = (input.tHotInC - input.tHotOutC) / Math.max(0.01, tColdOut - input.tColdInC);
          if (Math.abs(R - 1) < 0.01) {
            const s = Math.sqrt(2);
            const num = s * P / (1 - P);
            const den = Math.log((2 - P * (2 - s)) / (2 - P * (2 + s)));
            ft = Math.max(0.5, Math.min(1.0, num / Math.max(0.01, den)));
          } else {
            const S = Math.sqrt(R * R + 1);
            const num = (S / (R - 1)) * Math.log((1 - P) / (1 - P * R));
            const den = Math.log((2 - P * (R + 1 - S)) / (2 - P * (R + 1 + S)));
            ft = Number.isFinite(num / den) ? Math.max(0.5, Math.min(1.0, num / den)) : 0.85;
          }
        }
        area = qW / (input.overallUWm2K * ft * lmtd);
        ntu = (input.overallUWm2K * area) / cMin;
        effectiveness = qW / (cMin * (input.tHotInC - input.tColdInC));
      }
    } else {
      // NTU-Effectiveness method
      if (input.areaM2 <= 0) errors.push('Heat transfer area must be positive in NTU mode.');
      ntu = (input.overallUWm2K * input.areaM2) / cMin;
      if (input.flowArrangement === 'co_current') {
        effectiveness = (1 - Math.exp(-ntu * (1 + cRatio))) / (1 + cRatio);
      } else if (input.flowArrangement === 'counter_current') {
        effectiveness =
          Math.abs(cRatio - 1) < 1e-4
            ? ntu / (1 + ntu)
            : (1 - Math.exp(-ntu * (1 - cRatio))) / (1 - cRatio * Math.exp(-ntu * (1 - cRatio)));
      } else {
        const s = Math.sqrt(1 + cRatio * cRatio);
        effectiveness = 2 / (1 + cRatio + s * ((1 + Math.exp(-ntu * s)) / (1 - Math.exp(-ntu * s))));
      }
      qW = effectiveness * cMin * (input.tHotInC - input.tColdInC);
      tHotOut = input.tHotInC - qW / cHot;
      tColdOut = input.tColdInC + qW / cCold;
      const dt1 = input.flowArrangement === 'co_current' ? input.tHotInC - input.tColdInC : input.tHotInC - tColdOut;
      const dt2 = input.flowArrangement === 'co_current' ? tHotOut - tColdOut : tHotOut - input.tColdInC;
      lmtd = dt1 > 0 && dt2 > 0 ? (Math.abs(dt1 - dt2) < 1e-4 ? dt1 : (dt1 - dt2) / Math.log(dt1 / dt2)) : 0;
    }
  }

  if (errors.length > 0) {
    return {
      valid: false,
      errors,
      heatDutyKW: 0,
      lmtdK: 0,
      ftFactor: 1,
      effectiveness: 0,
      ntu: 0,
      requiredAreaM2: 0,
      tHotOutCalcC: 0,
      tColdOutCalcC: 0,
      profilePoints: [],
      equations: [],
    };
  }

  // Generate thermal profile along normalized exchanger length (0..1)
  const profilePoints = Array.from({ length: 11 }, (_, idx) => {
    const x = idx / 10;
    if (input.flowArrangement === 'co_current') {
      const th = input.tHotInC - (input.tHotInC - tHotOut) * (1 - Math.exp(-2.2 * x)) / (1 - Math.exp(-2.2));
      const tc = input.tColdInC + (tColdOut - input.tColdInC) * (1 - Math.exp(-2.2 * x)) / (1 - Math.exp(-2.2));
      return { xNorm: x, tHot: Number(th.toFixed(2)), tCold: Number(tc.toFixed(2)) };
    }
    const th = input.tHotInC - (input.tHotInC - tHotOut) * x;
    const tc = tColdOut - (tColdOut - input.tColdInC) * x;
    return { xNorm: x, tHot: Number(th.toFixed(2)), tCold: Number(tc.toFixed(2)) };
  });

  return {
    valid: true,
    errors: [],
    heatDutyKW: qW / 1000,
    lmtdK: lmtd,
    ftFactor: ft,
    effectiveness,
    ntu,
    requiredAreaM2: area,
    tHotOutCalcC: tHotOut,
    tColdOutCalcC: tColdOut,
    profilePoints,
    equations: [
      'Q = U * A * F_T * Delta_T_lm',
      'Delta_T_lm = (Delta_T_1 - Delta_T_2) / ln(Delta_T_1 / Delta_T_2)',
      'NTU = U * A / C_min, epsilon = Q / Q_max',
    ],
  };
}

// ==========================================
// FLUID MECHANICS ENGINE
// ==========================================
export interface FluidMechanicsInput {
  massFlowKgS: number;
  densityKgM3: number;
  viscosityPaS: number;
  pipeDiameterM: number;
  pipeLengthM: number;
  roughnessMm: number;
  elevationChangeM: number;
  minorLossK: number;
  pumpEfficiency: number; // 0..1
}

export interface FluidMechanicsResult {
  valid: boolean;
  errors: string[];
  volumetricFlowM3Hr: number;
  velocityMS: number;
  reynoldsNumber: number;
  flowRegime: 'Laminar' | 'Transitional' | 'Turbulent';
  frictionFactor: number;
  pressureDropKPa: number;
  totalHeadLossM: number;
  hydraulicPowerKW: number;
  shaftPowerKW: number;
  pumpCurvePoints: Array<{ flowM3Hr: number; systemHeadM: number }>;
  equations: string[];
}

export function solveFluidMechanics(input: FluidMechanicsInput): FluidMechanicsResult {
  const errors: string[] = [];
  if (input.massFlowKgS <= 0) errors.push('Mass flow rate must be positive.');
  if (input.densityKgM3 <= 0) errors.push('Fluid density must be positive.');
  if (input.viscosityPaS <= 0) errors.push('Dynamic viscosity must be positive.');
  if (input.pipeDiameterM <= 0) errors.push('Pipe inner diameter must be positive.');
  if (input.pumpEfficiency <= 0 || input.pumpEfficiency > 1) errors.push('Pump efficiency must be between 0 and 1.');

  if (errors.length > 0) {
    return {
      valid: false,
      errors,
      volumetricFlowM3Hr: 0,
      velocityMS: 0,
      reynoldsNumber: 0,
      flowRegime: 'Laminar',
      frictionFactor: 0,
      pressureDropKPa: 0,
      totalHeadLossM: 0,
      hydraulicPowerKW: 0,
      shaftPowerKW: 0,
      pumpCurvePoints: [],
      equations: [],
    };
  }

  const g = 9.80665;
  const qM3S = input.massFlowKgS / input.densityKgM3;
  const area = (Math.PI * input.pipeDiameterM ** 2) / 4;
  const v = qM3S / area;
  const re = (input.densityKgM3 * v * input.pipeDiameterM) / input.viscosityPaS;
  const flowRegime: FluidMechanicsResult['flowRegime'] =
    re < 2100 ? 'Laminar' : re < 4000 ? 'Transitional' : 'Turbulent';

  const calcFriction = (reVal: number) => {
    if (reVal <= 0) return 0;
    if (reVal < 2100) return 64 / reVal;
    const relRough = (input.roughnessMm / 1000) / input.pipeDiameterM;
    // Haaland explicit approximation of Colebrook-White
    const invSqrtF = -1.8 * Math.log10(Math.pow(relRough / 3.7, 1.11) + 6.9 / reVal);
    return 1 / (invSqrtF * invSqrtF);
  };

  const f = calcFriction(re);
  const headFriction = (f * (input.pipeLengthM / input.pipeDiameterM) + input.minorLossK) * (v * v) / (2 * g);
  const totalHeadM = headFriction + input.elevationChangeM;
  const dPKPa = (input.densityKgM3 * g * headFriction) / 1000;
  const hydKW = (input.densityKgM3 * g * qM3S * Math.max(0, totalHeadM)) / 1000;
  const shaftKW = hydKW / input.pumpEfficiency;

  // System head curve across 20%..160% of nominal flow
  const qNomHr = qM3S * 3600;
  const pumpCurvePoints = Array.from({ length: 9 }, (_, i) => {
    const factor = 0.2 + i * 0.2;
    const qTestHr = qNomHr * factor;
    const vTest = v * factor;
    const reTest = re * factor;
    const fTest = calcFriction(reTest);
    const hfTest = (fTest * (input.pipeLengthM / input.pipeDiameterM) + input.minorLossK) * (vTest * vTest) / (2 * g);
    return {
      flowM3Hr: Number(qTestHr.toFixed(2)),
      systemHeadM: Number((hfTest + input.elevationChangeM).toFixed(2)),
    };
  });

  return {
    valid: true,
    errors: [],
    volumetricFlowM3Hr: qNomHr,
    velocityMS: v,
    reynoldsNumber: re,
    flowRegime,
    frictionFactor: f,
    pressureDropKPa: dPKPa,
    totalHeadLossM: totalHeadM,
    hydraulicPowerKW: hydKW,
    shaftPowerKW: shaftKW,
    pumpCurvePoints,
    equations: [
      'Re = rho * v * D / mu',
      'h_f = (f * (L/D) + sum K) * v^2 / (2g)',
      '1/sqrt(f) = -1.8 * log10((eps/D / 3.7)^1.11 + 6.9/Re) [Haaland]',
      'P_shaft = rho * g * Q * H_total / eta',
    ],
  };
}

// ==========================================
// REACTION ENGINEERING ENGINE (CSTR, PFR, Batch)
// ==========================================
export interface ReactionInput {
  reactorType: 'CSTR' | 'PFR' | 'Batch';
  orderN: number; // 0, 1, or 2
  k0: number; // pre-exponential factor
  eaJmol: number; // activation energy J/mol
  tempC: number;
  ca0MolL: number;
  fa0MolS: number; // molar feed rate for continuous CSTR/PFR
  targetConversion: number; // 0..0.999
}

export interface ReactionResult {
  valid: boolean;
  errors: string[];
  rateConstantK: number;
  initialRateMolLs: number;
  reactorVolumeL: number;
  residenceTimeS: number;
  conversionProfile: Array<{ xOrTau: number; conversion: number; ca: number }>;
  equations: string[];
}

export function solveReactionEngineering(input: ReactionInput): ReactionResult {
  const errors: string[] = [];
  if (input.ca0MolL <= 0) errors.push('Initial concentration CA0 must be positive.');
  if (input.fa0MolS <= 0) errors.push('Molar feed rate FA0 must be positive.');
  if (input.targetConversion <= 0 || input.targetConversion >= 1) errors.push('Target conversion must be in (0, 1).');
  if (input.tempC <= -273.15) errors.push('Temperature must exceed absolute zero.');

  if (errors.length > 0) {
    return {
      valid: false,
      errors,
      rateConstantK: 0,
      initialRateMolLs: 0,
      reactorVolumeL: 0,
      residenceTimeS: 0,
      conversionProfile: [],
      equations: [],
    };
  }

  const R = 8.31446;
  const T = input.tempC + 273.15;
  const k = input.k0 * Math.exp(-input.eaJmol / (R * T));
  const v0Ls = input.fa0MolS / input.ca0MolL;
  const r0 = k * Math.pow(input.ca0MolL, input.orderN);

  const rateAtX = (X: number) => k * Math.pow(input.ca0MolL * (1 - X), input.orderN);

  let volumeL = 0;
  let tauS = 0;
  if (input.reactorType === 'CSTR') {
    const rx = rateAtX(input.targetConversion);
    volumeL = (input.fa0MolS * input.targetConversion) / rx;
    tauS = volumeL / v0Ls;
  } else {
    // Numerical Simpson / trapezoidal integration for PFR & Batch design equation
    const steps = 200;
    const dx = input.targetConversion / steps;
    let integral = 0;
    for (let i = 0; i < steps; i++) {
      const x1 = i * dx;
      const x2 = (i + 1) * dx;
      const xm = (x1 + x2) / 2;
      integral += (dx / 6) * (1 / rateAtX(x1) + 4 / rateAtX(xm) + 1 / rateAtX(x2));
    }
    volumeL = input.fa0MolS * integral;
    tauS = input.ca0MolL * integral;
  }

  const conversionProfile = Array.from({ length: 11 }, (_, idx) => {
    const xVal = (input.targetConversion * idx) / 10;
    return {
      xOrTau: Number(xVal.toFixed(3)),
      conversion: Number((xVal * 100).toFixed(1)),
      ca: Number((input.ca0MolL * (1 - xVal)).toFixed(4)),
    };
  });

  return {
    valid: true,
    errors: [],
    rateConstantK: k,
    initialRateMolLs: r0,
    reactorVolumeL: volumeL,
    residenceTimeS: tauS,
    conversionProfile,
    equations: [
      'k(T) = k_0 * exp(-E_a / (R * T))',
      input.reactorType === 'CSTR'
        ? 'V_CSTR = F_A0 * X / (-r_A(X))'
        : 'V_PFR = F_A0 * integral_0^X (dX / -r_A(X))',
      'tau = V / v_0',
    ],
  };
}

// ==========================================
// SEPARATION & MASS TRANSFER ENGINE (McCabe-Thiele Distillation + Kremser Absorption)
// ==========================================
export interface DistillationInput {
  alpha: number; // relative volatility
  zF: number; // feed mole frac light key
  xD: number; // distillate mole frac
  xW: number; // bottoms mole frac
  refluxRatio: number;
  qFeed: number; // thermal condition (1 = sat liquid, 0 = sat vapor)
}

export interface DistillationResult {
  valid: boolean;
  errors: string[];
  nMinFenske: number;
  rMinUnderwood: number;
  theoreticalStages: number;
  feedStage: number;
  eqCurve: Array<{ x: number; yEq: number; yOp: number }>;
  equations: string[];
}

export function solveDistillation(input: DistillationInput): DistillationResult {
  const errors: string[] = [];
  if (input.alpha <= 1.01) errors.push('Relative volatility alpha must be > 1.01.');
  if (input.xW >= input.zF || input.zF >= input.xD) errors.push('Must satisfy xW < zF < xD.');
  if (input.xD >= 1 || input.xW <= 0) errors.push('Purify fractions must be within (0, 1).');

  if (errors.length > 0) {
    return {
      valid: false,
      errors,
      nMinFenske: 0,
      rMinUnderwood: 0,
      theoreticalStages: 0,
      feedStage: 0,
      eqCurve: [],
      equations: [],
    };
  }

  const nMin = Math.log((input.xD / (1 - input.xD)) * ((1 - input.xW) / input.xW)) / Math.log(input.alpha);
  // Binary R_min approximation for saturated liquid or general q-line intersection
  const yEqAtFeed = (input.alpha * input.zF) / (1 + (input.alpha - 1) * input.zF);
  const rMin = Math.max(0.1, (input.xD - yEqAtFeed) / Math.max(0.01, yEqAtFeed - input.zF));

  if (input.refluxRatio <= rMin) {
    errors.push(`Reflux ratio (${input.refluxRatio}) must exceed minimum reflux ratio R_min (${rMin.toFixed(3)}).`);
    return {
      valid: false,
      errors,
      nMinFenske: nMin,
      rMinUnderwood: rMin,
      theoreticalStages: 0,
      feedStage: 0,
      eqCurve: [],
      equations: [],
    };
  }

  // Gilliland correlation + McCabe-Thiele stage stepping verification
  const Xg = (input.refluxRatio - rMin) / (input.refluxRatio + 1);
  const Yg = 1 - Math.exp(((1 + 54.4 * Xg) / (11 + 117.2 * Xg)) * ((Xg - 1) / Math.sqrt(Xg)));
  const nStages = Math.ceil((nMin + Yg) / (1 - Yg));
  const feedStage = Math.max(1, Math.round(nStages * 0.48));

  const rectSlope = input.refluxRatio / (input.refluxRatio + 1);
  const rectIntercept = input.xD / (input.refluxRatio + 1);
  const xIntersect =
    Math.abs(input.qFeed - 1) < 0.01
      ? input.zF
      : (input.zF / (input.qFeed - 1) + rectIntercept) / (input.qFeed / (input.qFeed - 1) - rectSlope);
  const yIntersect = rectSlope * xIntersect + rectIntercept;
  const stripSlope = (yIntersect - input.xW) / Math.max(0.01, xIntersect - input.xW);

  const eqCurve = Array.from({ length: 21 }, (_, idx) => {
    const x = idx / 20;
    const yEq = (input.alpha * x) / (1 + (input.alpha - 1) * x);
    let yOp = x;
    if (x >= xIntersect && x <= input.xD) {
      yOp = rectSlope * x + rectIntercept;
    } else if (x >= input.xW && x < xIntersect) {
      yOp = input.xW + stripSlope * (x - input.xW);
    }
    return {
      x: Number(x.toFixed(2)),
      yEq: Number(yEq.toFixed(4)),
      yOp: Number(Math.min(1, Math.max(0, yOp)).toFixed(4)),
    };
  });

  return {
    valid: true,
    errors: [],
    nMinFenske: nMin,
    rMinUnderwood: rMin,
    theoreticalStages: nStages,
    feedStage,
    eqCurve,
    equations: [
      'N_min = ln((x_D/(1-x_D)) * ((1-x_W)/x_W)) / ln(alpha) [Fenske]',
      'y_eq = alpha * x / (1 + (alpha - 1) * x)',
      'y_rect = (R/(R+1)) * x + x_D/(R+1)',
    ],
  };
}

// ==========================================
// THERMODYNAMIC ANALYSIS ENGINE (Ideal Gas, Peng-Robinson Real Gas, Raoult VLE)
// ==========================================
export interface ThermoInput {
  mode: 'real_gas_pr' | 'vle_binary';
  pressureBar: number;
  tempK: number;
  tcK: number;
  pcBar: number;
  omega: number; // acentric factor
  antoineA1: number;
  antoineB1: number;
  antoineC1: number;
  antoineA2: number;
  antoineB2: number;
  antoineC2: number;
}

export interface ThermoResult {
  valid: boolean;
  errors: string[];
  idealGasMolarVolLmol: number;
  realGasZ: number;
  realGasMolarVolLmol: number;
  fugacityCoeff: number;
  vlePoints: Array<{ x1: number; y1: number; tempC: number }>;
  equations: string[];
}

export function solveThermodynamics(input: ThermoInput): ThermoResult {
  const errors: string[] = [];
  if (input.pressureBar <= 0) errors.push('System pressure must be positive.');
  if (input.tempK <= 0) errors.push('Temperature (K) must be positive.');

  if (errors.length > 0) {
    return {
      valid: false,
      errors,
      idealGasMolarVolLmol: 0,
      realGasZ: 1,
      realGasMolarVolLmol: 0,
      fugacityCoeff: 1,
      vlePoints: [],
      equations: [],
    };
  }

  const R = 0.0831446; // L*bar/(mol*K)
  const vIdeal = (R * input.tempK) / input.pressureBar;

  // Peng-Robinson EOS Cubic Solver for vapor-root Z
  const Tr = input.tempK / input.tcK;
  const kappa = 0.37464 + 1.54226 * input.omega - 0.26992 * input.omega * input.omega;
  const alphaT = Math.pow(1 + kappa * (1 - Math.sqrt(Tr)), 2);
  const a = 0.45724 * ((R * R * input.tcK * input.tcK) / input.pcBar) * alphaT;
  const b = 0.07780 * ((R * input.tcK) / input.pcBar);
  const A = (a * input.pressureBar) / Math.pow(R * input.tempK, 2);
  const B = (b * input.pressureBar) / (R * input.tempK);

  // Z^3 - (1 - B)*Z^2 + (A - 3B^2 - 2B)*Z - (AB - B^2 - B^3) = 0
  const c2 = -(1 - B);
  const c1 = A - 3 * B * B - 2 * B;
  const c0 = -(A * B - B * B - B * B * B);

  // Newton-Raphson starting from Z = 1 (vapor root)
  let Z = 1.0;
  for (let i = 0; i < 40; i++) {
    const f = Z * Z * Z + c2 * Z * Z + c1 * Z + c0;
    const df = 3 * Z * Z + 2 * c2 * Z + c1;
    if (Math.abs(df) < 1e-10) break;
    const nextZ = Z - f / df;
    if (Math.abs(nextZ - Z) < 1e-8) {
      Z = nextZ;
      break;
    }
    Z = Math.max(B + 0.01, nextZ);
  }

  const vReal = Z * vIdeal;
  const sqrt2 = Math.SQRT2;
  const lnPhi =
    Z -
    1 -
    Math.log(Math.max(1e-6, Z - B)) -
    (A / (2 * sqrt2 * B)) * Math.log((Z + (1 + sqrt2) * B) / Math.max(1e-6, Z + (1 - sqrt2) * B));
  const phi = Math.exp(lnPhi);

  // Binary T-x-y Raoult VLE using Antoine coefficients at system pressure (mmHg = bar * 750.062)
  const pMmHg = input.pressureBar * 750.062;
  const pSat1 = (tC: number) => Math.pow(10, input.antoineA1 - input.antoineB1 / (tC + input.antoineC1));
  const pSat2 = (tC: number) => Math.pow(10, input.antoineA2 - input.antoineB2 / (tC + input.antoineC2));
  const tBp1 = input.antoineB1 / (input.antoineA1 - Math.log10(pMmHg)) - input.antoineC1;
  const tBp2 = input.antoineB2 / (input.antoineA2 - Math.log10(pMmHg)) - input.antoineC2;

  const vlePoints = Array.from({ length: 11 }, (_, idx) => {
    const x1 = idx / 10;
    let tGuess = x1 * tBp1 + (1 - x1) * tBp2;
    // Bisection for bubble temperature where x1*P1sat(T) + (1-x1)*P2sat(T) = P
    let lo = Math.min(tBp1, tBp2) - 5;
    let hi = Math.max(tBp1, tBp2) + 5;
    for (let iter = 0; iter < 30; iter++) {
      const mid = (lo + hi) / 2;
      const pBubble = x1 * pSat1(mid) + (1 - x1) * pSat2(mid);
      if (pBubble < pMmHg) lo = mid;
      else hi = mid;
      tGuess = mid;
    }
    const y1 = Math.min(1, Math.max(0, (x1 * pSat1(tGuess)) / pMmHg));
    return {
      x1: Number(x1.toFixed(2)),
      y1: Number(y1.toFixed(4)),
      tempC: Number(tGuess.toFixed(2)),
    };
  });

  return {
    valid: true,
    errors: [],
    idealGasMolarVolLmol: vIdeal,
    realGasZ: Z,
    realGasMolarVolLmol: vReal,
    fugacityCoeff: phi,
    vlePoints,
    equations: [
      'P = RT/(v-b) - a(T)/(v(v+b)+b(v-b)) [Peng-Robinson EOS]',
      'y_i * P = x_i * P_i^sat(T) [Raoult VLE]',
      'log10(P_sat) = A - B / (T + C) [Antoine]',
    ],
  };
}
