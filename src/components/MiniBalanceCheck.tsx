import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Lightbulb,
  Loader2,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { trackEvent } from '../services/analytics';

type MiniPillar = 'desirability' | 'profitability' | 'longevity';
type MiniVerdict = 'valid' | 'needs_proof' | 'invalid';

interface MiniItem {
  id: 'goals' | 'price' | 'retention';
  pillar: MiniPillar;
  pillarLabel: string;
  pillarColor: string;
  title: string;
  hint: string;
  placeholder: string;
}

interface MiniAiReview {
  id: string;
  verdict: MiniVerdict;
  feedback: string;
  suggestions?: string[];
}

const MINI_ITEMS: MiniItem[] = [
  {
    id: 'goals',
    pillar: 'desirability',
    pillarLabel: 'الطلب والعميل',
    pillarColor: '#C86D3B',
    title: 'هدف العميل واضح ومجرّب',
    hint: 'النتيجة الفعلية التي يدفع العميل لأجلها محددة ومختبرة في السوق',
    placeholder: 'مثال : جرّبنا المنتج مع 20 عميلاً وعرفنا بالضبط سبب شرائهم...',
  },
  {
    id: 'price',
    pillar: 'profitability',
    pillarLabel: 'الربحية والمالية',
    pillarColor: '#1D7A5F',
    title: 'التسعير والهامش مدروسان',
    hint: 'سعر يحقق هامش ربح صحياً دون الاعتماد على خصومات متكررة',
    placeholder: 'مثال : حسبنا التكلفة كاملة ووضعنا سعراً يترك هامش ربح واضحاً بدون خصومات...',
  },
  {
    id: 'retention',
    pillar: 'longevity',
    pillarLabel: 'الاستدامة والنمو',
    pillarColor: '#4B4E9D',
    title: 'خطة احتفاظ وعودة للعميل',
    hint: 'تجربة ما بعد البيع تعيد العميل للشراء دون الاعتماد على الإعلانات فقط',
    placeholder: 'مثال : العملاء يعودون للشراء باستمرار لأن الخدمة مرتبطة باحتياج متكرر...',
  },
];

const VERDICT_META: Record<
  MiniVerdict,
  { label: string; className: string }
