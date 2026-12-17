import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import { ENGINEERING_LIBRARY } from './src/data/engineeringLibrary';
import { autoLayoutProcessModel, getDefaultDimensions, validateProcessModel } from './src/engine/pidValidator';
import {
  EngineeringProject,
  EquipmentType,
  LibraryComponent,
  ProcessModel,
} from './src/types/engineering';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.join(__dirname, '.data');
const STORE_FILE = path.join(DATA_DIR, 'chemdesign_store.json');

interface StoreData {
  projects: EngineeringProject[];
  customComponents: LibraryComponent[];
}

function ensureStore(): StoreData {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(STORE_FILE)) {
    const initial: StoreData = { projects: [], customComponents: [] };
    fs.writeFileSync(STORE_FILE, JSON.stringify(initial, null, 2), 'utf-8');
    return initial;
  }
  try {
    const raw = fs.readFileSync(STORE_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as StoreData;
    return {
      projects: Array.isArray(parsed.projects) ? parsed.projects : [],
      customComponents: Array.isArray(parsed.customComponents) ? parsed.customComponents : [],
    };
  } catch {
    return { projects: [], customComponents: [] };
  }
}

function saveStore(data: StoreData) {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(STORE_FILE, JSON.stringify(data, null, 2), 'utf-8');
}

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw Object.assign(
      new Error('Gemini API key is not configured. Check your Settings > Secrets panel.'),
      { status: 400 }
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

const VALID_EQUIPMENT_TYPES = new Set<EquipmentType>([
  'storage_tank',
  'mixing_tank',
  'reactor',
  'heat_exchanger',
  'distillation_column',
  'absorption_column',
  'stripping_column',
  'pump',
  'compressor',
  'blower',
  'filter',
  'separator',
  'flash_drum',
  'evaporator',
  'crystallizer',
  'dryer',
  'boiler',
  'condenser',
  'cooling_tower',
  'generic_unit',
]);

function normalizeProcessModel(raw: any, generationMode: ProcessModel['project']['generationMode']): ProcessModel {
  const equipmentRaw = Array.isArray(raw?.equipment) ? raw.equipment : [];
  const equipment = equipmentRaw.map((eq: any, idx: number) => {
    const type: EquipmentType = VALID_EQUIPMENT_TYPES.has(eq?.type) ? eq.type : 'generic_unit';
    const dims = getDefaultDimensions(type);
    return {
      id: String(eq?.id || `eq-${idx + 1}`),
      tag: String(eq?.tag || `U-${101 + idx}`),
      name: String(eq?.name || `Unit ${idx + 1}`),
      type,
      stage: eq?.stage ? String(eq.stage) : 'Process Unit',
      description: String(eq?.description || ''),
      x: typeof eq?.x === 'number' ? eq.x : 120 + idx * 180,
      y: typeof eq?.y === 'number' ? eq.y : 240,
      width: typeof eq?.width === 'number' ? eq.width : dims.width,
      height: typeof eq?.height === 'number' ? eq.height : dims.height,
      rotation: typeof eq?.rotation === 'number' ? eq.rotation : 0,
      properties: typeof eq?.properties === 'object' && eq.properties !== null ? eq.properties : {},
      origin: eq?.origin || 'ai_inferred',
      rationale: eq?.rationale ? String(eq.rationale) : undefined,
    };
  });

  const streamsRaw = Array.isArray(raw?.streams) ? raw.streams : [];
  const streams = streamsRaw.map((s: any, idx: number) => ({
    id: String(s?.id || `S-${101 + idx}`),
    name: String(s?.name || `Stream ${idx + 1}`),
    source: String(s?.source || 'FEED:Raw Material'),
    destination: String(s?.destination || 'PRODUCT:Outlet'),
    lineType: s?.lineType || 'process',
    properties: {
      phase: s?.properties?.phase || 'liquid',
      temperature: s?.properties?.temperature ? String(s.properties.temperature) : undefined,
      pressure: s?.properties?.pressure ? String(s.properties.pressure) : undefined,
      mass_flow: s?.properties?.mass_flow ? String(s.properties.mass_flow) : undefined,
      molar_flow: s?.properties?.molar_flow ? String(s.properties.molar_flow) : undefined,
      composition: s?.properties?.composition ? String(s.properties.composition) : undefined,
    },
    valves: Array.isArray(s?.valves) ? s.valves.map(String) : [],
    origin: s?.origin || 'ai_inferred',
    rationale: s?.rationale ? String(s.rationale) : undefined,
  }));

  const instrumentsRaw = Array.isArray(raw?.instruments) ? raw.instruments : [];
  const instruments = instrumentsRaw.map((inst: any, idx: number) => ({
    id: String(inst?.id || `inst-${idx + 1}`),
    tag: String(inst?.tag || `XI-${101 + idx}`),
    type: inst?.type || 'FI',
    name: String(inst?.name || 'Process Instrument'),
    location: inst?.location || 'field',
    attachedTo: String(inst?.attachedTo || ''),
    x: typeof inst?.x === 'number' ? inst.x : 140 + idx * 90,
    y: typeof inst?.y === 'number' ? inst.y : 120,
    measuredVariable: String(inst?.measuredVariable || 'Process Variable'),
    setpoint: inst?.setpoint ? String(inst.setpoint) : undefined,
    origin: inst?.origin || 'ai_inferred',
    rationale: String(inst?.rationale || 'Process monitoring and control.'),
  }));

  const valvesRaw = Array.isArray(raw?.valves) ? raw.valves : [];
  const valves = valvesRaw.map((v: any, idx: number) => ({
    id: String(v?.id || `v-${idx + 1}`),
    tag: String(v?.tag || `HV-${101 + idx}`),
    type: v?.type || 'manual_valve',
    streamId: String(v?.streamId || ''),
    failPosition: v?.failPosition || 'N/A',
    origin: v?.origin || 'ai_inferred',
  }));

  const control_loops = Array.isArray(raw?.control_loops)
    ? raw.control_loops.map((cl: any, idx: number) => ({
        id: String(cl?.id || `cl-${idx + 1}`),
        loopNumber: String(cl?.loopNumber || `${101 + idx}`),
        controlledVariable: String(cl?.controlledVariable || ''),
        sensorTag: String(cl?.sensorTag || ''),
        controllerTag: String(cl?.controllerTag || ''),
        finalElementTag: String(cl?.finalElementTag || ''),
        strategy: String(cl?.strategy || 'Feedback PID'),
        rationale: String(cl?.rationale || ''),
        origin: cl?.origin || 'ai_inferred',
      }))
    : [];

  const safety_devices = Array.isArray(raw?.safety_devices)
    ? raw.safety_devices.map((sd: any, idx: number) => ({
        id: String(sd?.id || `sd-${idx + 1}`),
        tag: String(sd?.tag || `PSV-${101 + idx}`),
        type: sd?.type || 'PSV',
        protectedEquipment: String(sd?.protectedEquipment || ''),
        setPressure: sd?.setPressure ? String(sd.setPressure) : undefined,
        preliminaryNote: String(sd?.preliminaryNote || 'Preliminary recommendation — requires certified relief sizing.'),
        origin: sd?.origin || 'requires_review',
      }))
    : [];

  const process_units = Array.isArray(raw?.process_units)
    ? raw.process_units.map((pu: any, idx: number) => ({
        id: String(pu?.id || `stage-${idx + 1}`),
        name: String(pu?.name || `Stage ${idx + 1}`),
        sequenceOrder: typeof pu?.sequenceOrder === 'number' ? pu.sequenceOrder : idx + 1,
        description: String(pu?.description || ''),
        equipmentTags: Array.isArray(pu?.equipmentTags) ? pu.equipmentTags.map(String) : [],
      }))
    : [];

  const model: ProcessModel = {
    schemaVersion: '1.0',
    project: {
      name: String(raw?.project?.name || 'Synthesized Chemical Process'),
      description: String(raw?.project?.description || ''),
      operationMode: raw?.project?.operationMode || 'continuous',
      generationMode,
      preliminaryStatus: 'preliminary_requires_engineering_review',
    },
    process_units,
    equipment,
    streams,
    instruments,
    valves,
    control_loops,
    safety_devices,
    decisions: Array.isArray(raw?.decisions) ? raw.decisions : [],
    assumptions: Array.isArray(raw?.assumptions) ? raw.assumptions.map(String) : [],
    missing_information: Array.isArray(raw?.missing_information) ? raw.missing_information.map(String) : [],
    warnings: Array.isArray(raw?.warnings) ? raw.warnings.map(String) : [],
    clarification_questions: Array.isArray(raw?.clarification_questions) ? raw.clarification_questions.map(String) : [],
    validation_results: [],
  };

  const laidOut = autoLayoutProcessModel(model);
  laidOut.validation_results = validateProcessModel(laidOut);
  return laidOut;
}

const PID_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    project: {
      type: 'object',
      properties: {
        name: { type: 'string' },
        description: { type: 'string' },
        operationMode: { type: 'string' },
      },
      required: ['name', 'description', 'operationMode'],
    },
    process_units: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          name: { type: 'string' },
          sequenceOrder: { type: 'integer' },
          description: { type: 'string' },
          equipmentTags: { type: 'array', items: { type: 'string' } },
        },
        required: ['id', 'name', 'sequenceOrder', 'description', 'equipmentTags'],
      },
    },
    equipment: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          tag: { type: 'string' },
          name: { type: 'string' },
          type: { type: 'string' },
          stage: { type: 'string' },
          description: { type: 'string' },
          properties: {
            type: 'object',
            properties: {
              temperature: { type: 'string' },
              pressure: { type: 'string' },
              capacity: { type: 'string' },
              material: { type: 'string' },
              duty: { type: 'string' },
            },
          },
          origin: { type: 'string' },
          rationale: { type: 'string' },
        },
        required: ['id', 'tag', 'name', 'type', 'stage', 'description', 'origin', 'rationale'],
      },
    },
    streams: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          name: { type: 'string' },
          source: { type: 'string' },
          destination: { type: 'string' },
          lineType: { type: 'string' },
          properties: {
            type: 'object',
            properties: {
              phase: { type: 'string' },
              temperature: { type: 'string' },
              pressure: { type: 'string' },
              mass_flow: { type: 'string' },
              composition: { type: 'string' },
            },
            required: ['phase'],
          },
          origin: { type: 'string' },
          rationale: { type: 'string' },
        },
        required: ['id', 'name', 'source', 'destination', 'lineType', 'properties', 'origin'],
      },
    },
    instruments: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          tag: { type: 'string' },
          type: { type: 'string' },
          name: { type: 'string' },
          location: { type: 'string' },
          attachedTo: { type: 'string' },
          measuredVariable: { type: 'string' },
          setpoint: { type: 'string' },
          origin: { type: 'string' },
          rationale: { type: 'string' },
        },
        required: ['id', 'tag', 'type', 'name', 'location', 'attachedTo', 'measuredVariable', 'origin', 'rationale'],
      },
    },
    valves: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          tag: { type: 'string' },
          type: { type: 'string' },
          streamId: { type: 'string' },
          failPosition: { type: 'string' },
          origin: { type: 'string' },
        },
        required: ['id', 'tag', 'type', 'streamId', 'origin'],
      },
    },
    control_loops: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          loopNumber: { type: 'string' },
          controlledVariable: { type: 'string' },
          sensorTag: { type: 'string' },
          controllerTag: { type: 'string' },
          finalElementTag: { type: 'string' },
          strategy: { type: 'string' },
          rationale: { type: 'string' },
          origin: { type: 'string' },
        },
        required: ['id', 'loopNumber', 'controlledVariable', 'sensorTag', 'controllerTag', 'finalElementTag', 'strategy', 'rationale', 'origin'],
      },
    },
    safety_devices: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          tag: { type: 'string' },
          type: { type: 'string' },
          protectedEquipment: { type: 'string' },
          setPressure: { type: 'string' },
          preliminaryNote: { type: 'string' },
          origin: { type: 'string' },
        },
        required: ['id', 'tag', 'type', 'protectedEquipment', 'preliminaryNote', 'origin'],
      },
    },
    decisions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          topic: { type: 'string' },
          selectedOption: { type: 'string' },
          alternatives: { type: 'array', items: { type: 'string' } },
          rationale: { type: 'string' },
          references: { type: 'array', items: { type: 'string' } },
          origin: { type: 'string' },
        },
        required: ['topic', 'selectedOption', 'alternatives', 'rationale', 'origin'],
      },
    },
    assumptions: { type: 'array', items: { type: 'string' } },
    missing_information: { type: 'array', items: { type: 'string' } },
    warnings: { type: 'array', items: { type: 'string' } },
    clarification_questions: { type: 'array', items: { type: 'string' } },
  },
  required: [
    'project',
    'process_units',
    'equipment',
    'streams',
    'instruments',
    'valves',
    'control_loops',
    'safety_devices',
    'decisions',
    'assumptions',
    'missing_information',
    'warnings',
    'clarification_questions',
  ],
};

