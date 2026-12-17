import React from 'react';
import type { ProjectAnalysis } from '../types/project';

interface BalanceGaugeProps {
  analysis: ProjectAnalysis;
  size?: 'compact' | 'full';
}

export const BalanceGauge: React.FC<BalanceGaugeProps> = ({ analysis, size = 'full' }) => {
  const isCompact = size === 'compact';
  const score = analysis.score;
  const radius = 78;
  const cx = 104;
  const cy = 92;
  const circumference = Math.PI * radius;
  const dashOffset = circumference - (score / 100) * circumference;
  const needleAngle = -90 + (score / 100) * 180;

  const toneColor =
    analysis.verdict === 'balanced'
      ? '#1D7A5F'
      : analysis.verdict === 'good'
        ? '#2563EB'
        : analysis.verdict === 'medium'
          ? '#C9821E'
          : '#C23B3B';

  return (
    <div className={`gauge-wrap ${size}`}>
      <svg
        viewBox="0 0 208 108"
        className={`gauge-svg ${size}`}
        role="img"
        aria-label={`ميزان التوازن ${score} من 100`}
      >
        <path
          d={`M ${cx - radius} ${cy} A ${radius} ${radius} 0 0 1 ${cx + radius} ${cy}`}
          fill="none"
          stroke="#EAE4DA"
          strokeWidth={isCompact ? 15 : 13}
          strokeLinecap="round"
        />
        <path
          d={`M ${cx - radius} ${cy} A ${radius} ${radius} 0 0 1 ${cx + radius} ${cy}`}
          fill="none"
          stroke={toneColor}
          strokeWidth={isCompact ? 15 : 13}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className="gauge-arc"
        />
        <g transform={`translate(${cx}, ${cy}) rotate(${needleAngle})`} className="gauge-needle">
          <line x1={0} y1={4} x2={0} y2={-radius + 16} stroke="#141820" strokeWidth={2.4} strokeLinecap="round" />
          <circle cx={0} cy={0} r={5} fill="#141820" />
          <circle cx={0} cy={0} r={2} fill="#FFFFFF" />
        </g>
      </svg>

      <div className="gauge-readout" dir="ltr">
        <strong style={{ color: toneColor }}>{score}</strong>
        <span>/100</span>
      </div>

      <span
        className="gauge-verdict"
        style={{
          color: toneColor,
          backgroundColor: `${toneColor}16`,
        }}
      >
        {analysis.verdictLabel}
      </span>
    </div>
  );
};
