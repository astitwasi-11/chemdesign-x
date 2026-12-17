import { jsPDF } from 'jspdf';
import * as XLSX from 'xlsx';
import { CalculationRecord, EngineeringProject, ProcessModel } from '../types/engineering';

export function exportSvgFromElement(svgEl: SVGSVGElement | null, filename = 'chemdesign_pid.svg') {
  if (!svgEl) return;
  const clone = svgEl.cloneNode(true) as SVGSVGElement;
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  const serializer = new XMLSerializer();
  const svgString = '<?xml version="1.0" encoding="UTF-8"?>\n' + serializer.serializeToString(clone);
  const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  triggerDownload(blob, filename);
}

export async function exportPngFromElement(
  svgEl: SVGSVGElement | null,
  filename = 'chemdesign_pid.png',
  isDark = false
) {
  if (!svgEl) return;
  const dataUrl = await svgToPngDataUrl(svgEl, isDark, 2);
  if (!dataUrl) return;
  const res = await fetch(dataUrl);
  const blob = await res.blob();
  triggerDownload(blob, filename);
}

async function svgToPngDataUrl(
  svgEl: SVGSVGElement,
  isDark: boolean,
  scale = 2
): Promise<string | null> {
  const clone = svgEl.cloneNode(true) as SVGSVGElement;
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  const vb = svgEl.viewBox.baseVal;
  const width = vb && vb.width > 0 ? vb.width : 1200;
  const height = vb && vb.height > 0 ? vb.height : 720;
  clone.setAttribute('width', String(width));
  clone.setAttribute('height', String(height));

  const serializer = new XMLSerializer();
  const svgString = serializer.serializeToString(clone);
  const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = width * scale;
      canvas.height = height * scale;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = isDark ? '#0B0F17' : '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.scale(scale, scale);
        ctx.drawImage(img, 0, 0, width, height);
        URL.revokeObjectURL(url);
        resolve(canvas.toDataURL('image/png'));
      } else {
        URL.revokeObjectURL(url);
        resolve(null);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    img.src = url;
  });
}

export async function exportPidPdf(
  svgEl: SVGSVGElement | null,
  model: ProcessModel,
  isDark = false
) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a3' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();

  // Drawing border & engineering title block
  doc.setDrawColor(30, 41, 59);
  doc.setLineWidth(0.5);
  doc.rect(8, 8, pageW - 16, pageH - 16);

  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.text(`CHEMDESIGN X — ${model.project.name}`, 12, 16);

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(180, 83, 9);
  doc.text(
    'PRELIMINARY ENGINEERING DIAGRAM — REQUIRES QUALIFIED PROCESS ENGINEER REVIEW BEFORE IMPLEMENTATION',
    12,
    21
  );
  doc.setTextColor(15, 23, 42);

  if (svgEl) {
    const pngData = await svgToPngDataUrl(svgEl, isDark, 2);
    if (pngData) {
      doc.addImage(pngData, 'PNG', 12, 24, pageW - 24, pageH - 58);
    }
  }

  // Title Block footer
  const tbY = pageH - 30;
  doc.setDrawColor(51, 65, 85);
  doc.rect(8, tbY, pageW - 16, 22);
  doc.setFontSize(8);
  doc.text(`Mode: ${model.project.operationMode.toUpperCase()} | Generation: ${model.project.generationMode}`, 12, tbY + 6);
  doc.text(`Equipment Count: ${model.equipment.length} | Streams: ${model.streams.length} | Instruments: ${model.instruments.length}`, 12, tbY + 12);
  doc.text(`Generated: ${new Date().toISOString().slice(0, 10)} | Schema v${model.schemaVersion}`, 12, tbY + 18);

  // Page 2: Schedules (Equipment, Streams, Instruments, Assumptions)
  doc.addPage('a3', 'landscape');
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('Equipment & Stream Schedule', 12, 16);

  let y = 24;
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'bold');
  doc.text('TAG', 12, y);
  doc.text('EQUIPMENT NAME', 38, y);
  doc.text('TYPE', 110, y);
  doc.text('STAGE', 160, y);
  doc.text('ORIGIN', 210, y);
  doc.text('NOTES', 250, y);
  y += 4;
  doc.line(12, y, pageW - 12, y);
  y += 5;

  doc.setFont('helvetica', 'normal');
  for (const eq of model.equipment.slice(0, 28)) {
    doc.text(eq.tag, 12, y);
    doc.text(eq.name.slice(0, 38), 38, y);
    doc.text(eq.type, 110, y);
    doc.text((eq.stage || '-').slice(0, 24), 160, y);
    doc.text(eq.origin, 210, y);
    doc.text(eq.description.slice(0, 65), 250, y);
    y += 6;
    if (y > pageH - 25) break;
  }

  doc.save(`${model.project.name.toLowerCase().replace(/\s+/g, '_')}_pid.pdf`);
}

