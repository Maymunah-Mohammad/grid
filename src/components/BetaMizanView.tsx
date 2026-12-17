import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  CreditCard,
  FlaskConical,
  Loader2,
  Printer,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import {
  MIZAN_ELEMENTS,
  MIZAN_PILLARS,
  MIZAN_PILLAR_ORDER,
  MIZAN_PRICING_TIERS,
  analyzeMizanBeta,
} from '../data/mizanBeta24';
import {
  runMizanBetaAiReview,
  type MizanAiReviewResult,
  type MizanItemVerdict,
} from '../services/mizanAiReview';
import { BalanceGauge } from './BalanceGauge';

const BETA_STORAGE_KEY = 'mizan_beta_24_v1';

interface BetaSavedState {
  projectName: string;
  checkedIds: string[];
  notes: Record<string, string>;
  aiReview?: MizanAiReviewResult | null;
}

function loadBetaState(defaultName: string): BetaSavedState {
  try {
    const raw = localStorage.getItem(BETA_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<BetaSavedState>;
      return {
        projectName: typeof parsed.projectName === 'string' ? parsed.projectName : defaultName,
        checkedIds: Array.isArray(parsed.checkedIds) ? parsed.checkedIds : [],
        notes: parsed.notes && typeof parsed.notes === 'object' ? parsed.notes : {},
        aiReview: parsed.aiReview ?? null,
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    projectName: defaultName,
    checkedIds: [],
    notes: {},
    aiReview: null,
  };
}

const VERDICT_META: Record<
  MizanItemVerdict,
  { label: string; className: string }
> = {
  valid: { label: 'دليل قوي وممتثل', className: 'valid' },
  needs_proof: { label: 'يحتاج إثباتاً أوضح', className: 'needs_proof' },
  invalid: { label: 'غير دقيق — مُستبعد من الدرجة', className: 'invalid' },
};

interface BetaMizanViewProps {
  defaultProjectName?: string;
}

export const BetaMizanView: React.FC<BetaMizanViewProps> = ({
  defaultProjectName = 'استديو البيلاتس',
}) => {
  const [subTab, setSubTab] = useState<'framework' | 'pricing'>('framework');
  const [state, setState] = useState<BetaSavedState>(() =>
    loadBetaState(defaultProjectName)
  );
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(BETA_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage errors
    }
  }, [state]);

  const checkedSet = useMemo(() => new Set(state.checkedIds), [state.checkedIds]);

  const invalidIds = useMemo(() => {
    if (!state.aiReview) return [];
    return state.checkedIds.filter(
      (id) => state.aiReview?.itemReviews[id]?.verdict === 'invalid'
    );
  }, [state.aiReview, state.checkedIds]);

  const reviewCounts = useMemo(() => {
    if (!state.aiReview) return null;
    let valid = 0;
    let needsProof = 0;
    let invalid = 0;
    for (const id of state.checkedIds) {
      const v = state.aiReview.itemReviews[id]?.verdict;
      if (v === 'valid') valid += 1;
      else if (v === 'needs_proof') needsProof += 1;
      else if (v === 'invalid') invalid += 1;
    }
    return { valid, needsProof, invalid };
  }, [state.aiReview, state.checkedIds]);

  const analysis = useMemo(
    () => analyzeMizanBeta(state.projectName, state.checkedIds, invalidIds),
    [state.projectName, state.checkedIds, invalidIds]
  );

  const toggleElement = (id: string) => {
    setState((prev) => {
      const exists = prev.checkedIds.includes(id);
      const nextChecked = exists
        ? prev.checkedIds.filter((x) => x !== id)
        : [...prev.checkedIds, id];
      let nextReview = prev.aiReview ?? null;
      if (exists && nextReview?.itemReviews[id]) {
        const rest = { ...nextReview.itemReviews };
        delete rest[id];
        nextReview = { ...nextReview, itemReviews: rest };
      }
      return {
        ...prev,
        checkedIds: nextChecked,
        aiReview: nextChecked.length === 0 ? null : nextReview,
      };
    });
  };

  const updateNote = (id: string, value: string) => {
    setState((prev) => ({
      ...prev,
      notes: { ...prev.notes, [id]: value },
    }));
  };

  const handleReset = () => {
    setAiError(null);
    setState((prev) => ({
      ...prev,
      checkedIds: [],
      notes: {},
      aiReview: null,
    }));
  };

  const handleRunAiVerification = async () => {
    if (state.checkedIds.length === 0 || aiLoading) return;
    setAiError(null);
    setAiLoading(true);
    try {
      const result = await runMizanBetaAiReview({
        projectName: state.projectName,
        checkedIds: state.checkedIds,
        notes: state.notes,
      });
      setState((prev) => ({ ...prev, aiReview: result }));
    } catch (err) {
      setAiError(
        err instanceof Error ? err.message : 'تعذر الفحص بـ Gemini AI حالياً.'
      );
    } finally {
      setAiLoading(false);
    }
  };

  const handlePrintReport = () => {
    window.print();
  };

  return (
    <section className="beta-page" aria-labelledby="beta-page-title">
      {/* Top Calm Beta Banner */}
      <div className="beta-header">
        <div className="beta-brand-intro">
          <img
            src="/mizan-logo.png"
            alt="شعار ميزان — تقييم وتوازن المشاريع"
            className="beta-brand-logo"
          />
          <div>
            <div className="beta-badge-row">
              <span className="beta-pill">
                <FlaskConical size={13} aria-hidden="true" />
                نسخة تجريبية · منهجية مستقلة
              </span>
              <span className="beta-ip-pill">
                <ShieldCheck size={13} aria-hidden="true" />
                جاهزة للتوثيق في SAIP
              </span>
            </div>
            <h1 id="beta-page-title" className="page-title">
              منهجية «ميزان» للسوق السعودي والخليجي
            </h1>
            <p className="page-sub">
              مساحة تجريبية مستقلة لاختبار مصفوفة ميزان (٤ محاور × ٦ عناصر = ٢٤ عنصراً) مع فحص الأدلة بـ Gemini AI ومعاينة باقات التسعير.
            </p>
          </div>
        </div>

        <div className="beta-subtabs" role="tablist" aria-label="أقسام النسخة التجريبية">
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'framework'}
            className={`beta-subtab ${subTab === 'framework' ? 'active' : ''}`}
            onClick={() => setSubTab('framework')}
          >
            <Sparkles size={15} aria-hidden="true" />
            مصفوفة ميزان (24 عنصراً)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'pricing'}
            className={`beta-subtab ${subTab === 'pricing' ? 'active' : ''}`}
            onClick={() => setSubTab('pricing')}
          >
            <CreditCard size={15} aria-hidden="true" />
            نموذج الباقات والتسعير
          </button>
        </div>
      </div>

      {subTab === 'framework' ? (
        <div className="beta-framework-wrap">
          {/* Executive Summary + Live Balance Card (also prints cleanly as PDF!) */}
          <section className="beta-summary-card" aria-label="ملخص توازن ميزان">
            <div className="beta-summary-top">
              <div className="beta-project-field">
                <label htmlFor="beta-project-name">المشروع تحت التجربة:</label>
                <input
                  id="beta-project-name"
                  type="text"
                  className="input-clean beta-name-input"
                  value={state.projectName}
                  onChange={(e) =>
                    setState((prev) => ({ ...prev, projectName: e.target.value }))
                  }
                  placeholder="مثال: استديو البيلاتس"
                />
              </div>

              <div className="beta-summary-actions no-print">
                <button
                  type="button"
                  className="btn-ai btn-sm"
                  disabled={state.checkedIds.length === 0 || aiLoading}
                  onClick={() => void handleRunAiVerification()}
                  title={
                    state.checkedIds.length === 0
                      ? 'حدّدي عنصراً واحداً على الأقل لتفعيل فحص الذكاء الاصطناعي'
                      : 'فحص أسبابكِ وأدلتكِ بواسطة Gemini AI'
                  }
                >
                  {aiLoading ? (
                    <>
                      <Loader2 size={15} className="spin" aria-hidden="true" />
                      جارٍ فحص الأدلة بـ Gemini...
                    </>
                  ) : (
                    <>
                      <Sparkles size={15} aria-hidden="true" />
                      {state.aiReview
                        ? 'إعادة فحص الأدلة بـ Gemini AI'
                        : 'فحص الأدلة والمبرّرات بـ Gemini AI'}
                    </>
                  )}
                </button>

                <button
                  type="button"
                  className="btn-outline btn-sm"
                  onClick={handlePrintReport}
                >
                  <Printer size={15} aria-hidden="true" />
                  معاينة / حفظ تقرير PDF
                </button>
                {state.checkedIds.length > 0 && (
                  <button
                    type="button"
                    className="btn-outline btn-sm"
                    onClick={handleReset}
                  >
                    <RotateCcw size={14} aria-hidden="true" />
                    تصفير الاختيارات
                  </button>
                )}
              </div>
            </div>

            {/* AI Loading & Error Banners */}
            {aiLoading && (
              <div className="ai-status-banner loading" role="status" aria-live="polite">
                <Loader2 size={16} className="spin" aria-hidden="true" />
                <span>
                  يقرأ Gemini AI أسبابكِ وأدلتكِ في عناصر السوق والجدوى والامتثال والتشغيل ويُعدّ التقرير التنفيذي...
                </span>
              </div>
            )}

            {aiError && !aiLoading && (
              <div className="ai-status-banner error" role="alert">
                <XCircle size={16} aria-hidden="true" />
                <span>{aiError}</span>
                <button
                  type="button"
                  className="link-inline-btn"
                  onClick={() => void handleRunAiVerification()}
                >
                  إعادة المحاولة
                </button>
              </div>
            )}

            <div className="beta-metrics-grid">
              <div className="beta-gauge-box">
                <BalanceGauge
                  analysis={{
                    score: analysis.score,
                    verdict:
                      analysis.tone === 'balanced'
                        ? 'balanced'
                        : analysis.tone === 'caution'
                          ? 'medium'
                          : 'weak',
                    verdictLabel: analysis.label,
                  }}
                />
                <span className="beta-count-note" dir="ltr">
                  {state.checkedIds.length - invalidIds.length} / 24
                  {invalidIds.length > 0 ? ` (${invalidIds.length} مُستبعد)` : ''}
                </span>
              </div>

              <div className="beta-pillars-bars">
                {MIZAN_PILLAR_ORDER.map((pid) => {
                  const pillar = MIZAN_PILLARS[pid];
                  const stats = analysis.pillarScores[pid];
                  return (
                    <div key={pid} className="beta-bar-row">
                      <div className="beta-bar-head">
                        <span>{pillar.titleAr}</span>
                        <span dir="ltr">
                          {stats.checked}/{stats.total} ({stats.pct}%)
                        </span>
                      </div>
                      <div
                        className="beta-bar-track"
                        role="progressbar"
                        aria-label={pillar.titleAr}
                        aria-valuenow={stats.pct}
                        aria-valuemin={0}
                        aria-valuemax={100}
                      >
                        <div
                          className="beta-bar-fill"
                          style={{
                            width: `${stats.pct}%`,
                            backgroundColor: pillar.color,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="beta-diagnosis-box">
              <p className="beta-diagnosis-text">{analysis.summaryText}</p>
              {analysis.nextPriorityItems.length > 0 && (
                <div className="beta-next-chips">
                  <span className="beta-next-label">أهم ٣ أولويات تالية:</span>
                  {analysis.nextPriorityItems.map((el) => (
                    <span key={el.id} className="beta-next-chip">
                      {el.number}. {el.titleAr}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* AI Executive Report Panel (when Gemini has reviewed) */}
          {state.aiReview && (
            <section
              className="beta-ai-report-card"
              aria-labelledby="beta-ai-report-title"
            >
              <div className="beta-ai-report-head">
                <div>
                  <span className="beta-ai-tag">
                    <Sparkles size={13} aria-hidden="true" />
                    تقرير Gemini AI التنفيذي
                  </span>
                  <h2 id="beta-ai-report-title" className="beta-ai-report-title">
                    {state.aiReview.executiveTitle}
                  </h2>
                </div>

                {reviewCounts && (
                  <div className="beta-ai-counters">
                    <span className="beta-count-chip valid">
                      <CheckCircle2 size={13} aria-hidden="true" />
                      {reviewCounts.valid} دليل قوي
                    </span>
                    <span className="beta-count-chip needs_proof">
                      <AlertTriangle size={13} aria-hidden="true" />
                      {reviewCounts.needsProof} يحتاج إثباتاً
                    </span>
                    {reviewCounts.invalid > 0 && (
                      <span className="beta-count-chip invalid">
                        <XCircle size={13} aria-hidden="true" />
                        {reviewCounts.invalid} غير دقيق (مُستبعد)
                      </span>
                    )}
                  </div>
                )}
              </div>

              <div className="beta-ai-paragraphs">
                {state.aiReview.executiveParagraphs.map((para, idx) => (
                  <p key={idx}>{para}</p>
                ))}
              </div>

              <div className="beta-ai-two-col">
                {state.aiReview.risks.length > 0 && (
                  <div className="beta-ai-subbox risks">
                    <h3>
                      <ShieldAlert size={16} aria-hidden="true" />
                      مخاطر يجب تجنّبها حالياً
                    </h3>
                    <ul>
                      {state.aiReview.risks.map((risk, idx) => (
                        <li key={idx}>
                          <strong>{risk.title}:</strong> {risk.reason}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {state.aiReview.nextActions.length > 0 && (
                  <div className="beta-ai-subbox actions">
                    <h3>
                      <CheckCircle2 size={16} aria-hidden="true" />
                      الخطوات العملية التالية
                    </h3>
                    <ol>
                      {state.aiReview.nextActions.map((act, idx) => (
                        <li key={idx}>{act}</li>
                      ))}
                    </ol>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* 4 Pillars × 6 Elements = 24 Original Saudi/Gulf Checklist */}
          <div className="beta-pillars-grid">
            {MIZAN_PILLAR_ORDER.map((pid) => {
              const pillar = MIZAN_PILLARS[pid];
              const stats = analysis.pillarScores[pid];
              return (
                <article key={pid} className="beta-pillar-card">
                  <header className="beta-pillar-head">
                    <div>
                      <h2 className="beta-pillar-title" style={{ color: pillar.color }}>
                        {pillar.titleAr}
                      </h2>
                      <p className="beta-pillar-sub">{pillar.subtitleAr}</p>
                    </div>
                    <span className="beta-pillar-badge" dir="ltr">
                      {stats.checked}/{stats.total}
                    </span>
                  </header>

                  <div className="beta-items-list">
                    {pillar.elementIds.map((eid) => {
                      const el = MIZAN_ELEMENTS[eid];
                      const isChecked = checkedSet.has(eid);
                      const review = isChecked ? state.aiReview?.itemReviews[eid] : undefined;
                      const meta = review ? VERDICT_META[review.verdict] : null;
                      return (
                        <div
                          key={eid}
                          className={`beta-item-row ${isChecked ? 'checked' : ''} ${review ? `verdict-${review.verdict}` : ''}`}
                        >
                          <label className="beta-item-check-label">
                            <input
                              type="checkbox"
                              className="sr-only"
                              checked={isChecked}
                              onChange={() => toggleElement(eid)}
                            />
                            <span
                              className={`beta-checkbox-box ${isChecked ? 'checked' : ''}`}
                              aria-hidden="true"
                            >
                              {isChecked && <Check size={13} strokeWidth={3} />}
                            </span>
                            <span className="beta-item-text">
                              <strong>
                                {el.number}. {el.titleAr}
                              </strong>
                              <span>{el.hintAr}</span>
                            </span>
                          </label>

                          {isChecked && (
                            <div className="beta-note-wrap">
                              <label htmlFor={`beta-note-${eid}`} className="sr-only">
                                دليلكِ أو ملاحظتكِ على {el.titleAr}
                              </label>
                              <input
                                id={`beta-note-${eid}`}
                                type="text"
                                className="beta-note-input"
                                value={state.notes[eid] ?? ''}
                                onChange={(e) => updateNote(eid, e.target.value)}
                                placeholder="اكتبي دليلكِ المختصر هنا (مثال: رقم، ترخيص، أو ممارسة فعلية)..."
                              />

                              {review && meta && (
                                <div className={`beta-item-verdict-box ${meta.className}`}>
                                  <div className="beta-item-verdict-top">
                                    <span className={`verdict-chip ${meta.className}`}>
                                      {meta.label}
                                    </span>
                                    {review.verdict === 'invalid' && (
                                      <button
                                        type="button"
                                        className="uncheck-invalid-btn no-print"
                                        onClick={() => toggleElement(eid)}
                                      >
                                        إلغاء التحديد
                                      </button>
                                    )}
                                  </div>
                                  <p className="beta-item-feedback">{review.feedback}</p>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      ) : (
        /* Pricing Tiers Preview (Hybrid Model) */
        <div className="beta-pricing-wrap">
          <div className="beta-pricing-grid">
            {MIZAN_PRICING_TIERS.map((tier) => (
              <article
                key={tier.id}
                className={`beta-pricing-card ${tier.highlighted ? 'highlighted' : ''}`}
              >
                {tier.badgeAr && <span className="beta-tier-badge">{tier.badgeAr}</span>}
                <h2 className="beta-tier-name">{tier.nameAr}</h2>
                <div className="beta-tier-price">{tier.priceAr}</div>
                <p className="beta-tier-cadence">{tier.cadenceAr}</p>
                <p className="beta-tier-audience">{tier.audienceAr}</p>

                <ul className="beta-tier-features">
                  {tier.features.map((feat) => (
                    <li key={feat}>
                      <CheckCircle2 size={15} aria-hidden="true" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>

                <div className="beta-tier-footer">
                  <span className="beta-coming-note">
                    معاينة تجريبية — سيتم ربط بوابة الدفع (مدى / Apple Pay) عند الإطلاق
                  </span>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {/* Attribution & IP-safe Footer Note */}
      <footer className="beta-footnote">
        <strong>عن منهجية ميزان:</strong> مصفوفة تقييم تجارية عربية مستقلة ومخصّصة لبيئة الأعمال السعودية والخليجية (24 عنصراً عبر 4 محاور)، مستوحاة من مفاهيم التقييم الهيكلي للأعمال مع تطوير مستقل قابل للتوثيق التجاري.
      </footer>
    </section>
  );
};
