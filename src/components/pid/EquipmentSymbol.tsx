import React from 'react';
import { EquipmentType, ValveType } from '../../types/engineering';

interface EquipmentSymbolProps {
  type: EquipmentType;
  width: number;
  height: number;
  strokeColor: string;
  fillColor: string;
  accentColor: string;
}

export const EquipmentSymbol: React.FC<EquipmentSymbolProps> = ({
  type,
  width: w,
  height: h,
  strokeColor,
  fillColor,
  accentColor,
}) => {
  switch (type) {
    case 'storage_tank':
      return (
        <g>
          <path
            d={`M 6 ${h * 0.18} Q ${w / 2} 2 ${w - 6} ${h * 0.18} L ${w - 6} ${h - 6} L 6 ${h - 6} Z`}
            fill={fillColor}
            stroke={strokeColor}
            strokeWidth={1.8}
          />
          <line x1={6} y1={h * 0.18} x2={w - 6} y2={h * 0.18} stroke={strokeColor} strokeWidth={1} strokeOpacity={0.4} />
          <line x1={w * 0.25} y1={h * 0.55} x2={w * 0.75} y2={h * 0.55} stroke={accentColor} strokeWidth={1.2} strokeDasharray="3 2" />
        </g>
      );

    case 'mixing_tank':
      return (
        <g>
          <rect x={8} y={14} width={w - 16} height={h - 24} rx={8} fill={fillColor} stroke={strokeColor} strokeWidth={1.8} />
          {/* Agitator shaft + impeller */}
          <line x1={w / 2} y1={2} x2={w / 2} y2={h * 0.72} stroke={strokeColor} strokeWidth={1.8} />
          <rect x={w / 2 - 8} y={2} width={16} height={9} rx={2} fill={accentColor} fillOpacity={0.25} stroke={strokeColor} strokeWidth={1.4} />
          <path d={`M ${w * 0.26} ${h * 0.68} L ${w * 0.74} ${h * 0.74} M ${w * 0.26} ${h * 0.74} L ${w * 0.74} ${h * 0.68}`} stroke={strokeColor} strokeWidth={2} />
        </g>
      );

    case 'reactor':
      return (
        <g>
          {/* Jacketed / dished pressure reactor */}
          <path
            d={`M 10 ${h * 0.2} C 10 4, ${w - 10} 4, ${w - 10} ${h * 0.2} L ${w - 10} ${h * 0.8} C ${w - 10} ${h - 4}, 10 ${h - 4}, 10 ${h * 0.8} Z`}
            fill={fillColor}
            stroke={strokeColor}
            strokeWidth={2}
          />
          {/* Cooling/heating jacket outline */}
          <path
            d={`M 5 ${h * 0.3} L 5 ${h * 0.76} L 10 ${h * 0.76} M ${w - 5} ${h * 0.3} L ${w - 5} ${h * 0.76} L ${w - 10} ${h * 0.76}`}
            fill="none"
            stroke={accentColor}
            strokeWidth={1.6}
          />
          {/* Internal agitator */}
          <line x1={w / 2} y1={4} x2={w / 2} y2={h * 0.65} stroke={strokeColor} strokeWidth={1.5} />
          <line x1={w * 0.3} y1={h * 0.62} x2={w * 0.7} y2={h * 0.62} stroke={strokeColor} strokeWidth={2} />
        </g>
      );

    case 'heat_exchanger':
    case 'condenser': {
      const r = Math.min(w, h) * 0.42;
      const cx = w / 2;
      const cy = h / 2;
      return (
        <g>
          <circle cx={cx} cy={cy} r={r} fill={fillColor} stroke={strokeColor} strokeWidth={1.9} />
          {/* Standard TEMA zig-zag coil inside shell circle */}
          <polyline
            points={`${cx - r * 0.85},${cy} ${cx - r * 0.35},${cy - r * 0.42} ${cx + r * 0.35},${cy + r * 0.42} ${cx + r * 0.85},${cy}`}
            fill="none"
            stroke={type === 'condenser' ? '#0891b2' : accentColor}
            strokeWidth={1.8}
          />
          {type === 'condenser' && (
            <path d={`M ${cx} ${cy + r} L ${cx} ${h - 2}`} stroke="#0891b2" strokeWidth={1.8} />
          )}
        </g>
      );
    }

    case 'distillation_column':
    case 'absorption_column':
    case 'stripping_column': {
      const x1 = 14;
      const x2 = w - 14;
      return (
        <g>
          <path
            d={`M ${x1} 22 C ${x1} 4, ${x2} 4, ${x2} 22 L ${x2} ${h - 22} C ${x2} ${h - 4}, ${x1} ${h - 4}, ${x1} ${h - 22} Z`}
            fill={fillColor}
            stroke={strokeColor}
            strokeWidth={2}
          />
          {type === 'distillation_column' ? (
            // Sieve trays
            [0.24, 0.34, 0.44, 0.56, 0.66, 0.76].map((f, idx) => (
              <line
                key={idx}
                x1={idx % 2 === 0 ? x1 : x1 + 10}
                y1={h * f}
                x2={idx % 2 === 0 ? x2 - 10 : x2}
                y2={h * f}
                stroke={strokeColor}
                strokeWidth={1.3}
              />
            ))
          ) : (
            // Packed bed X-crosshatch
            <g stroke={accentColor} strokeWidth={1.3}>
              <rect x={x1 + 3} y={h * 0.25} width={x2 - x1 - 6} height={h * 0.5} fill="none" stroke={strokeColor} strokeWidth={1} />
              <line x1={x1 + 3} y1={h * 0.25} x2={x2 - 3} y2={h * 0.75} />
              <line x1={x2 - 3} y1={h * 0.25} x2={x1 + 3} y2={h * 0.75} />
            </g>
          )}
        </g>
      );
    }

    case 'pump': {
      const r = Math.min(w, h) * 0.36;
      const cx = w * 0.48;
      const cy = h * 0.5;
      return (
        <g>
          <circle cx={cx} cy={cy} r={r} fill={fillColor} stroke={strokeColor} strokeWidth={1.9} />
          {/* Base pedestal */}
          <polygon points={`${cx - r * 0.7},${cy + r + 8} ${cx + r * 0.7},${cy + r + 8} ${cx + r * 0.35},${cy + r * 0.65} ${cx - r * 0.35},${cy + r * 0.65}`} fill={fillColor} stroke={strokeColor} strokeWidth={1.5} />
          {/* Impeller/direction triangle */}
          <polygon points={`${cx - r * 0.35},${cy - r * 0.45} ${cx + r * 0.55},${cy} ${cx - r * 0.35},${cy + r * 0.45}`} fill={accentColor} fillOpacity={0.22} stroke={strokeColor} strokeWidth={1.4} />
        </g>
      );
    }

    case 'compressor':
    case 'blower':
      return (
        <g>
          {/* Trapezoidal centrifugal compressor / blower symbol */}
          <polygon
            points={`10,8 ${w - 10},16 ${w - 10},${h - 16} 10,${h - 8}`}
            fill={fillColor}
            stroke={strokeColor}
            strokeWidth={1.9}
          />
          {type === 'blower' && (
            <circle cx={w / 2} cy={h / 2} r={Math.min(w, h) * 0.22} fill="none" stroke={accentColor} strokeWidth={1.4} />
          )}
        </g>
      );

    case 'filter':
      return (
        <g>
          <rect x={10} y={8} width={w - 20} height={h - 16} rx={4} fill={fillColor} stroke={strokeColor} strokeWidth={1.8} />
          <line x1={16} y1={h / 2} x2={w - 16} y2={h / 2} stroke={accentColor} strokeWidth={2} strokeDasharray="4 3" />
          <line x1={16} y1={h * 0.3} x2={w - 16} y2={h * 0.7} stroke={strokeColor} strokeWidth={1} strokeOpacity={0.45} />
        </g>
      );

    case 'separator':
    case 'flash_drum':
      return (
        <g>
          <rect x={8} y={10} width={w - 16} height={h - 20} rx={16} fill={fillColor} stroke={strokeColor} strokeWidth={1.9} />
          {/* Demister pad or weir */}
          {type === 'flash_drum' ? (
            <line x1={14} y1={h * 0.34} x2={w - 14} y2={h * 0.34} stroke={accentColor} strokeWidth={1.8} strokeDasharray="3 3" />
          ) : (
            <line x1={w * 0.55} y1={h * 0.48} x2={w * 0.55} y2={h - 12} stroke={accentColor} strokeWidth={1.8} />
          )}
          <line x1={12} y1={h * 0.62} x2={w - 12} y2={h * 0.62} stroke={strokeColor} strokeWidth={1} strokeOpacity={0.5} strokeDasharray="4 2" />
        </g>
      );

    case 'evaporator':
      return (
        <g>
          <rect x={12} y={8} width={w - 24} height={h - 16} rx={10} fill={fillColor} stroke={strokeColor} strokeWidth={1.8} />
          {/* Calandria tube bundle */}
          {[0.35, 0.5, 0.65].map((f, i) => (
            <line key={i} x1={w * f} y1={h * 0.38} x2={w * f} y2={h * 0.8} stroke={accentColor} strokeWidth={2} />
          ))}
        </g>
      );

    case 'crystallizer':
      return (
        <g>
          <path
            d={`M 10 10 L ${w - 10} 10 L ${w - 10} ${h * 0.58} L ${w / 2} ${h - 6} L 10 ${h * 0.58} Z`}
            fill={fillColor}
            stroke={strokeColor}
            strokeWidth={1.8}
          />
          <polygon points={`${w / 2},${h * 0.25} ${w * 0.62},${h * 0.42} ${w / 2},${h * 0.58} ${w * 0.38},${h * 0.42}`} fill={accentColor} fillOpacity={0.25} stroke={accentColor} strokeWidth={1.3} />
        </g>
      );

    case 'dryer':
      return (
        <g>
          <rect x={8} y={14} width={w - 16} height={h - 28} rx={4} fill={fillColor} stroke={strokeColor} strokeWidth={1.8} />
          <path d={`M 16 ${h / 2 - 8} L ${w - 16} ${h / 2 + 8} M 16 ${h / 2 + 8} L ${w - 16} ${h / 2 - 8}`} stroke={accentColor} strokeWidth={1.4} />
        </g>
      );

    case 'boiler':
      return (
        <g>
          <path
            d={`M 12 ${h * 0.35} C 12 10, ${w - 12} 10, ${w - 12} ${h * 0.35} L ${w - 12} ${h - 10} L 12 ${h - 10} Z`}
            fill={fillColor}
            stroke={strokeColor}
            strokeWidth={1.9}
          />
          {/* Heating U-tube */}
          <path d={`M 12 ${h * 0.65} L ${w * 0.72} ${h * 0.65} A 8 8 0 0 1 ${w * 0.72} ${h * 0.78} L 12 ${h * 0.78}`} fill="none" stroke="#d97706" strokeWidth={2} />
        </g>
      );

    case 'cooling_tower':
      return (
        <g>
          {/* Hyperbolic cooling tower profile */}
          <path
            d={`M 16 8 Q 26 ${h * 0.45} 10 ${h - 8} L ${w - 10} ${h - 8} Q ${w - 26} ${h * 0.45} ${w - 16} 8 Z`}
            fill={fillColor}
            stroke={strokeColor}
            strokeWidth={1.9}
          />
          <line x1={18} y1={h * 0.55} x2={w - 18} y2={h * 0.55} stroke="#0891b2" strokeWidth={1.5} strokeDasharray="3 3" />
        </g>
      );

    default:
      return (
        <g>
          <rect x={8} y={8} width={w - 16} height={h - 16} rx={6} fill={fillColor} stroke={strokeColor} strokeWidth={1.8} />
          <line x1={8} y1={22} x2={w - 8} y2={22} stroke={strokeColor} strokeWidth={1} strokeOpacity={0.4} />
        </g>
      );
  }
};

