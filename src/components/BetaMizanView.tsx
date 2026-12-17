import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  CreditCard,
  FlaskConical,
  Printer,
  RotateCcw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  MIZAN_ELEMENTS,
  MIZAN_PILLARS,
  MIZAN_PILLAR_ORDER,
  MIZAN_PRICING_TIERS,
  analyzeMizanBeta,
} from '../data/mizanBeta24';
import { BalanceGauge } from './BalanceGauge';

const BETA_STORAGE_KEY = 'mizan_beta_24_v1';

interface BetaSavedState {
  projectName: string;
  checkedIds: string[];
  notes: Record<string, string>;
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
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    projectName: defaultName,
    checkedIds: [],
    notes: {},
  };
}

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

  useEffect(() => {
    try {
      localStorage.setItem(BETA_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage errors
    }
  }, [state]);

  const checkedSet = useMemo(() => new Set(state.checkedIds), [state.checkedIds]);
  const analysis = useMemo(
    () => analyzeMizanBeta(state.projectName, state.checkedIds),
    [state.projectName, state.checkedIds]
  );

  const toggleElement = (id: string) => {
    setState((prev) => {
      const exists = prev.checkedIds.includes(id);
      return {
        ...prev,
        checkedIds: exists
          ? prev.checkedIds.filter((x) => x !== id)
          : [...prev.checkedIds, id],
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
    setState((prev) => ({
      ...prev,
      checkedIds: [],
      notes: {},
    }));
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
              مساحة تجريبية مستقلة لاختبار مصفوفة ميزان (٤ محاور × ٦ عناصر = ٢٤ عنصراً) ومعاينة باقات التسعير قبل إطلاقها للجمهور.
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
                  {state.checkedIds.length} / 24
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
                      return (
                        <div
                          key={eid}
                          className={`beta-item-row ${isChecked ? 'checked' : ''}`}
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