export function exportProjectReportPdf(
  project: EngineeringProject,
  calculations: CalculationRecord[]
) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  let y = 18;

  const checkPage = (needed = 20) => {
    if (y + needed > 278) {
      doc.addPage();
      y = 18;
    }
  };

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(`CHEMDESIGN X — Engineering Report`, 14, y);
  y += 8;

  doc.setFontSize(11);
  doc.text(`Project: ${project.name}`, 14, y);
  y += 6;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(180, 83, 9);
  doc.text('NOTICE: AI-generated design items are preliminary and require qualified engineer review.', 14, y);
  doc.setTextColor(15, 23, 42);
  y += 8;

  if (project.description) {
    const lines = doc.splitTextToSize(project.description, pageW - 28);
    doc.text(lines, 14, y);
    y += lines.length * 4.5 + 4;
  }

  if (project.processModel) {
    const m = project.processModel;
    checkPage(30);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text('1. Process Equipment List', 14, y);
    y += 6;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    for (const eq of m.equipment) {
      checkPage(8);
      doc.text(`${eq.tag} — ${eq.name} (${eq.type}) [${eq.origin}]`, 16, y);
      y += 5;
    }

    y += 4;
    checkPage(24);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text('2. Stream Table', 14, y);
    y += 6;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    for (const st of m.streams) {
      checkPage(8);
      doc.text(
        `${st.id}: ${st.name} (${st.properties.phase}) | T=${st.properties.temperature || '-'} | P=${st.properties.pressure || '-'}`,
        16,
        y
      );
      y += 5;
    }

    if (m.assumptions.length > 0 || m.warnings.length > 0) {
      y += 4;
      checkPage(24);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.text('3. Assumptions & Engineering Warnings', 14, y);
      y += 6;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      for (const a of m.assumptions) {
        checkPage(10);
        const lines = doc.splitTextToSize(`• [Assumption] ${a}`, pageW - 30);
        doc.text(lines, 16, y);
        y += lines.length * 4.2 + 1;
      }
      for (const w of m.warnings) {
        checkPage(10);
        const lines = doc.splitTextToSize(`• [Warning] ${w}`, pageW - 30);
        doc.text(lines, 16, y);
        y += lines.length * 4.2 + 1;
      }
    }
  }

  if (calculations.length > 0) {
    y += 6;
    checkPage(24);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text('4. Verified Deterministic Calculations', 14, y);
    y += 6;
    for (const calc of calculations) {
      checkPage(28);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.text(`${calc.title} (${calc.module})`, 14, y);
      y += 5;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      for (const [k, v] of Object.entries(calc.outputs)) {
        checkPage(6);
        const unit = calc.units[k] ? ` ${calc.units[k]}` : '';
        doc.text(`- ${k}: ${v}${unit}`, 18, y);
        y += 4.5;
      }
      y += 3;
    }
  }

  doc.save(`${project.name.toLowerCase().replace(/\s+/g, '_')}_engineering_report.pdf`);
}

export function exportProjectExcel(project: EngineeringProject, calculations: CalculationRecord[]) {
  const wb = XLSX.utils.book_new();

  if (project.processModel) {
    const eqSheet = XLSX.utils.json_to_sheet(
      project.processModel.equipment.map((e) => ({
        Tag: e.tag,
        Name: e.name,
        Type: e.type,
        Stage: e.stage || '',
        Origin: e.origin,
        Description: e.description,
        Temperature: e.properties.temperature || '',
        Pressure: e.properties.pressure || '',
        Capacity: e.properties.capacity || '',
      }))
    );
    XLSX.utils.book_append_sheet(wb, eqSheet, 'Equipment List');

    const streamSheet = XLSX.utils.json_to_sheet(
      project.processModel.streams.map((s) => ({
        StreamID: s.id,
        Name: s.name,
        Source: s.source,
        Destination: s.destination,
        LineType: s.lineType,
        Phase: s.properties.phase,
        Temperature: s.properties.temperature || '',
        Pressure: s.properties.pressure || '',
        MassFlow: s.properties.mass_flow || '',
        Origin: s.origin,
      }))
    );
    XLSX.utils.book_append_sheet(wb, streamSheet, 'Stream Table');

    const instSheet = XLSX.utils.json_to_sheet(
      project.processModel.instruments.map((i) => ({
        Tag: i.tag,
        Type: i.type,
        Location: i.location,
        AttachedTo: i.attachedTo,
        Variable: i.measuredVariable,
        Setpoint: i.setpoint || '',
        Origin: i.origin,
        Rationale: i.rationale,
      }))
    );
    XLSX.utils.book_append_sheet(wb, instSheet, 'Instruments');
  }

  if (calculations.length > 0) {
    const calcRows = calculations.flatMap((c) =>
      Object.entries(c.outputs).map(([k, v]) => ({
        Module: c.module,
        Title: c.title,
        Parameter: k,
        Value: v,
        Unit: c.units[k] || '',
        Timestamp: c.timestamp,
      }))
    );
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(calcRows), 'Calculations');
  }

  XLSX.writeFile(wb, `${project.name.toLowerCase().replace(/\s+/g, '_')}_data.xlsx`);
}

export function exportCsvRows(rows: Array<Record<string, string | number>>, filename: string) {
  if (rows.length === 0) return;
  const headers = Object.keys(rows[0]);
  const lines = [
    headers.join(','),
    ...rows.map((r) => headers.map((h) => JSON.stringify(r[h] ?? '')).join(',')),
  ];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
  triggerDownload(blob, filename);
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
