import React, { useId } from 'react';

export const Y = '#ffc82e';
export const B = '#38a3ff';
export const G = '#3ddc97';
export const R = '#fb7185';
export const W = '#f4f7fb';
export const M = '#93a4b8';

export function SvgFrame({ title, description, children, viewBox = '0 0 760 300' }: { title: string; description: string; children: React.ReactNode; viewBox?: string }) {
  return (
    <svg className="t01-diagram-svg" viewBox={viewBox} role="img" aria-label={`${title}. ${description}`} preserveAspectRatio="xMidYMid meet">
      <title>{title}</title>
      <desc>{description}</desc>
      {children}
    </svg>
  );
}

export const Node: React.FC<{ x: number; y: number; w: number; h: number; title: string; subtitle?: string; color?: string; fill?: string; titleSize?: number; subtitleSize?: number }> = ({ x, y, w, h, title, subtitle, color = Y, fill = '#101722', titleSize = 15, subtitleSize = 11.5 }) => {
  return (
    <g data-node="true">
      <rect x={x} y={y} width={w} height={h} rx="9" fill={fill} stroke={color} strokeWidth="1.8" />
      <text x={x + w / 2} y={y + (subtitle ? h / 2 - 3 : h / 2 + 5)} textAnchor="middle" fill={W} fontSize={titleSize} fontWeight="800">{title}</text>
      {subtitle && <text x={x + w / 2} y={y + h / 2 + 18} textAnchor="middle" fill={M} fontSize={subtitleSize}>{subtitle}</text>}
    </g>
  );
}

export function Arrow({ x1, y1, x2, y2, color = Y, dashed = false, label }: { x1: number; y1: number; x2: number; y2: number; color?: string; dashed?: boolean; label?: string }) {
  const id = useId().replace(/:/g, '');
  return (
    <g>
      <defs><marker id={`a${id}`} markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 Z" fill={color} /></marker></defs>
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={color} strokeWidth="2" strokeDasharray={dashed ? '6 5' : undefined} markerEnd={`url(#a${id})`} />
      {label && <text x={(x1 + x2) / 2} y={(y1 + y2) / 2 - 8} textAnchor="middle" fill={color} fontSize="11" fontWeight="700">{label}</text>}
    </g>
  );
}

export const Label: React.FC<{ x: number; y: number; children: React.ReactNode; color?: string; size?: number; anchor?: 'start' | 'middle' | 'end' }> = ({ x, y, children, color = M, size = 12, anchor = 'start' }) => (
  <text x={x} y={y} fill={color} fontSize={size} textAnchor={anchor} fontFamily="JetBrains Mono, monospace">{children}</text>
);
