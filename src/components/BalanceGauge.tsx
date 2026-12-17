import React, { useId } from 'react';
import { AlertCircle, CheckCircle2, Info } from 'lucide-react';
import type { ProjectAnalysis } from '../types/project';

interface BalanceGaugeProps {
  analysis: Pick<ProjectAnalysis, 'score' | 'verdict' | 'verdictLabel'>;
  size?: 'compact' | 'full';
}

export const BalanceGauge: React.FC<BalanceGaugeProps> = ({ analysis, size = 'full' }) => {
  const titleId = useId();
  const isCompact = size === 'compact';
  const score = analysis.score;
  const radius = 78;
  const cx = 104;
  const cy = 92;
  const circumference = Math.PI * radius;
  const dashOffset = circumference - (score / 100) * circumference;
  const needleAngle = -90 + (score / 100) * 180;

  // WCAG AA high-contrast palette (all >= 5.5:1 on white and soft tint backgrounds)
  const toneColor =
    analysis.verdict === 'balanced'
      ? '#15614A'
      : analysis.verdict === 'good'
        ? '#1D4ED8'
        : analysis.verdict === 'medium'
          ? '#94540A'
          : '#A62626';

  const VerdictIcon =
    analysis.verdict === 'balanced' || analysis.verdict === 'good'
      ? CheckCircle2
      : analysis.verdict === 'medium'
        ? Info
        : AlertCircle;

  return (
    <div
      className={`gauge-wrap ${size}`}
      role="meter"
      aria-label={`ميزان التوازن: ${score} من 100 — ${analysis.verdictLabel}`}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={score}
      aria-valuetext={`${score} من 100، ${analysis.verdictLabel}`}
    >
      <svg
        viewBox="0 0 208 108"
        className={`gauge-svg ${size}`}
        aria-labelledby={titleId}
        aria-hidden="true"
      >
        <title id={titleId}>{`ميزان التوازن ${score} من 100`}</title>
        <path
          d={`M ${cx - radius} ${cy} A ${radius} ${radius} 0 0 1 ${cx + radius} ${cy}`}
          fill="none"
          stroke="#E4DDD2"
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
          <line x1={0} y1={4} x2={0} y2={-radius + 16} stroke="#161A22" strokeWidth={2.4} strokeLinecap="round" />
          <circle cx={0} cy={0} r={5} fill="#161A22" />
          <circle cx={0} cy={0} r={2} fill="#FFFFFF" />
        </g>
      </svg>

      <div className="gauge-readout" dir="ltr">
        <strong style={{ color: toneColor }}>{score}</strong>
        <span>/100</span>
      </div>

      {/* Non-color indicator (icon + text) per WCAG 1.4.1 */}
      <span
        className="gauge-verdict"
        style={{
          color: toneColor,
          backgroundColor: `${toneColor}16`,
        }}
      >
        <VerdictIcon size={13} aria-hidden="true" />
        <span>{analysis.verdictLabel}</span>
      </span>
    </div>
  );
};