function handleGeminiError(err: any, res: express.Response) {
  const msg = err?.message || 'AI request failed.';
  const status = err?.status || err?.statusCode || 500;
  if (status === 403 || msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID')) {
    return res.status(403).json({
      error: 'Gemini API authentication error. Please verify your API key in the Settings > Secrets panel.',
      details: msg,
    });
  }
  if (status === 429 || msg.includes('RESOURCE_EXHAUSTED')) {
    return res.status(429).json({
      error: 'API rate limit reached. Please wait a moment and retry, or verify your quota in Settings > Secrets.',
      details: msg,
    });
  }
  return res.status(typeof status === 'number' && status >= 400 && status < 600 ? status : 500).json({
    error: msg,
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '5mb' }));

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'chemdesign-x', timestamp: new Date().toISOString() });
  });

  // Project persistence
  app.get('/api/projects', (_req, res) => {
    const store = ensureStore();
    res.json({ projects: store.projects });
  });

  app.post('/api/projects', (req, res) => {
    const store = ensureStore();
    const project = req.body as EngineeringProject;
    if (!project || !project.id || !project.name) {
      return res.status(400).json({ error: 'Project id and name are required.' });
    }
    const idx = store.projects.findIndex((p) => p.id === project.id);
    if (idx >= 0) {
      store.projects[idx] = { ...project, updatedAt: new Date().toISOString() };
    } else {
      store.projects.unshift({
        ...project,
        createdAt: project.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
    }
    saveStore(store);
    res.json({ project: store.projects[idx >= 0 ? idx : 0] });
  });

  app.delete('/api/projects/:id', (req, res) => {
    const store = ensureStore();
    store.projects = store.projects.filter((p) => p.id !== req.params.id);
    saveStore(store);
    res.json({ deleted: true });
  });

  // Custom library components persistence
  app.get('/api/library/custom', (_req, res) => {
    const store = ensureStore();
    res.json({ components: store.customComponents });
  });

  app.post('/api/library/custom', (req, res) => {
    const store = ensureStore();
    const comp = req.body as LibraryComponent;
    if (!comp || !comp.id || !comp.name) {
      return res.status(400).json({ error: 'Component id and name are required.' });
    }
    store.customComponents.push({ ...comp, isCustom: true });
    saveStore(store);
    res.json({ component: comp });
  });

  // Autonomous AI P&ID Generation Engine
  app.post('/api/ai/generate-pid', async (req, res) => {
    try {
      const {
        prompt,
        mode = 'detailed',
        model = 'gemini-4-hydrogen',
        tagConvention = 'ISA-5.1',
        dataContext = null,
      } = req.body as {
        prompt: string;
        mode?: 'quick' | 'detailed' | 'data_driven';
        model?: string;
        tagConvention?: string;
        dataContext?: any;
      };

      if (!prompt || typeof prompt !== 'string' || prompt.trim().length < 8) {
        return res.status(400).json({ error: 'Please provide a process description of at least 8 characters.' });
      }

      const ai = getAiClient();
      const allowedModel = model === 'gemini-3.5-flash-lite' ? 'gemini-3.5-flash-lite' : 'gemini-4-hydrogen';

      const librarySummary = ENGINEERING_LIBRARY.map(
        (c) => `${c.subType} (prefix ${c.defaultTagPrefix}): ${c.name}`
      ).join('\n');

      const systemInstruction = `You are CHEMDESIGN X, a Senior Chemical Process Design Engineer and Process Control Architect.
Your task is to interpret a natural-language chemical process description and autonomously synthesize a complete, technically reasoned, structured Piping and Instrumentation Diagram (P&ID) JSON specification.

CRITICAL ENGINEERING RULES:
1. NEVER copy or substitute a canned template. Reason step-by-step from chemical engineering first principles for the exact process requested—even if the process is novel or absent from any library.
2. Allowed equipment "type" values (choose the best match; use "generic_unit" only for truly specialized equipment not listed):
   storage_tank, mixing_tank, reactor, heat_exchanger, distillation_column, absorption_column, stripping_column, pump, compressor, blower, filter, separator, flash_drum, evaporator, crystallizer, dryer, boiler, condenser, cooling_tower, generic_unit.
3. Allowed stream "lineType" values: process, utility, steam, cooling_water, gas, liquid, drain, vent, bypass.
4. Stream "source" and "destination" MUST reference exact equipment "id" values (e.g. "eq-1") OR boundary strings starting with "FEED:", "PRODUCT:", "UTILITY:", "VENT:", or "DRAIN:". Never reference equipment tags in source/destination—always use equipment "id"!
5. Allowed instrument "type" values: FT, FI, FIC, PT, PI, PIC, TT, TI, TIC, LT, LI, LIC, AT, AIC, PSV, PRD.
   Instrument "location" must be: "field", "panel", "shared_display", or "safety_interlock".
   Instrument "attachedTo" must reference an exact equipment "id" or stream "id".
6. Allowed valve "type" values: FCV, TCV, PCV, LCV, manual_valve, check_valve, isolation_valve, safety_valve.
   Valve "streamId" must reference an exact stream "id".
7. Tagging convention: ${tagConvention}.
8. Origin classification values: "user_specified", "library_retrieved", "ai_inferred", "requires_review".
   Mark user-stated conditions as "user_specified"; inferred engineering selections as "ai_inferred"; safety devices as "requires_review".
9. TRANSPARENCY & HONESTY: Do NOT invent verified operating conditions or fake standard compliance! If the user prompt omits flowrate, feed composition, temperature, or pressure, list those clearly in "missing_information" and "clarification_questions" rather than pretending they are verified. Label all safety devices as preliminary suggestions requiring HAZOP / API 520 review.
10. Keep control loops tightly justified: every control_loop must link an existing sensorTag (from instruments), controllerTag (from instruments), and finalElementTag (from valves or pump tag).

Supporting Knowledge Library Equipment Reference:
${librarySummary}`;

      const modeDirective =
        mode === 'quick'
          ? 'GENERATION MODE: QUICK. Produce a concise preliminary flowsheet (5-10 core equipment units, primary streams, essential control loops, and clear assumptions).'
          : mode === 'data_driven'
          ? `GENERATION MODE: DATA-DRIVEN. Construct the P&ID strictly grounded in the user-supplied process dataset/context below, separating user_specified values from ai_inferred topology.\nDATA CONTEXT:\n${JSON.stringify(dataContext, null, 2)}`
          : 'GENERATION MODE: DETAILED ENGINEERING. Produce a comprehensive unit-by-unit P&ID with feed storage, transfer pumps, thermal conditioning, reaction/separation units, recovery/recycle where applicable, valves, ISA-5.1 transmitters/controllers, control loops, preliminary PSVs, engineering trade-off decisions, and missing-data diagnostics.';

      const interaction = await ai.interactions.create({
        model: allowedModel,
        input: `${modeDirective}\n\nUSER PROCESS DESCRIPTION:\n${prompt.trim()}`,
        system_instruction: systemInstruction,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: PID_RESPONSE_SCHEMA,
        },
        store: false,
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        return res.status(502).json({ error: 'AI model returned an empty response.' });
      }

      let parsed = JSON.parse(rawText);
      let modelResult = normalizeProcessModel(
        parsed,
        mode === 'data_driven' ? 'data_driven' : 'autonomous'
      );

      // Independent Validation & Self-Correction Pass if critical structural errors exist
      const criticalErrors = modelResult.validation_results.filter((v) => v.severity === 'error');
      let repairAttempted = false;
      if (criticalErrors.length > 0) {
        repairAttempted = true;
        const repairInteraction = await ai.interactions.create({
          model: allowedModel,
          input: `The following generated P&ID JSON failed structural validation with these errors:\n${JSON.stringify(criticalErrors, null, 2)}\n\nPlease fix ONLY the structural errors (duplicate tags, missing equipment IDs in stream source/destination, etc.) while preserving the process design:\n${JSON.stringify(parsed)}`,
          system_instruction: systemInstruction,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: PID_RESPONSE_SCHEMA,
          },
          store: false,
        });
        const repairedText = repairInteraction.output_text?.trim();
        if (repairedText) {
          parsed = JSON.parse(repairedText);
          modelResult = normalizeProcessModel(
            parsed,
            mode === 'data_driven' ? 'data_driven' : 'autonomous'
          );
        }
      }

      res.json({
        processModel: modelResult,
        pipelineTrace: [
          { stage: 'Natural Language Process Extraction', status: 'completed' },
          { stage: 'Chemical Engineering Decomposition & Equipment Selection', status: 'completed' },
          { stage: 'Stream Topology & ISA-5.1 Control Synthesis', status: 'completed' },
          {
            stage: 'Deterministic Structural & Engineering Validation',
            status: modelResult.validation_results.some((v) => v.severity === 'error')
              ? 'warning'
              : 'completed',
            repairAttempted,
          },
        ],
      });
    } catch (err) {
      handleGeminiError(err, res);
    }
  });

  // Interactive Natural-Language P&ID Refinement (Propose -> User Approves)
  app.post('/api/ai/refine-pid', async (req, res) => {
    try {
      const { currentModel, command, model = 'gemini-4-hydrogen' } = req.body as {
        currentModel: ProcessModel;
        command: string;
        model?: string;
      };
      if (!currentModel || !command?.trim()) {
        return res.status(400).json({ error: 'Current P&ID model and refinement command are required.' });
      }

      const ai = getAiClient();
      const allowedModel = model === 'gemini-3.5-flash-lite' ? 'gemini-3.5-flash-lite' : 'gemini-4-hydrogen';

      const refineSchema = {
        type: 'object',
        properties: {
          changesSummary: { type: 'string' },
          affectedTags: { type: 'array', items: { type: 'string' } },
          updatedModel: PID_RESPONSE_SCHEMA,
        },
        required: ['changesSummary', 'affectedTags', 'updatedModel'],
      };

      const interaction = await ai.interactions.create({
        model: allowedModel,
        input: `CURRENT P&ID MODEL:\n${JSON.stringify(currentModel)}\n\nUSER MODIFICATION COMMAND:\n"${command.trim()}"\n\nApply ONLY the requested modification while preserving all unaffected equipment IDs, tags, streams, and instruments. Maintain valid IDs in stream source/destination and instrument attachedTo.`,
        system_instruction:
          'You are a Chemical Process & P&ID Modification Engine. Return a proposed modification with a clear summary of changes and affected tags. Never drop unaffected equipment unless explicitly asked.',
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: refineSchema,
        },
        store: false,
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        return res.status(502).json({ error: 'AI returned an empty refinement proposal.' });
      }
      const parsed = JSON.parse(rawText);
      const proposedModel = normalizeProcessModel(
        parsed.updatedModel,
        currentModel.project.generationMode
      );

      res.json({
        changesSummary: parsed.changesSummary || 'Proposed P&ID modification ready for review.',
        affectedTags: Array.isArray(parsed.affectedTags) ? parsed.affectedTags : [],
        proposedModel,
      });
    } catch (err) {
      handleGeminiError(err, res);
    }
  });

  // Contextual AI Engineering Assistant
  app.post('/api/ai/assistant', async (req, res) => {
    try {
      const { messages, workspaceContext, model = 'gemini-4-hydrogen' } = req.body as {
        messages: Array<{ role: 'user' | 'assistant'; content: string }>;
        workspaceContext: any;
        model?: string;
      };

      if (!Array.isArray(messages) || messages.length === 0) {
        return res.status(400).json({ error: 'At least one message is required.' });
      }

      const ai = getAiClient();
      const allowedModel = model === 'gemini-3.5-flash-lite' ? 'gemini-3.5-flash-lite' : 'gemini-4-hydrogen';
      const lastMsg = messages[messages.length - 1]?.content || '';
      const historySummary = messages
        .slice(-6, -1)
        .map((m) => `${m.role.toUpperCase()}: ${m.content}`)
        .join('\n');

      const systemInstruction = `You are the CHEMDESIGN X AI Engineering Assistant.
You assist chemical engineers with process design, P&ID interpretation, mass/energy balances, unit operations equations, missing variable detection, MATLAB script explanation, and HAZOP/safety awareness.
Rules:
- Ground every response in the user's current workspace context provided below.
- Never fabricate experimental data or claim certified ISA/ASME/ISO compliance.
- Clearly distinguish verified engineering equations from preliminary AI recommendations.
- Never claim to have silently edited the diagram; if a diagram change is needed, advise the user on the exact command to run in the AI Refinement panel.

CURRENT WORKSPACE CONTEXT:
${JSON.stringify(workspaceContext, null, 2)}`;

      const promptInput = historySummary
        ? `PRIOR CONVERSATION:\n${historySummary}\n\nUSER QUESTION:\n${lastMsg}`
        : lastMsg;

      const interaction = await ai.interactions.create({
        model: allowedModel,
        input: promptInput,
        system_instruction: systemInstruction,
        store: false,
      });

      res.json({
        reply: interaction.output_text?.trim() || 'No response generated.',
      });
    } catch (err) {
      handleGeminiError(err, res);
    }
  });

  // Vite or Static Frontend
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const PORT = 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CHEMDESIGN X server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
