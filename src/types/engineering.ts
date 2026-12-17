export type WorkspaceId =
  | 'dashboard'
  | 'ai-designer'
  | 'pid-studio'
  | 'process-library'
  | 'mass-balance'
  | 'energy-balance'
  | 'equipment-design'
  | 'thermodynamics'
  | 'heat-transfer'
  | 'fluid-mechanics'
  | 'separation-processes'
  | 'mass-transfer'
  | 'reaction-engineering'
  | 'process-data'
  | 'matlab-generator'
  | 'graphs'
  | 'reports'
  | 'settings';

export type DiagramViewMode = 'block' | 'pfd' | 'pid';

export type OriginClassification =
  | 'user_specified'
  | 'library_retrieved'
  | 'ai_inferred'
  | 'calculated'
  | 'unverified'
  | 'requires_review';

export type EquipmentType =
  | 'storage_tank'
  | 'mixing_tank'
  | 'reactor'
  | 'heat_exchanger'
  | 'distillation_column'
  | 'absorption_column'
  | 'stripping_column'
  | 'pump'
  | 'compressor'
  | 'blower'
  | 'filter'
  | 'separator'
  | 'flash_drum'
  | 'evaporator'
  | 'crystallizer'
  | 'dryer'
  | 'boiler'
  | 'condenser'
  | 'cooling_tower'
  | 'generic_unit';

export type LineType =
  | 'process'
  | 'utility'
  | 'steam'
  | 'cooling_water'
  | 'gas'
  | 'liquid'
  | 'drain'
  | 'vent'
  | 'bypass'
  | 'signal';

export type InstrumentType =
  | 'FT'
  | 'FI'
  | 'FIC'
  | 'PT'
  | 'PI'
  | 'PIC'
  | 'TT'
  | 'TI'
  | 'TIC'
  | 'LT'
  | 'LI'
  | 'LIC'
  | 'AT'
  | 'AIC'
  | 'PSV'
  | 'PRD';

export type ValveType =
  | 'FCV'
  | 'TCV'
  | 'PCV'
  | 'LCV'
  | 'manual_valve'
  | 'check_valve'
  | 'isolation_valve'
  | 'safety_valve';

export interface EquipmentProperties {
  temperature?: string;
  pressure?: string;
  capacity?: string;
  material?: string;
  duty?: string;
  dimensions?: string;
  [key: string]: string | number | undefined;
}

export interface EquipmentNode {
  id: string;
  tag: string;
  name: string;
  type: EquipmentType;
  stage?: string;
  description: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation?: number;
  properties: EquipmentProperties;
  origin: OriginClassification;
  rationale?: string;
}

export interface StreamProperties {
  phase: 'liquid' | 'vapor' | 'two_phase' | 'solid_slurry' | 'gas' | 'unknown';
  temperature?: string;
  pressure?: string;
  mass_flow?: string;
  molar_flow?: string;
  composition?: string;
}

export interface ProcessStream {
  id: string;
  name: string;
  source: string; // Equipment ID or 'FEED:<label>'
  destination: string; // Equipment ID or 'PRODUCT:<label>'
  lineType: LineType;
  properties: StreamProperties;
  valves?: string[]; // Valve IDs placed inline on this stream
  origin: OriginClassification;
  rationale?: string;
  waypoints?: Array<{ x: number; y: number }>;
}

export interface InstrumentItem {
  id: string;
  tag: string; // e.g., TIC-101, FT-102, PSV-101
  type: InstrumentType;
  name: string;
  location: 'field' | 'panel' | 'shared_display' | 'safety_interlock';
  attachedTo: string; // Equipment ID or Stream ID
  x: number;
  y: number;
  measuredVariable: string;
  setpoint?: string;
  origin: OriginClassification;
  rationale: string;
}

export interface ValveItem {
  id: string;
  tag: string;
  type: ValveType;
  streamId: string;
  x?: number;
  y?: number;
  failPosition?: 'FC' | 'FO' | 'FL' | 'N/A';
  origin: OriginClassification;
}

