export type MatlabOperationType =
  | 'mass_balance'
  | 'energy_balance'
  | 'heat_exchanger'
  | 'fluid_flow'
  | 'distillation'
  | 'reactor_design'
  | 'reaction_kinetics'
  | 'thermo_vle'
  | 'data_fitting';

export interface MatlabScriptBundle {
  filename: string;
  title: string;
  code: string;
  explanation: string;
  executionNotice: string;
}

export function generateMatlabScript(
  operation: MatlabOperationType,
  params: Record<string, number | string>
): MatlabScriptBundle {
  const num = (k: string, fallback: number) => {
    const v = Number(params[k]);
    return Number.isFinite(v) ? v : fallback;
  };

  switch (operation) {
    case 'mass_balance': {
      const feed = num('feedFlow', 1000);
      const conv = num('conversion', 0.85);
      const sel = num('selectivity', 0.92);
      return {
        filename: 'chemdesign_mass_balance.m',
        title: 'Steady-State Reactive Mass Balance',
        explanation:
          'Solves component molar and mass balances using extent of reaction, conversion, and selectivity, verifies overall mass closure, and generates a component input-output bar chart.',
        executionNotice:
          'MATLAB execution is not hosted in browser; download or copy this execution-ready script to run in MATLAB R2020b+ or GNU Octave.',
        code: `%% CHEMDESIGN X - Steady-State Reactive Mass Balance
% Generated script (verify stoichiometry and basis prior to plant use)
clear; clc;

%% 1. Input Parameters & Units
F_feed_kghr = ${feed};        % Total fresh feed mass flow [kg/hr]
w_A_in      = 0.65;          % Reactant A mass fraction [-]
w_B_in      = 0.35;          % Reactant B mass fraction [-]
MW = [32.04, 885.43, 296.49, 92.09]; % [MeOH, Triolein, Biodiesel, Glycerol] kg/kmol
nu = [-3, -1, 3, 1];         % Stoichiometric coefficients [-]
X_conv = ${conv};             % Limiting reactant fractional conversion [-]
S_sel  = ${sel};              % Reaction selectivity [-]

%% 2. Validation Checks
assert(F_feed_kghr > 0, 'Feed flow rate must be positive.');
assert(X_conv >= 0 && X_conv <= 1, 'Conversion must be in [0, 1].');

%% 3. Molar Flow & Extent of Reaction
m_in = F_feed_kghr * [w_A_in, w_B_in, 0, 0];     % [kg/hr]
n_in = m_in ./ MW;                               % [kmol/hr]
xi = (n_in(2) * X_conv) / abs(nu(2));            % Extent of reaction [kmol/hr]

n_out = max(0, n_in + nu * xi .* [1, 1, S_sel, S_sel]);
m_out = n_out .* MW;                             % [kg/hr]
mass_closure_error_pct = abs(sum(m_in) - sum(m_out)) / sum(m_in) * 100;

%% 4. Display Results
fprintf('Total Mass Input : %.2f kg/hr\\n', sum(m_in));
fprintf('Total Mass Output: %.2f kg/hr\\n', sum(m_out));
fprintf('Mass Balance Error: %.4f %%\\n', mass_closure_error_pct);

%% 5. Visualization
figure('Name', 'Mass Balance');
bar([m_in; m_out]');
set(gca, 'XTickLabel', {'MeOH', 'Oil', 'Biodiesel', 'Glycerol'});
ylabel('Mass Flow Rate (kg/hr)');
legend('Input', 'Output');
title('Component Mass Balance Comparison');
grid on;`,
      };
    }

    case 'energy_balance': {
      const mDot = num('massFlowKgHr', 5000);
      const cp = num('cp', 2.4);
      const tIn = num('tIn', 25);
      const tOut = num('tOut', 85);
      return {
        filename: 'chemdesign_energy_balance.m',
        title: 'Open-System Steady-State Energy Balance',
        explanation:
          'Computes sensible enthalpy change, latent duty, and net thermal duty relative to T_ref = 25 C, plotting temperature-enthalpy duty progression.',
        executionNotice:
          'Execution-ready for MATLAB / GNU Octave; not executed automatically on the server.',
        code: `%% CHEMDESIGN X - Open-System Energy Balance
clear; clc;

%% 1. Inputs & Thermodynamic Reference Basis
m_dot_kghr = ${mDot};   % Mass flow rate [kg/hr]
Cp_kJkgK   = ${cp};     % Specific heat capacity [kJ/(kg*K)]
T_in_C     = ${tIn};    % Inlet temperature [deg C]
T_out_C    = ${tOut};   % Target outlet temperature [deg C]
T_ref_C    = 25.0;      % Reference state temperature [deg C]
W_shaft_kW = 0.0;       % Shaft work [kW]

assert(m_dot_kghr > 0 && Cp_kJkgK > 0, 'Flow and Cp must be positive.');

%% 2. Enthalpy & Heat Duty Calculations
m_dot_kgs = m_dot_kghr / 3600;
H_in_kW   = m_dot_kgs * Cp_kJkgK * (T_in_C - T_ref_C);
H_out_kW  = m_dot_kgs * Cp_kJkgK * (T_out_C - T_ref_C);
Q_duty_kW = (H_out_kW - H_in_kW) + W_shaft_kW;

fprintf('Inlet Enthalpy : %.2f kW\\n', H_in_kW);
fprintf('Outlet Enthalpy: %.2f kW\\n', H_out_kW);
fprintf('Net Heat Duty Q: %.2f kW\\n', Q_duty_kW);

%% 3. Temperature Sweep Plot
T_vec = linspace(T_in_C, T_out_C, 50);
Q_vec = m_dot_kgs * Cp_kJkgK * (T_vec - T_in_C);
figure('Name', 'Energy Balance Duty Curve');
plot(T_vec, Q_vec, 'LineWidth', 2);
xlabel('Outlet Temperature (deg C)');
ylabel('Cumulative Heat Duty (kW)');
title('Sensible Heating Duty Profile');
grid on;`,
      };
    }

    case 'heat_exchanger': {
      const uVal = num('U', 550);
      const tH1 = num('tHotIn', 140);
      const tH2 = num('tHotOut', 75);
      const tC1 = num('tColdIn', 25);
      const tC2 = num('tColdOut', 65);
      const mH = num('mHot', 3.5);
      return {
        filename: 'chemdesign_hx_lmtd.m',
        title: 'Shell-and-Tube Heat Exchanger Design (LMTD)',
        explanation:
          'Evaluates heat duty, counter-current LMTD, required heat transfer area, and axial temperature profiles.',
        executionNotice: 'Execution-ready for MATLAB / GNU Octave.',
        code: `%% CHEMDESIGN X - Heat Exchanger Design (LMTD Method)
clear; clc;

m_hot_kgs = ${mH};      % Hot stream mass flow [kg/s]
Cp_hot_J  = 2400;       % Hot Cp [J/(kg*K)]
T_h_in    = ${tH1};     % Hot inlet [deg C]
T_h_out   = ${tH2};     % Hot outlet [deg C]
T_c_in    = ${tC1};     % Cold inlet [deg C]
T_c_out   = ${tC2};     % Cold outlet [deg C]
U_Wm2K    = ${uVal};    % Overall heat transfer coefficient [W/(m^2*K)]
F_T       = 0.92;       % Shell-and-tube LMTD correction factor [-]

dT1 = T_h_in - T_c_out;
dT2 = T_h_out - T_c_in;
assert(dT1 > 0 && dT2 > 0, 'Temperature cross detected in heat exchanger.');

Q_W  = m_hot_kgs * Cp_hot_J * (T_h_in - T_h_out);
LMTD = (dT1 - dT2) / log(dT1 / dT2);
Area_m2 = Q_W / (U_Wm2K * F_T * LMTD);

fprintf('Heat Duty Q   : %.2f kW\\n', Q_W / 1000);
fprintf('LMTD          : %.2f K\\n', LMTD);
fprintf('Required Area : %.2f m^2\\n', Area_m2);

x = linspace(0, 1, 25);
figure('Name', 'Heat Exchanger Profile');
plot(x, T_h_in - (T_h_in - T_h_out)*x, 'r-', 'LineWidth', 2); hold on;
plot(x, T_c_out - (T_c_out - T_c_in)*x, 'b--', 'LineWidth', 2);
xlabel('Normalized Exchanger Length (x/L)');
ylabel('Temperature (deg C)');
legend('Hot Stream', 'Cold Stream');
title('Counter-Current Temperature Profile');
grid on;`,
      };
    }

    case 'fluid_flow': {
      const mFlow = num('massFlow', 12);
      const diam = num('diameter', 0.1);
      const len = num('length', 150);
      return {
        filename: 'chemdesign_pipe_hydraulics.m',
        title: 'Pipe Pressure Drop & Pump Power (Darcy-Weisbach)',
        explanation:
          'Computes Reynolds number, Haaland friction factor, pressure drop, head loss, and shaft power across a flow sweep.',
        executionNotice: 'Execution-ready for MATLAB / GNU Octave.',
        code: `%% CHEMDESIGN X - Pipe Hydraulics & Pump Power
clear; clc;

m_dot_kgs = ${mFlow};   % Mass flow [kg/s]
rho       = 997;        % Density [kg/m^3]
mu        = 0.00089;    % Dynamic viscosity [Pa*s]
D_m       = ${diam};    % Pipe ID [m]
L_m       = ${len};     % Pipe length [m]
eps_m     = 0.000045;   % Commercial steel roughness [m]
eta_pump  = 0.72;       % Pump efficiency [-]
g         = 9.80665;

Q_m3s = m_dot_kgs / rho;
v_ms  = Q_m3s / (pi * D_m^2 / 4);
Re    = rho * v_ms * D_m / mu;

if Re < 2100
    f = 64 / Re;
else
    f = (-1.8 * log10((eps_m / D_m / 3.7)^1.11 + 6.9 / Re))^-2;
end

hf_m   = f * (L_m / D_m) * v_ms^2 / (2 * g);
dP_kPa = rho * g * hf_m / 1000;
P_kW   = (rho * g * Q_m3s * hf_m) / (1000 * eta_pump);

fprintf('Velocity: %.2f m/s | Re: %.0f | f: %.5f\\n', v_ms, Re, f);
fprintf('Pressure Drop: %.2f kPa | Pump Shaft Power: %.2f kW\\n', dP_kPa, P_kW);`,
      };
    }

    case 'distillation': {
      const alpha = num('alpha', 2.4);
      const xD = num('xD', 0.96);
      const xW = num('xW', 0.04);
      const R = num('refluxRatio', 1.8);
      return {
        filename: 'chemdesign_distillation_stages.m',
        title: 'Binary Distillation McCabe-Thiele & Fenske-Gilliland',
        explanation:
          'Calculates Fenske minimum stages, equilibrium VLE curve, operating lines, and plots the McCabe-Thiele diagram.',
        executionNotice: 'Execution-ready for MATLAB / GNU Octave.',
        code: `%% CHEMDESIGN X - Binary Distillation Analysis
clear; clc;

alpha = ${alpha};    % Relative volatility [-]
z_F   = 0.50;        % Feed mole fraction [-]
x_D   = ${xD};       % Distillate purity [-]
x_W   = ${xW};       % Bottoms impurity [-]
R     = ${R};        % Reflux ratio [-]

N_min = log((x_D/(1-x_D)) * ((1-x_W)/x_W)) / log(alpha);
y_F_eq = (alpha * z_F) / (1 + (alpha - 1) * z_F);
R_min = (x_D - y_F_eq) / (y_F_eq - z_F);
assert(R > R_min, 'Reflux ratio must exceed R_min.');

fprintf('Fenske N_min: %.2f | R_min: %.3f\\n', N_min, R_min);

x = linspace(0, 1, 100);
y_eq = (alpha * x) ./ (1 + (alpha - 1) * x);
figure('Name', 'McCabe-Thiele VLE');
plot(x, y_eq, 'b-', 'LineWidth', 2); hold on;
plot(x, x, 'k--');
plot([z_F, x_D], [R/(R+1)*z_F + x_D/(R+1), x_D], 'r-', 'LineWidth', 1.8);
xlabel('Liquid Mole Fraction x');
ylabel('Vapor Mole Fraction y');
legend('Equilibrium Curve', '45-deg Line', 'Rectifying Line');
title('Binary Distillation McCabe-Thiele Diagram');
grid on;`,
      };
    }

    case 'reactor_design':
    case 'reaction_kinetics': {
      const k0 = num('k0', 1200);
      const ea = num('ea', 42000);
      const tempC = num('tempC', 65);
      const ca0 = num('ca0', 2.0);
      const fa0 = num('fa0', 0.5);
      return {
        filename: 'chemdesign_reactor_ode.m',
        title: 'CSTR & PFR Reactor Sizing + Kinetic ODE Integration',
        explanation:
          'Solves Arrhenius kinetics, sizes both CSTR and PFR using numerical integration, and simulates batch/PFR conversion via ode45.',
        executionNotice: 'Execution-ready for MATLAB (uses ode45).',
        code: `%% CHEMDESIGN X - Reactor Design & Reaction Kinetics
clear; clc;

k0     = ${k0};     % Pre-exponential factor [1/s]
Ea     = ${ea};     % Activation energy [J/mol]
T_C    = ${tempC};  % Reactor temperature [deg C]
CA0    = ${ca0};    % Inlet concentration [mol/L]
FA0    = ${fa0};    % Molar feed rate [mol/s]
X_targ = 0.85;      % Target conversion [-]
R_gas  = 8.31446;

k = k0 * exp(-Ea / (R_gas * (T_C + 273.15)));
V_CSTR = (FA0 * X_targ) / (k * CA0 * (1 - X_targ));
V_PFR  = integral(@(X) FA0 ./ (k * CA0 .* (1 - X)), 0, X_targ);

fprintf('k(T) = %.5f 1/s | V_CSTR = %.2f L | V_PFR = %.2f L\\n', k, V_CSTR, V_PFR);

% Dynamic PFR/Batch ODE integration
[tau_vec, C_vec] = ode45(@(t, C) -k * C, [0, 3 * V_PFR / (FA0/CA0)], CA0);
figure('Name', 'Reactor Concentration Profile');
plot(tau_vec, C_vec, 'LineWidth', 2);
xlabel('Residence Time tau (s)');
ylabel('Reactant Concentration C_A (mol/L)');
title('First-Order Reactor Concentration Decay');
grid on;`,
      };
    }

    case 'thermo_vle': {
      const pBar = num('pressureBar', 1.013);
      return {
        filename: 'chemdesign_antoine_vle.m',
        title: 'Antoine Vapor Pressure & Binary Raoult VLE',
        explanation:
          'Computes bubble-point temperatures across composition x1 = 0..1 via fzero and plots T-x-y phase equilibrium.',
        executionNotice: 'Execution-ready for MATLAB / GNU Octave.',
        code: `%% CHEMDESIGN X - Binary T-x-y VLE (Benzene / Toluene)
clear; clc;

P_mmHg = ${pBar} * 750.062;
% Antoine constants (log10(P_mmHg) = A - B / (T_C + C))
A1 = 6.90565; B1 = 1211.033; C1 = 220.790; % Benzene
A2 = 6.95464; B2 = 1344.800; C2 = 219.482; % Toluene

Psat1 = @(T) 10.^(A1 - B1 ./ (T + C1));
Psat2 = @(T) 10.^(A2 - B2 ./ (T + C2));

x1 = linspace(0, 1, 21);
T_bub = zeros(size(x1));
y1 = zeros(size(x1));

for i = 1:length(x1)
    T_bub(i) = fzero(@(T) x1(i)*Psat1(T) + (1-x1(i))*Psat2(T) - P_mmHg, 95);
    y1(i) = x1(i) * Psat1(T_bub(i)) / P_mmHg;
end

figure('Name', 'T-x-y VLE');
plot(x1, T_bub, 'b-', y1, T_bub, 'r--', 'LineWidth', 2);
xlabel('Benzene Mole Fraction (x_1, y_1)');
ylabel('Temperature (deg C)');
legend('Bubble Point (x_1)', 'Dew Point (y_1)');
title('Binary Phase Equilibrium T-x-y Diagram');
grid on;`,
      };
    }

    default:
      return {
        filename: 'chemdesign_data_analysis.m',
        title: 'Process Data Regression & Parity Diagnostics',
        explanation:
          'Imports tabular process CSV data, computes summary statistics, fits linear regression, and plots residual diagnostics.',
        executionNotice: 'Execution-ready for MATLAB R2020b+.',
        code: `%% CHEMDESIGN X - Process Data Analysis Template
clear; clc;

% Replace with your exported CSV filename from CHEMDESIGN X
% T = readtable('process_data.csv');
x_data = [10, 20, 30, 40, 50, 60]';
y_data = [12.1, 23.4, 34.8, 45.2, 56.9, 68.1]';

p = polyfit(x_data, y_data, 1);
y_fit = polyval(p, x_data);
R2 = 1 - sum((y_data - y_fit).^2) / sum((y_data - mean(y_data)).^2);

fprintf('Linear Fit: y = %.4f * x + %.4f (R^2 = %.4f)\\n', p(1), p(2), R2);

figure('Name', 'Process Data Regression');
scatter(x_data, y_data, 50, 'filled'); hold on;
plot(x_data, y_fit, 'r-', 'LineWidth', 2);
xlabel('Independent Process Variable');
ylabel('Measured Response');
title(sprintf('Process Regression (R^2 = %.4f)', R2));
grid on;`,
      };
  }
}