export const ValveSymbol: React.FC<{
  type: ValveType;
  x: number;
  y: number;
  strokeColor: string;
}> = ({ type, x, y, strokeColor }) => {
  const isControl = type === 'FCV' || type === 'TCV' || type === 'PCV' || type === 'LCV';
  return (
    <g transform={`translate(${x}, ${y})`}>
      {/* Bowtie valve body */}
      <polygon points="-9,-6 0,0 -9,6" fill="#ffffff" stroke={strokeColor} strokeWidth={1.5} />
      <polygon points="9,-6 0,0 9,6" fill={type === 'check_valve' ? strokeColor : '#ffffff'} stroke={strokeColor} strokeWidth={1.5} />
      {isControl && (
        <>
          <line x1={0} y1={0} x2={0} y2={-11} stroke={strokeColor} strokeWidth={1.5} />
          <path d="M -7 -11 A 7 7 0 0 1 7 -11 Z" fill="#dbeafe" stroke={strokeColor} strokeWidth={1.4} />
        </>
      )}
      {type === 'manual_valve' && (
        <>
          <line x1={0} y1={0} x2={0} y2={-9} stroke={strokeColor} strokeWidth={1.4} />
          <line x1={-5} y1={-9} x2={5} y2={-9} stroke={strokeColor} strokeWidth={1.6} />
        </>
      )}
    </g>
  );
};