> = {
  valid: { label: 'تبرير صحيح', className: 'valid' },
  needs_proof: { label: 'يحتاج دليلاً أوضح', className: 'needs-proof' },
  invalid: { label: 'تبرير غير صحيح', className: 'invalid' },
};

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
  const [projectIdea, setProjectIdea] = useState('');
  const [selected, setSelected] = useState<Array<MiniItem['id']>>([]);
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [aiReviews, setAiReviews] = useState<Record<string, MiniAiReview>>({});
  const [aiSummary, setAiSummary] = useState<string>('');
  const [analyzing, setAnalyzing] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const trackedInteractRef = useRef(false);

  const toggleItem = (id: MiniItem['id']) => {
    setAiError(null);
    setSelected((prev) => {
      const exists = prev.includes(id);
      const next = exists ? prev.filter((x) => x !== id) : [...prev, id];
      if (!trackedInteractRef.current && next.length > 0) {
        trackedInteractRef.current = true;
        trackEvent('mini_check_interact', { checked_count: next.length });
      }
      if (exists) {
        setAiReviews((old) => {
          if (!old[id]) return old;
          const copy = { ...old };
          delete copy[id];
          return copy;
        });
      }
      return next;
    });
  };

  const handleReasonChange = (id: MiniItem['id'], value: string) => {
    setReasons((prev) => ({ ...prev, [id]: value }));
    setAiError(null);
    // Clear stale verdict on edited item so user knows they can re-run AI
    setAiReviews((prev) => {
      if (!prev[id]) return prev;
      const copy = { ...prev };
      delete copy[id];
      return copy;
    });
  };

  const handleReset = () => {
    setProjectIdea('');
    setSelected([]);
    setReasons({});
    setAiReviews({});
    setAiSummary('');
    setAiError(null);
  };

  const handleAnalyzeReasons = async () => {
    if (selected.length === 0 || analyzing) return;
    setAiError(null);
    setAnalyzing(true);
    trackEvent('mini_check_ai_analyze', {
      checked_count: selected.length,
      with_reason_count: selected.filter((id) => (reasons[id] || '').trim().length > 0).length,
    });

    try {
      const response = await fetch('/api/mini-analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectIdea: projectIdea.trim(),
          items: selected.map((id) => ({
            id,
            reason: (reasons[id] || '').trim(),
          })),
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data?.error || 'تعذر تحليل التبرير حالياً. حاول مرة أخرى.');
      }

      const nextReviews: Record<string, MiniAiReview> = {};
      if (Array.isArray(data?.reviews)) {
        for (const rev of data.reviews) {
          if (rev?.id && rev?.verdict && rev?.feedback) {
            const suggestions = Array.isArray(rev.suggestions)
              ? rev.suggestions
                  .filter((s: unknown): s is string => typeof s === 'string' && s.trim().length > 0)
                  .map((s: string) => s.trim())
                  .slice(0, 2)
              : [];
            nextReviews[String(rev.id)] = {
              id: String(rev.id),
              verdict: rev.verdict as MiniVerdict,
              feedback: String(rev.feedback),
              suggestions,
            };
          }
        }
      }
      setAiReviews(nextReviews);
      setAiSummary(typeof data?.summary === 'string' ? data.summary : '');
    } catch (err: unknown) {
      setAiError(
        err instanceof Error ? err.message : 'تعذر تحليل التبرير حالياً. حاول مرة أخرى.'
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const hasAiReview = Object.keys(aiReviews).length > 0;

  const result = useMemo(() => {
    const creditFor = (id: MiniItem['id']): number => {
      if (!selected.includes(id)) return 0;
      const rev = aiReviews[id];
      if (!rev) return 100;
      if (rev.verdict === 'valid') return 100;
      if (rev.verdict === 'needs_proof') return 50;
      return 0;
    };

    const desPct = creditFor('goals');
    const profPct = creditFor('price');
    const longPct = creditFor('retention');

    const avg = (desPct + profPct + longPct) / 3;
    const spread = Math.max(desPct, profPct, longPct) - Math.min(desPct, profPct, longPct);
    const score =
      selected.length === 0
        ? 0
        : desPct === 0 && profPct === 0 && longPct === 0
          ? 0
          : Math.max(5, Math.round(avg - spread * 0.18));

    const reviewedList = selected
      .map((id) => aiReviews[id])
      .filter((r): r is MiniAiReview => Boolean(r));
    const invalidCount = reviewedList.filter((r) => r.verdict === 'invalid').length;
    const needsProofCount = reviewedList.filter((r) => r.verdict === 'needs_proof').length;
    const validCount = reviewedList.filter((r) => r.verdict === 'valid').length;

    let verdict = 'ابدأ بتحديد النقاط';
    let tone: 'neutral' | 'warn' | 'good' = 'neutral';
    let insight =
      'اختر من النقاط الـ 3، اكتب تبريرك لكل نقطة، ثم اضغط على زر المراجعة ليريك الذكاء الاصطناعي تقييمه مباشرة.';

    if (selected.length > 0) {
      if (reviewedList.length > 0) {
        if (invalidCount > 0) {
          verdict = 'يوجد تبرير غير صحيح';
          tone = 'warn';
        } else if (needsProofCount > 0 || score < 78) {
          verdict = 'يحتاج دليلاً أوضح';
          tone = 'warn';
        } else if (validCount === 3) {
          verdict = 'تبرير متوازن ومدعوم بدليل';
          tone = 'good';
        } else {
          verdict = 'تبرير مقبول — الفحص غير مكتمل';
          tone = 'warn';
        }
        insight =
          aiSummary ||
          'راجع تفسير الذكاء الاصطناعي تحت كل نقطة، وأكمل باقي الـ 30 نقطة في النسخة الكاملة.';
      } else if (desPct > 0 && profPct === 0) {
        verdict = 'توازن غير مكتمل — خطر مالي';
        tone = 'warn';
        insight =
          'اخترت نقطة الطلب والعميل بدون التسعير والهامش؛ اكتب تبريرك واضغط على التحليل بالذكاء الاصطناعي للتأكد من صحة الأساس.';
      } else if (profPct > 0 && desPct === 0) {
        verdict = 'تسعير يحتاج إثبات طلب';
        tone = 'warn';
        insight =
          'التسعير وحده لا يكفي دون التأكد من هدف العميل؛ اكتب تبريرك وجرّب مراجعة الذكاء الاصطناعي الآن.';
      } else if (desPct > 0 && profPct > 0 && longPct === 0) {
        verdict = 'بداية جيدة — الاستدامة غائبة';
        tone = 'warn';
        insight =
          'الطلب والربحية حاضران، لكن غياب خطة الاحتفاظ بالعميل يرفع الاعتماد على الإعلانات. اكتب تبريرك واختبره بالذكاء الاصطناعي.';
      } else if (score >= 78) {
        verdict = 'النقاط الـ 3 محددة — اختبر التبرير';
        tone = 'good';
        insight =
          'اكتب تبريرك تحت كل نقطة واضغط «مراجعة التبرير بالذكاء الاصطناعي» لتتأكد أنها مبنية على دليل فعلي لا افتراضات.';
      } else {
        verdict = 'فحص مبدئي غير مكتمل';
        tone = 'warn';
        insight =
          'اكتب تبريرك للنقاط التي اخترتها وشغّل التحليل بالذكاء الاصطناعي لترى التفسير فوراً.';
      }
    }

    return { desPct, profPct, longPct, score, verdict, tone, insight };
  }, [selected, aiReviews, aiSummary]);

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
        <span className="landing-eyebrow">تجربة مجانية · 3 نقاط بالذكاء الاصطناعي</span>
        <h2 id="mini-check-heading">جرّب فحص التبرير بالذكاء الاصطناعي الآن</h2>
        <p>
          اختر النقاط المتحققة في مشروعك من هذه النقاط الـ 3، اكتب تبريرك تحت كل نقطة، وشاهد كيف يفسّر الذكاء الاصطناعي صحة اختيارك قبل الاشتراك.
        </p>
      </div>

      <div className="mini-check-card">
        <div className="mini-check-left">
          <div className="mini-project-field">
            <label htmlFor="mini-project-idea">فكرة مشروعك بسطر واحد (اختياري)</label>
            <input
              id="mini-project-idea"
              type="text"
              className="input-clean mini-project-input"
              maxLength={250}
              value={projectIdea}
              onChange={(e) => setProjectIdea(e.target.value)}
              placeholder="مثال : مخبز، نادي رياضي، مكتب مقاولات، متجر إلكتروني..."
            />
          </div>

          <div className="mini-check-list" role="group" aria-label="نقاط الفحص السريع الثلاث">
            {MINI_ITEMS.map((item) => {
              const isChecked = selected.includes(item.id);
              const review = aiReviews[item.id];
              const verdictMeta = review ? VERDICT_META[review.verdict] : null;
              const reasonId = `mini-reason-${item.id}`;

              return (
                <div
                  key={item.id}
                  className={`mini-check-item ${isChecked ? 'checked' : ''} ${
                    review ? `reviewed-${review.verdict}` : ''
                  }`}
                >
                  <label className="mini-check-toggle">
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
                          style={{
                            color: item.pillarColor,
                            borderColor: `${item.pillarColor}33`,
                          }}
                        >
                          {item.pillarLabel}
                        </span>
                      </div>
                      <span className="mini-check-hint">{item.hint}</span>
                    </div>
                  </label>

                  {isChecked && (
                    <div className="mini-reason-wrap">
                      <label htmlFor={reasonId} className="mini-reason-label">
                        ما دليلك أو تبريرك لاختيار هذه النقطة؟
                      </label>
                      <textarea
                        id={reasonId}
                        className="textarea-clean mini-reason-input"
                        rows={2}
                        maxLength={300}
                        value={reasons[item.id] || ''}
                        onChange={(e) => handleReasonChange(item.id, e.target.value)}
                        placeholder={item.placeholder}
                      />

                      {review && verdictMeta && (
                        <div
                          className={`mini-ai-review ${verdictMeta.className}`}
                          role="status"
                          aria-live="polite"
                        >
                          <div className="mini-ai-review-head">
                            {review.verdict === 'valid' && (
                              <CheckCircle2 size={15} aria-hidden="true" />
                            )}
                            {review.verdict === 'needs_proof' && (
                              <AlertTriangle size={15} aria-hidden="true" />
                            )}
                            {review.verdict === 'invalid' && (
                              <XCircle size={15} aria-hidden="true" />
                            )}
                            <strong>{verdictMeta.label}</strong>
                          </div>
                          <p>{review.feedback}</p>
                          {review.suggestions && review.suggestions.length > 0 && (
                            <div className="ai-suggestions-box compact">
                              <div className="ai-suggestions-head">
                                <Lightbulb size={13} aria-hidden="true" />
                                <strong>حلول مقترحة للتصوّر</strong>
                              </div>
                              <p className="ai-suggestions-disclaimer">
                                أمثلة قد لا تناسب مشروعك حرفياً، لكنها تساعدك على التصور والوصول لحل أفضل.
                              </p>
                              <ul className="ai-suggestions-list">
                                {review.suggestions.map((sug, idx) => (
                                  <li key={idx}>{sug}</li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {aiError && (
            <div className="login-error" role="alert">
              <ShieldAlert size={16} aria-hidden="true" />
              <span>{aiError}</span>
            </div>
          )}

          <div className="mini-analyze-bar">
            <button
              type="button"
              className="btn-primary mini-analyze-btn"
              disabled={selected.length === 0 || analyzing}
              onClick={handleAnalyzeReasons}
            >
              {analyzing ? (
                <>
                  <Loader2 size={16} className="spin" aria-hidden="true" />
                  <span>جارٍ قراءة وتفسير تبريرك...</span>
                </>
              ) : (
                <>
                  <Sparkles size={16} aria-hidden="true" />
                  <span>
                    {hasAiReview
                      ? 'إعادة مراجعة التبرير بالذكاء الاصطناعي'
                      : 'مراجعة التبرير بالذكاء الاصطناعي'}
                  </span>
                </>
              )}
            </button>
          </div>
        </div>

        <aside className="mini-check-result" aria-live="polite">
          <div className="mini-result-top">
            <span className="mini-result-count" dir="ltr">
              {selected.length} / 3
            </span>
            {(selected.length > 0 || projectIdea.trim().length > 0) && (
              <button
                type="button"
                className="mini-reset-btn"
                onClick={handleReset}
              >
                <RotateCcw size={14} aria-hidden="true" />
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

          <div className={`mini-insight-box ${result.tone}`}>
            {hasAiReview && (
              <span className="mini-insight-ai-tag">
                <Sparkles size={12} aria-hidden="true" />
                خلاصة الذكاء الاصطناعي
              </span>
            )}
            <p>{result.insight}</p>
          </div>

          <button
            type="button"
            className="btn-outline mini-cta-btn"
            onClick={() => {
              trackEvent('mini_check_complete', {
                checked_count: selected.length,
                score: result.score,
                ai_reviewed: hasAiReview,
              });
              if (isSubscribed) {
                onGoToProjects();
              } else {
                onJoinClick();
              }
            }}
          >
            <span>
              {isSubscribed
                ? 'انتقل إلى مشاريعك للفحص الكامل'
                : 'أكمل الـ 30 نقطة المتبقية في النسخة الكاملة'}
            </span>
            <ArrowLeft size={15} aria-hidden="true" />
          </button>
          <span className="mini-honest-note">
            هذه تجربة سريعة لـ 3 نقاط فقط — النسخة الكاملة تشمل 33 سؤالاً، تدقيق مبرّراتك، والقصة المتوقعة.
          </span>
        </aside>
      </div>
    </section>
  );
};
