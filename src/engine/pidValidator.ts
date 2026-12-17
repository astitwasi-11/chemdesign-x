import { EquipmentNode, EquipmentType, ProcessModel, ValidationIssue } from '../types/engineering';

export function getDefaultDimensions(type: EquipmentType): { width: number; height: number } {
  switch (type) {
    case 'distillation_column':
    case 'absorption_column':
    case 'stripping_column':
      return { width: 88, height: 220 };
    case 'storage_tank':
    case 'mixing_tank':
    case 'reactor':
      return { width: 92, height: 120 };
    case 'cooling_tower':
      return { width: 100, height: 120 };
    case 'heat_exchanger':
    case 'condenser':
    case 'boiler':
    case 'evaporator':
      return { width: 96, height: 74 };
    case 'separator':
    case 'flash_drum':
    case 'crystallizer':
    case 'dryer':
      return { width: 96, height: 84 };
    case 'pump':
    case 'compressor':
    case 'blower':
      return { width: 72, height: 60 };
    case 'filter':
      return { width: 80, height: 80 };
    default:
      return { width: 90, height: 75 };
  }
}

export function validateProcessModel(model: ProcessModel): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const eqById = new Map<string, EquipmentNode>();
  const eqTags = new Map<string, string[]>();

  // 1. Structural: Duplicate equipment tags & IDs
  for (const eq of model.equipment) {
    if (eqById.has(eq.id)) {
      issues.push({
        id: `dup-eq-id-${eq.id}`,
        category: 'structural',
        severity: 'error',
        message: `Duplicate internal equipment ID "${eq.id}" detected.`,
        affectedIds: [eq.id],
        recommendation: 'Assign unique identifiers to every equipment node.',
      });
    }
    eqById.set(eq.id, eq);

    const tagKey = eq.tag.trim().toUpperCase();
    const list = eqTags.get(tagKey) ?? [];
    list.push(eq.id);
    eqTags.set(tagKey, list);
  }

  for (const [tag, ids] of eqTags.entries()) {
    if (ids.length > 1) {
      issues.push({
        id: `dup-eq-tag-${tag}`,
        category: 'structural',
        severity: 'error',
        message: `Duplicate equipment tag "${tag}" assigned to ${ids.length} items.`,
        affectedIds: ids,
        recommendation: 'Renumber equipment tags sequentially (e.g., P-101, P-102).',
      });
    }
  }

  // 2. Structural: Duplicate stream IDs & invalid endpoints
  const streamIds = new Set<string>();
  const connectedEq = new Set<string>();
  const incomingCount = new Map<string, number>();
  const outgoingCount = new Map<string, number>();

  for (const s of model.streams) {
    if (streamIds.has(s.id)) {
      issues.push({
        id: `dup-stream-${s.id}`,
        category: 'structural',
        severity: 'error',
        message: `Duplicate stream ID "${s.id}".`,
        affectedIds: [s.id],
        recommendation: 'Use unique stream numbers (e.g., S-101, S-102).',
      });
    }
    streamIds.add(s.id);

    const srcIsBoundary = s.source.startsWith('FEED:') || s.source.startsWith('UTILITY:');
    const dstIsBoundary = s.destination.startsWith('PRODUCT:') || s.destination.startsWith('VENT:') || s.destination.startsWith('DRAIN:') || s.destination.startsWith('UTILITY:');

    if (!srcIsBoundary && !eqById.has(s.source)) {
      issues.push({
        id: `bad-src-${s.id}`,
        category: 'structural',
        severity: 'error',
        message: `Stream "${s.id}" references missing source equipment "${s.source}".`,
        affectedIds: [s.id, s.source],
        recommendation: 'Reconnect stream source to a valid equipment node or FEED boundary.',
      });
    } else if (!srcIsBoundary) {
      connectedEq.add(s.source);
      outgoingCount.set(s.source, (outgoingCount.get(s.source) ?? 0) + 1);
    }

    if (!dstIsBoundary && !eqById.has(s.destination)) {
      issues.push({
        id: `bad-dst-${s.id}`,
        category: 'structural',
        severity: 'error',
        message: `Stream "${s.id}" references missing destination equipment "${s.destination}".`,
        affectedIds: [s.id, s.destination],
        recommendation: 'Reconnect stream destination to a valid equipment node or PRODUCT boundary.',
      });
    } else if (!dstIsBoundary) {
      connectedEq.add(s.destination);
      incomingCount.set(s.destination, (incomingCount.get(s.destination) ?? 0) + 1);
    }

    if (s.source === s.destination) {
      issues.push({
        id: `self-loop-${s.id}`,
        category: 'structural',
        severity: 'error',
        message: `Stream "${s.id}" connects equipment "${s.source}" to itself.`,
        affectedIds: [s.id, s.source],
        recommendation: 'Route recycle streams through an intermediate pump, exchanger, or splitter.',
      });
    }
  }

  // 3. Structural & Process: Disconnected equipment or dead-end intermediate units
  for (const eq of model.equipment) {
    if (!connectedEq.has(eq.id)) {
      issues.push({
        id: `isolated-eq-${eq.id}`,
        category: 'structural',
        severity: 'warning',
        message: `Equipment ${eq.tag} (${eq.name}) has no process or utility stream connections.`,
        affectedIds: [eq.id],
        recommendation: 'Connect inlet and outlet streams or remove unused equipment.',
      });
    } else {
      const inc = incomingCount.get(eq.id) ?? 0;
      const out = outgoingCount.get(eq.id) ?? 0;
      if (eq.type !== 'storage_tank' && eq.type !== 'cooling_tower' && inc === 0) {
        issues.push({
          id: `no-inlet-${eq.id}`,
          category: 'process',
          severity: 'warning',
          message: `${eq.tag} (${eq.name}) has no inlet stream defined.`,
          affectedIds: [eq.id],
          recommendation: 'Add a feed or upstream stream entering this unit.',
        });
      }
      if (eq.type !== 'storage_tank' && out === 0) {
        issues.push({
          id: `no-outlet-${eq.id}`,
          category: 'process',
          severity: 'warning',
          message: `${eq.tag} (${eq.name}) has no outlet or product stream defined.`,
          affectedIds: [eq.id],
          recommendation: 'Add a product, vent, or downstream stream leaving this unit.',
        });
      }
    }
  }

  // 4. Instrumentation Validation
  const instTags = new Set<string>();
  for (const inst of model.instruments) {
    if (instTags.has(inst.tag.toUpperCase())) {
      issues.push({
        id: `dup-inst-${inst.id}`,
        category: 'instrumentation',
        severity: 'error',
        message: `Duplicate instrument tag "${inst.tag}".`,
        affectedIds: [inst.id],
        recommendation: 'Ensure every ISA-5.1 loop tag is unique.',
      });
    }
    instTags.add(inst.tag.toUpperCase());

    if (inst.attachedTo && !eqById.has(inst.attachedTo) && !streamIds.has(inst.attachedTo)) {
      issues.push({
        id: `orphan-inst-${inst.id}`,
        category: 'instrumentation',
        severity: 'warning',
        message: `Instrument ${inst.tag} references unknown target "${inst.attachedTo}".`,
        affectedIds: [inst.id],
        recommendation: 'Attach instrument to a valid equipment item or process stream.',
      });
    }
  }

  const allInstrumentTags = new Set(model.instruments.map((i) => i.tag));
  const allValveTags = new Set(model.valves.map((v) => v.tag));
  for (const loop of model.control_loops) {
    if (loop.sensorTag && !allInstrumentTags.has(loop.sensorTag)) {
      issues.push({
        id: `loop-sensor-${loop.id}`,
        category: 'instrumentation',
        severity: 'warning',
        message: `Control loop ${loop.loopNumber} references missing sensor "${loop.sensorTag}".`,
        affectedIds: [loop.id],
        recommendation: 'Add the corresponding transmitter/sensor or update loop reference.',
      });
    }
    if (
      loop.finalElementTag &&
      !allValveTags.has(loop.finalElementTag) &&
      !model.equipment.some((e) => e.tag === loop.finalElementTag)
    ) {
      issues.push({
        id: `loop-final-${loop.id}`,
        category: 'instrumentation',
        severity: 'warning',
        message: `Control loop ${loop.loopNumber} references missing final control element "${loop.finalElementTag}".`,
        affectedIds: [loop.id],
        recommendation: 'Ensure a control valve or VFD pump exists for this control loop.',
      });
    }
  }

  // 5. Engineering Review: Pressurized/reactive units without PSV or missing conditions
  const safetyProtected = new Set(model.safety_devices.map((s) => s.protectedEquipment));
  for (const eq of model.equipment) {
    if (
      (eq.type === 'reactor' || eq.type === 'distillation_column' || eq.type === 'boiler' || eq.type === 'flash_drum') &&
      !safetyProtected.has(eq.tag) &&
      !safetyProtected.has(eq.id)
    ) {
      issues.push({
        id: `no-psv-${eq.id}`,
        category: 'engineering_review',
        severity: 'info',
        message: `No preliminary pressure relief device (PSV/PRD) linked to ${eq.tag} (${eq.name}).`,
        affectedIds: [eq.id],
        recommendation: 'Evaluate overpressure scenarios and add a preliminary PSV if pressurized or heated.',
      });
    }
  }

  if (model.missing_information.length > 0) {
    issues.push({
      id: 'missing-info-summary',
      category: 'engineering_review',
      severity: 'info',
      message: `${model.missing_information.length} process specification item(s) remain undefined and require engineer input.`,
      affectedIds: [],
      recommendation: 'Supply missing feed compositions, temperatures, or capacities before finalizing design.',
    });
  }

  return issues;
}

