import React from 'react';
import { GRID_BOXES, GRID_BOX_ORDER } from '../data/grid27';
import type { GridBoxId, ProjectAnalysis } from '../types/project';

interface StarPlotProps {
  analysis: ProjectAnalysis;
  size?: 'compact' | 'full';
}

function polarToCartesian(
  center: number,
  angleDeg: number,
  radius: number
): { x: number; y: number } {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: center + radius * Math.cos(rad),
    y: center + radius * Math.sin(rad),
  };
}

function buildPolygon(
  scores: Record<GridBoxId, number>,
  center: number,
  maxRadius: number
): string {
  return GRID_BOX_ORDER.map((id, idx) => {
    const angle = -90 + (360 / GRID_BOX_ORDER.length) * idx;
    const r = (Math.max(6, scores[id]) / 100) * maxRadius;
    const pt = polarToCartesian(center, angle, r);
    return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
  }).join(' ');
}

export const StarPlot: React.FC<StarPlotProps> = ({ analysis, size = 'full' }) => {
  const isCompact = size === 'compact';
  const viewSize = isCompact ? 256 : 380;
  const center = viewSize / 2;
  const maxRadius = isCompact ? 68 : 112;
  const labelRadius = isCompact ? 98 : 144;
  const rings = [33, 67, 100];

  const tone =
    analysis.verdict === 'balanced'
      ? { stroke: '#1D7A5F', fill: 'rgba(29, 122, 95, 0.22)' }
      : analysis.verdict === 'good'
        ? { stroke: '#2563EB', fill: 'rgba(37, 99, 235, 0.18)' }
        : analysis.verdict === 'medium'
          ? { stroke: '#C9821E', fill: 'rgba(201, 130, 30, 0.20)' }
          : { stroke: '#C23B3B', fill: 'rgba(194, 59, 59, 0.20)' };

  const actualPts = buildPolygon(analysis.boxScores, center, maxRadius);
  const idealPts = buildPolygon(analysis.idealBoxScores, center, maxRadius);

  return (
    <div className={`star-wrap ${size}`}>
      <svg
        viewBox={`0 0 ${viewSize} ${viewSize}`}
        className={`star-svg ${size}`}
        role="img"
        aria-label="المخطط النجمي لمصفوفة The Grid"
      >
        {rings.map((ring) => {
          const r = (ring / 100) * maxRadius;
          const pts = GRID_BOX_ORDER.map((_, idx) => {
            const angle = -90 + (360 / GRID_BOX_ORDER.length) * idx;
            const p = polarToCartesian(center, angle, r);
            return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
          }).join(' ');
          return (
            <polygon
              key={ring}
              points={pts}
              fill={ring === 100 ? 'rgba(247, 245, 240, 0.6)' : 'none'}
              stroke={ring === 67 ? '#D4CCC0' : '#E8E2D9'}
              strokeWidth={ring === 100 ? 1.1 : 0.85}
            />
          );
        })}

        {GRID_BOX_ORDER.map((id, idx) => {
          const angle = -90 + (360 / GRID_BOX_ORDER.length) * idx;
          const end = polarToCartesian(center, angle, maxRadius);
          return (
            <line
              key={id}
              x1={center}
              y1={center}
              x2={end.x}
              y2={end.y}
              stroke="#E2DBD0"
              strokeWidth={0.9}
            />
          );
        })}

        {/* Ideal shape dashed */}
        <polygon
          points={idealPts}
          fill="rgba(30, 58, 95, 0.04)"
          stroke="#1E3A5F"
          strokeWidth={isCompact ? 1.15 : 1.5}
          strokeDasharray="4 3"
        />

        {/* Actual polygon */}
        <polygon
          points={actualPts}
          fill={tone.fill}
          stroke={tone.stroke}
          strokeWidth={isCompact ? 2 : 2.4}
          strokeLinejoin="round"
        />

        {GRID_BOX_ORDER.map((id, idx) => {
          const box = GRID_BOXES[id];
          const angle = -90 + (360 / GRID_BOX_ORDER.length) * idx;
          const score = analysis.boxScores[id];
          const pt = polarToCartesian(center, angle, (Math.max(6, score) / 100) * maxRadius);
          const lpt = polarToCartesian(center, angle, labelRadius);

          let textAnchor: 'start' | 'middle' | 'end' = 'middle';
          if (lpt.x < center - 18) textAnchor = 'end';
          else if (lpt.x > center + 18) textAnchor = 'start';

          return (
            <g key={id}>
              <circle
                cx={pt.x}
                cy={pt.y}
                r={isCompact ? 3 : 4.2}
                fill={tone.stroke}
                stroke="#FFFFFF"
                strokeWidth={1.5}
              />
              <text
                x={lpt.x}
                y={lpt.y + 3}
                textAnchor={textAnchor}
                className={isCompact ? 'star-label-sm' : 'star-label-lg'}
              >
                {box.shortAr}
              </text>
            </g>
          );
        })}
      </svg>

      {!isCompact && (
        <div className="star-legend">
          <span>
            <i className="swatch solid" style={{ backgroundColor: tone.stroke }} />
            وضعكِ الحالي
          </span>
          <span>
            <i className="swatch dashed" />
            الشكل المتوازن لمرحلتك
          </span>
        </div>
      )}
    </div>
  );
};
