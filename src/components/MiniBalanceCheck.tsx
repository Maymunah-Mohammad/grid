import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { trackEvent } from '../services/analytics';

type MiniPillar = 'desirability' | 'profitability' | 'longevity';

interface MiniItem {
  id: string;
  pillar: MiniPillar;
  pillarLabel: string;
  pillarColor: string;
  title: string;
  hint: string;
}

const MINI_ITEMS: MiniItem[] = [
  {
    id: 'goals',
    pillar: 'desirability',
    pillarLabel: 'الطلب والعميل',
    pillarColor: '#C86D3B',
    title: 'هدف العميل واضح ومجرّب',
    hint: 'النتيجة الفعلية التي يدفع العميل لأجلها محددة ومختبرة في السوق',
  },
  {
    id: 'barriers',
    pillar: 'desirability',
    pillarLabel: 'الطلب والعميل',
    pillarColor: '#C86D3B',
    title: 'عوائق الشراء مُزالة',
    hint: 'رحلة الطلب والدفع سهلة ولا تمنع العميل من اتخاذ القرار',
  },
  {
    id: 'price',
    pillar: 'profitability',
    pillarLabel: 'الربحية والمالية',
    pillarColor: '#1D7A5F',
    title: 'التسعير والهامش مدروسان',
    hint: 'سعر يحقق هامش ربح صحياً دون الاعتماد على خصومات متكررة',
  },
  {
    id: 'costs',
    pillar: 'profitability',
    pillarLabel: 'الربحية والمالية',
    pillarColor: '#1D7A5F',
    title: 'التكاليف الثابتة والمتغيرة مضبوطة',
    hint: 'معرفة واضحة لتكلفة كل طلب والالتزامات الشهرية الثابتة',
  },
  {
    id: 'retention',
    pillar: 'longevity',
    pillarLabel: 'الاستدامة والنمو',
    pillarColor: '#4B4E9D',
    title: 'خطة احتفاظ وعودة للعميل',
    hint: 'تجربة ما بعد البيع تعيد العميل للشراء بدل الاعتماد على الإعلانات فقط',
  },
  {
    id: 'cash',
    pillar: 'longevity',
    pillarLabel: 'الاستدامة والنمو',
    pillarColor: '#4B4E9D',
    title: 'احتياطي نقدي وسيولة أمان',
    hint: 'هامش سيولة يحمي المشروع عند تباطؤ المبيعات أو تقلبات السوق',
  },
];

interface MiniBalanceCheckProps {
  isSubscribed: boolean;
  onJoinClick: () => void;
  onGoToProjects: () => void;
}