/**
 * Deterministic topological layering for clean P&ID diagram arrangement.
 * Organizes equipment left-to-right along process flow, staggering rows cleanly to avoid overlap.
 */
export function autoLayoutProcessModel(model: ProcessModel): ProcessModel {
  if (model.equipment.length === 0) return model;

  const eqIds = model.equipment.map((e) => e.id);
  const adj = new Map<string, string[]>();
  const inDeg = new Map<string, number>();

  for (const id of eqIds) {
    adj.set(id, []);
    inDeg.set(id, 0);
  }

  for (const s of model.streams) {
    if (adj.has(s.source) && inDeg.has(s.destination) && s.source !== s.destination) {
      adj.get(s.source)!.push(s.destination);
      inDeg.set(s.destination, (inDeg.get(s.destination) ?? 0) + 1);
    }
  }

  // Kahn's topological BFS with cycle resilience for recycle streams
  const rank = new Map<string, number>();
  const queue: string[] = [];
  for (const id of eqIds) {
    if ((inDeg.get(id) ?? 0) === 0) {
      queue.push(id);
      rank.set(id, 0);
    }
  }

  const visited = new Set<string>(queue);
  let head = 0;
  while (head < queue.length) {
    const curr = queue[head++];
    const currRank = rank.get(curr) ?? 0;
    for (const next of adj.get(curr) ?? []) {
      if (!visited.has(next)) {
        rank.set(next, currRank + 1);
        visited.add(next);
        queue.push(next);
      }
    }
  }

  // Handle any nodes caught in cycles (e.g. recycle loops)
  let fallbackRank = 0;
  for (const id of eqIds) {
    if (!rank.has(id)) {
      rank.set(id, fallbackRank);
      fallbackRank = (fallbackRank + 1) % Math.max(1, Math.ceil(eqIds.length / 2));
    }
  }

  // Group into columns by rank (max 3 items per column so vertical height stays readable)
  const layers = new Map<number, EquipmentNode[]>();
  for (const eq of model.equipment) {
    const r = rank.get(eq.id) ?? 0;
    const list = layers.get(r) ?? [];
    list.push(eq);
    layers.set(r, list);
  }

  const sortedRanks = Array.from(layers.keys()).sort((a, b) => a - b);
  const startX = 110;
  const colSpacing = 220;
  const centerY = 300;
  const rowSpacing = 175;

  const updatedEquipment = model.equipment.map((eq) => ({ ...eq }));
  const eqMap = new Map(updatedEquipment.map((e) => [e.id, e]));

  sortedRanks.forEach((r, colIdx) => {
    const nodes = layers.get(r) ?? [];
    const totalH = (nodes.length - 1) * rowSpacing;
    nodes.forEach((node, rowIdx) => {
      const target = eqMap.get(node.id)!;
      const dims = getDefaultDimensions(target.type);
      target.width = target.width || dims.width;
      target.height = target.height || dims.height;
      target.x = Math.round((startX + colIdx * colSpacing) / 20) * 20;
      target.y = Math.round((centerY - totalH / 2 + rowIdx * rowSpacing - target.height / 2) / 20) * 20;
      if (target.y < 80) target.y = 80;
    });
  });

  // Reposition instruments near their attached equipment or stream midpoint
  const streamById = new Map(model.streams.map((s) => [s.id, s]));
  const updatedInstruments = model.instruments.map((inst, idx) => {
    const eq = eqMap.get(inst.attachedTo);
    if (eq) {
      const offset = (idx % 3 - 1) * 48;
      return {
        ...inst,
        x: Math.round((eq.x + eq.width / 2 + offset) / 20) * 20,
        y: Math.round(Math.max(40, eq.y - 60) / 20) * 20,
      };
    }
    const stream = streamById.get(inst.attachedTo);
    if (stream) {
      const src = eqMap.get(stream.source);
      const dst = eqMap.get(stream.destination);
      if (src && dst) {
        return {
          ...inst,
          x: Math.round(((src.x + src.width + dst.x) / 2) / 20) * 20,
          y: Math.round((Math.min(src.y, dst.y) - 45) / 20) * 20,
        };
      }
      if (src || dst) {
        const anchor = (src || dst)!;
        return {
          ...inst,
          x: Math.round((anchor.x + (src ? anchor.width + 60 : -60)) / 20) * 20,
          y: Math.round((anchor.y - 40) / 20) * 20,
        };
      }
    }
    return inst;
  });

  return {
    ...model,
    equipment: updatedEquipment,
    instruments: updatedInstruments,
  };
}