export interface ControlLoop {
  id: string;
  loopNumber: string;
  controlledVariable: string;
  sensorTag: string;
  controllerTag: string;
  finalElementTag: string; // Control valve or VFD pump
  strategy: string;
  rationale: string;
  origin: OriginClassification;
}

export interface SafetyDevice {
  id: string;
  tag: string;
  type: 'PSV' | 'PRD' | 'rupture_disc' | 'interlock' | 'flare_header';
  protectedEquipment: string;
  setPressure?: string;
  preliminaryNote: string;
  origin: OriginClassification;
}

export interface EngineeringDecision {
  topic: string;
  selectedOption: string;
  alternatives: string[];
  rationale: string;
  references: string[];
  origin: OriginClassification;
}

export interface ValidationIssue {
  id: string;
  category: 'structural' | 'process' | 'instrumentation' | 'engineering_review';
  severity: 'error' | 'warning' | 'info';
  message: string;
  affectedIds: string[];
  recommendation: string;
}

export interface ProcessUnitStage {
  id: string;
  name: string;
  sequenceOrder: number;
  description: string;
  equipmentTags: string[];
}

export interface ProcessModel {
  schemaVersion: string;
  project: {
    name: string;
    description: string;
    operationMode: 'continuous' | 'batch' | 'semi-batch' | 'unspecified';
    generationMode: 'autonomous' | 'knowledge_assisted' | 'data_driven' | 'manual';
    preliminaryStatus: 'preliminary_requires_engineering_review';
  };
  process_units: ProcessUnitStage[];
  equipment: EquipmentNode[];
  streams: ProcessStream[];
  instruments: InstrumentItem[];
  valves: ValveItem[];
  control_loops: ControlLoop[];
  safety_devices: SafetyDevice[];
  decisions: EngineeringDecision[];
  assumptions: string[];
  missing_information: string[];
  warnings: string[];
  clarification_questions: string[];
  validation_results: ValidationIssue[];
}

export interface LibraryComponent {
  id: string;
  name: string;
  category:
    | 'equipment'
    | 'instrumentation'
    | 'valve'
    | 'pipeline'
    | 'unit_operation'
    | 'thermodynamic_model'
    | 'material_property';
  subType: string;
  defaultTagPrefix: string;
  description: string;
  parameters: string[];
  supportedConnections: string[];
  equations: string[];
  referenceNotes: string;
  source: string;
  isCustom?: boolean;
}

export interface ProcessTemplateRef {
  id: string;
  name: string;
  category: string;
  summary: string;
  unitOperations: string[];
  keyEquipment: string[];
  keyStreams: string[];
  referenceBasis: string;
  model: ProcessModel;
}

export interface CalculationRecord {
  id: string;
  module: string;
  title: string;
  timestamp: string;
  inputs: Record<string, string | number | boolean>;
  outputs: Record<string, string | number>;
  units: Record<string, string>;
  assumptions: string[];
  equations: string[];
  status: 'verified_deterministic' | 'warning_missing_data';
}

export interface ProcessDataset {
  id: string;
  name: string;
  sourceFormat: 'csv' | 'xlsx' | 'json' | 'manual';
  uploadedAt: string;
  headers: string[];
  rows: Array<Record<string, string | number>>;
  columnMapping: Record<string, string>;
}

export interface EngineeringProject {
  id: string;
  name: string;
  description: string;
  createdAt: string;
  updatedAt: string;
  processModel: ProcessModel | null;
  calculations: CalculationRecord[];
  datasets: ProcessDataset[];
  notes: string;
}

export interface AppSettings {
  aiModel: 'gemini-4-hydrogen' | 'gemini-3.5-flash-lite';
  tagConvention: 'ISA-5.1' | 'ISO-10628';
  unitSystem: 'SI' | 'Metric_Industrial' | 'US_Customary';
  gridSnap: boolean;
  showPreliminaryBanner: boolean;
}
