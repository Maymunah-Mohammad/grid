import React, { useId } from 'react';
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
  const titleId = useId();
  const descId = useId();

  const isCompact = size === 'compact';
  const viewSize = isCompact ? 256 : 380;
  const center = viewSize / 2;
  const maxRadius = isCompact ? 68 : 112;
  const labelRadius = isCompact ? 98 : 144;
  const rings = [33, 67, 100];

  // WCAG AA compliant semantic strokes
  const tone =
    analysis.verdict === 'balanced'
      ? { stroke: '#15614A', fill: 'rgba(21, 97, 74, 0.22)' }
      : analysis.verdict === 'good'
        ? { stroke: '#1D4ED8', fill: 'rgba(29, 78, 216, 0.18)' }
        : analysis.verdict === 'medium'
          ? { stroke: '#94540A', fill: 'rgba(148, 84, 10, 0.20)' }
          : { stroke: '#A62626', fill: 'rgba(166, 38, 38, 0.20)' };

  const actualPts = buildPolygon(analysis.boxScores, center, maxRadius);
  const idealPts = buildPolygon(analysis.idealBoxScores, center, maxRadius);

  const srDescription = GRID_BOX_ORDER.map(
    (id) => `${GRID_BOXES[id].titleAr}: ${analysis.boxScores[id]}%`
  ).join('، ');

  return (
    <div className={`star-wrap ${size}`}>
      <svg
        viewBox={`0 0 ${viewSize} ${viewSize}`}
        className={`star-svg ${size}`}
        role="img"
        aria-label={`المخطط النجمي لمصفوفة ميزان — ${srDescription}`}
        aria-labelledby={`${titleId} ${descId}`}
      >
        <title id={titleId}>المخطط النجمي لمصفوفة ميزان</title>
        <desc id={descId}>{srDescription}</desc>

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
              fill={ring === 100 ? 'rgba(247, 245, 240, 0.65)' : 'none'}
              stroke={ring === 67 ? '#C4BCB0' : '#DED8CE'}
              strokeWidth={ring === 100 ? 1.15 : 0.9}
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
              stroke="#D6CFC4"
              strokeWidth={0.95}
            />
          );
        })}

        <polygon
          points={idealPts}
          fill="rgba(30, 58, 95, 0.05)"
          stroke="#1E3A5F"
          strokeWidth={isCompact ? 1.25 : 1.6}
          strokeDasharray="4 3"
        />

        <polygon
          points={actualPts}
          fill={tone.fill}
          stroke={tone.stroke}
          strokeWidth={isCompact ? 2.1 : 2.5}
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
                r={isCompact ? 3.2 : 4.4}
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

      <div className={`star-legend ${isCompact ? 'compact' : 'full'}`}>
        <span>
          <i
            className="swatch solid"
            style={{ backgroundColor: tone.fill, borderColor: tone.stroke }}
            aria-hidden="true"
          />
          {isCompact ? 'الوضع الحالي' : 'وضعك الحالي'}
        </span>
        <span>
          <i className="swatch dashed" aria-hidden="true" />
          {isCompact ? 'المتوازن للمرحلة' : 'الشكل المتوازن لمرحلتك'}
        </span>
      </div>

      {!isCompact && (
        <p className="star-read-hint">
          أي محور يكون فيه الملوّن داخل الخط المتقطّع يعني فجوة تحتاج تركيزاً في مرحلتك الحالية.
        </p>
      )}
    </div>
  );
};