export const MiniBalanceCheck: React.FC<MiniBalanceCheckProps> = ({
  isSubscribed,
  onJoinClick,
  onGoToProjects,
}) => {
  const [selected, setSelected] = useState<string[]>([]);
  const trackedInteractRef = useRef(false);

  const toggleItem = (id: string) => {
    setSelected((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      if (!trackedInteractRef.current && next.length > 0) {
        trackedInteractRef.current = true;
        trackEvent('mini_check_interact', { checked_count: next.length });
      }
      return next;
    });
  };

  const result = useMemo(() => {
    const has = (id: string) => selected.includes(id);
    const desCount = (has('goals') ? 1 : 0) + (has('barriers') ? 1 : 0);
    const profCount = (has('price') ? 1 : 0) + (has('costs') ? 1 : 0);
    const longCount = (has('retention') ? 1 : 0) + (has('cash') ? 1 : 0);

    const desPct = Math.round((desCount / 2) * 100);
    const profPct = Math.round((profCount / 2) * 100);
    const longPct = Math.round((longCount / 2) * 100);

    // Balance-aware score: penalizes sharp imbalance across the 3 pillars
    const avg = (desPct + profPct + longPct) / 3;
    const spread = Math.max(desPct, profPct, longPct) - Math.min(desPct, profPct, longPct);
    const score = selected.length === 0 ? 0 : Math.max(5, Math.round(avg - spread * 0.18));

    let verdict = 'ابدأ بتحديد النقاط';
    let tone: 'neutral' | 'warn' | 'good' = 'neutral';
    let insight =
      'ضع علامة ✓ على النقاط المتحققة فعلياً في مشروعك الآن لترى قراءة التوازن المبدئية فوراً.';

    if (selected.length > 0) {
      if (desPct >= 50 && profPct === 0) {
        verdict = 'توازن غير مكتمل — خطر مالي';
        tone = 'warn';
        insight =
          'تركيز واضح على الطلب والعميل مع غياب التسعير أو ضبط التكاليف؛ قد تزيد المبيعات بينما يتآكل الكاش تدريجياً (فخ المبيعات بلا ربح).';
      } else if (profPct >= 50 && desPct === 0) {
        verdict = 'أساس مالي يحتاج إثبات طلب';
        tone = 'warn';
        insight =
          'الأرقام والتكاليف واضحة، لكن غياب إثبات هدف العميل أو إزالة عوائق الشراء قد يبطئ تحويل المهتمين إلى مشترين فعليين.';
      } else if (desPct >= 50 && profPct >= 50 && longPct === 0) {
        verdict = 'انطلاقة جيدة — الاستدامة ضعيفة';
        tone = 'warn';
        insight =
          'المشروع يمتلك جاذبية وربحية مبدئية، لكن غياب الاحتفاظ بالعملاء والسيولة يجعلك تعتمد باستمرار على الإعلانات وحسّاساً لأي شهر بطيء.';
      } else if (score >= 78) {
        verdict = 'أساس مبدئي متوازن';
        tone = 'good';
        insight =
          'تغطي الركائز الثلاث الأساسية بتوازن جيد. الخطوة الأهم الآن هي اختبار الـ 24 نقطة المتبقية ومراجعة مبرّراتك بالذكاء الاصطناعي للتأكد أنها مبنية على أدلة فعلية لا افتراضات.';
      } else {
        verdict = 'توازن متوسط — توجد فجوات';
        tone = 'warn';
        insight =
          'توجد نقاط قوة واضحة لكن بعض المحاور ما زالت مفتوحة. الفحص الكامل عبر 30 سؤالاً يكشف لك بدقة الأولوية التالية وما يجب تجنّبه الآن.';
      }
    }

    return { desPct, profPct, longPct, score, verdict, tone, insight };
  }, [selected]);

  // Semi-circle gauge arc (0..100 -> -90..+90 deg)
  const angle = -90 + (result.score / 100) * 180;
  const gaugeColor =
    result.tone === 'good'
      ? '#15614a'
      : result.tone === 'warn'
        ? '#b86814'
        : '#8b8376';

  return (
    <section
      id="try-mini"
      className="landing-section"
      aria-labelledby="mini-check-heading"
    >
      <div className="landing-section-head">
        <span className="landing-eyebrow">تجربة مجانية فورية · 30 ثانية</span>
        <h2 id="mini-check-heading">جرّب فحص التوازن السريع لمشروعك الآن</h2>
        <p>
          اختر النقاط المتحققة فعلياً في مشروعك من هذه النقاط الـ 6 (عينة من أصل 30 سؤالاً في «
          <span className="brand-wordmark">ميزان</span>») وشاهد النتيجة تتحرك مباشرة قبل الاشتراك.
        </p>
      </div>

      <div className="mini-check-card">
        <div className="mini-check-list" role="group" aria-label="نقاط الفحص السريع">
          {MINI_ITEMS.map((item) => {
            const isChecked = selected.includes(item.id);
            return (
              <label
                key={item.id}
                className={`mini-check-item ${isChecked ? 'checked' : ''}`}
              >
                <input
                  type="checkbox"
                  checked={isChecked}
                  onChange={() => toggleItem(item.id)}
                />
                <span className="clean-checkbox" aria-hidden="true">
                  {isChecked && <Check size={12} strokeWidth={3} />}
                </span>
                <div className="mini-check-copy">
                  <div className="mini-check-top-line">
                    <strong>{item.title}</strong>
                    <span
                      className="mini-pillar-tag"
                      style={{ color: item.pillarColor, borderColor: `${item.pillarColor}33` }}
                    >
                      {item.pillarLabel}
                    </span>
                  </div>
                  <span className="mini-check-hint">{item.hint}</span>
                </div>
              </label>
            );
          })}
        </div>

        <aside className="mini-check-result" aria-live="polite">
          <div className="mini-result-top">
            <span className="mini-result-count" dir="ltr">
              {selected.length} / 6
            </span>
            {selected.length > 0 && (
              <button
                type="button"
                className="mini-reset-btn"
                onClick={() => setSelected([])}
              >
                <RotateCcw size={13} aria-hidden="true" />
                <span>إعادة</span>
              </button>
            )}
          </div>

          <div className="mini-gauge-wrap">
            <svg viewBox="0 0 200 118" className="mini-gauge-svg" aria-hidden="true">
              <path
                d="M 20 102 A 80 80 0 0 1 180 102"
                fill="none"
                stroke="#e8e2d8"
                strokeWidth="14"
                strokeLinecap="round"
              />
              <path
                d="M 20 102 A 80 80 0 0 1 180 102"
                fill="none"
                stroke={gaugeColor}
                strokeWidth="14"
                strokeLinecap="round"
                pathLength={100}
                strokeDasharray={`${result.score} 100`}
                style={{ transition: 'stroke-dasharray 0.35s ease, stroke 0.25s ease' }}
              />
              <g
                transform={`translate(100 102) rotate(${angle})`}
                style={{ transition: 'transform 0.35s ease' }}
              >
                <line
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="-60"
                  stroke="#161a22"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
                <circle cx="0" cy="0" r="6" fill="#161a22" />
              </g>
            </svg>

            <div className="mini-gauge-score">
              <strong>{result.score}%</strong>
              <span className={`mini-verdict-badge ${result.tone}`}>
                {result.tone === 'good' && <CheckCircle2 size={14} aria-hidden="true" />}
                {result.tone === 'warn' && <AlertTriangle size={14} aria-hidden="true" />}
                <span>{result.verdict}</span>
              </span>
            </div>
          </div>

          <div className="mini-pillars-bars">
            <div className="mini-bar-row">
              <span>الطلب والعميل</span>
              <div className="mini-bar-track">
                <div
                  className="mini-bar-fill"
                  style={{ width: `${result.desPct}%`, background: '#C86D3B' }}
                />
              </div>
              <small dir="ltr">{result.desPct}%</small>
            </div>
            <div className="mini-bar-row">
              <span>الربحية والمالية</span>
              <div className="mini-bar-track">
                <div
                  className="mini-bar-fill"
                  style={{ width: `${result.profPct}%`, background: '#1D7A5F' }}
                />
              </div>
              <small dir="ltr">{result.profPct}%</small>
            </div>
            <div className="mini-bar-row">
              <span>الاستدامة والنمو</span>
              <div className="mini-bar-track">
                <div
                  className="mini-bar-fill"
                  style={{ width: `${result.longPct}%`, background: '#4B4E9D' }}
                />
              </div>
              <small dir="ltr">{result.longPct}%</small>
            </div>
          </div>

          <p className={`mini-insight-box ${result.tone}`}>{result.insight}</p>

          <button
            type="button"
            className="btn-primary mini-cta-btn"
            onClick={() => {
              trackEvent('mini_check_complete', {
                checked_count: selected.length,
                score: result.score,
              });
              if (isSubscribed) {
                onGoToProjects();
              } else {
                onJoinClick();
              }
            }}
          >
            <Sparkles size={15} aria-hidden="true" />
            <span>
              {isSubscribed
                ? 'انتقل إلى مشاريعك للفحص الكامل'
                : 'أكمل الـ 30 نقطة وتدقيق الذكاء الاصطناعي'}
            </span>
            <ArrowLeft size={15} aria-hidden="true" />
          </button>
          <span className="mini-honest-note">
            هذا فحص مبدئي لـ 6 نقاط فقط — النسخة الكاملة تشمل 30 سؤالاً، المخطط النجمي، والقصة المتوقعة.
          </span>
        </aside>
      </div>
    </section>
  );
};
