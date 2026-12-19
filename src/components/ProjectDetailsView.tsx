import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  Edit3,
  Loader2,
  MessageSquareHeart,
  Send,
  ShieldAlert,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  XCircle,
} from 'lucide-react';
import { GRID_ITEMS, STAGE_LABELS } from '../data/grid27';
import { analyzeProject } from '../engine/storyEngine';
import type { GridItemId, Project, ToolFeedback } from '../types/project';
import { BalanceGauge } from './BalanceGauge';
import { StarPlot } from './StarPlot';

interface ProjectDetailsViewProps {
  project: Project;
  aiReady: boolean;
  aiLoading: boolean;
  aiError: string | null;
  onBackToProjects: () => void;
  onEditChecklist: () => void;
  onToggleItem: (itemId: GridItemId) => void;
  onRunAiReview: () => void;
  onSubmitToolFeedback: (feedback: ToolFeedback) => Promise<void>;
}

export const ProjectDetailsView: React.FC<ProjectDetailsViewProps> = ({
  project,
  aiReady,
  aiLoading,
  aiError,
  onBackToProjects,
  onEditChecklist,
  onToggleItem,
  onRunAiReview,
  onSubmitToolFeedback,
}) => {
  const analysis = analyzeProject(project);
  const aiReview = project.aiReview;

  const [fbRating, setFbRating] = useState<'positive' | 'negative' | null>(
    project.toolFeedback?.rating ?? null
  );
  const [fbComment, setFbComment] = useState(project.toolFeedback?.comment ?? '');
  const [fbEditing, setFbEditing] = useState(!project.toolFeedback);
  const [fbSubmitting, setFbSubmitting] = useState(false);
  const [fbError, setFbError] = useState<string | null>(null);

  useEffect(() => {
    setFbRating(project.toolFeedback?.rating ?? null);
    setFbComment(project.toolFeedback?.comment ?? '');
    setFbEditing(!project.toolFeedback);
    setFbError(null);
  }, [project.id, project.toolFeedback]);

  const handleFeedbackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fbRating || fbSubmitting) return;
    setFbError(null);
    setFbSubmitting(true);
    try {
      await onSubmitToolFeedback({
        rating: fbRating,
        comment: fbComment.trim(),
        submittedAt: new Date().toISOString(),
      });
      setFbEditing(false);
    } catch (err: unknown) {
      setFbError(err instanceof Error ? err.message : 'تعذر حفظ تقييمكِ حالياً.');
    } finally {
      setFbSubmitting(false);
    }
  };

  const reviewedEntries = project.checkedItems
    .map((id) => ({
      id,
      item: GRID_ITEMS[id],
      reason: project.reasons?.[id] ?? '',
      review: aiReview?.itemReviews[id] ?? null,
    }))
    .filter((entry) => entry.review !== null || entry.reason.trim().length > 0);

  const invalidCount = reviewedEntries.filter((e) => e.review?.verdict === 'invalid').length;
  const validCount = reviewedEntries.filter((e) => e.review?.verdict === 'valid').length;

  return (
    <div className="details-page">
      {/* Top Calm Header */}
      <div className="details-top">
        <div>
          <button type="button" className="back-link" onClick={onBackToProjects}>
            <ArrowRight size={15} />
            العودة إلى المشاريع
          </button>
          <div className="details-title-row">
            <h1 className="details-h1">{project.name}</h1>
            <span className="stage-pill">{STAGE_LABELS[project.stage].title}</span>
            <span className="checked-count-tag" dir="ltr">
              {project.checkedItems.length}/30
            </span>
          </div>
          {project.idea && <p className="details-idea">{project.idea}</p>}
        </div>

        <div className="details-top-actions">
          {project.checkedItems.length > 0 && aiReady && (
            <button
              type="button"
              className="btn-ai"
              disabled={aiLoading}
              onClick={onRunAiReview}
            >
              {aiLoading ? (
                <>
                  <Loader2 size={15} className="spin" />
                  ندقق الاختيارات بـ Gemini…
                </>
              ) : (
                <>
                  <Sparkles size={15} />
                  {aiReview
                    ? 'أعِد التدقيق بالذكاء الاصطناعي'
                    : 'دقّق الاختيارات بـ Gemini AI'}
                </>
              )}
            </button>
          )}
          <button type="button" className="btn-outline" onClick={onEditChecklist}>
            <Edit3 size={15} aria-hidden="true" />
            تعديل الـ 30 نقطة
          </button>
        </div>
      </div>

      {/* Loading or Error Banner */}
      {aiLoading && (
        <div className="ai-status-banner loading" role="status" aria-live="polite">
          <Loader2 size={16} className="spin" aria-hidden="true" />
          <span>
            يقرأ Gemini تفاصيل «{project.name}» ومبرّراتك الآن؛ ثوانٍ وتظهر النتيجة…
          </span>
        </div>
      )}

      {aiError && !aiLoading && (
        <div className="ai-status-banner error" role="alert">
          <XCircle size={16} aria-hidden="true" />
          <span>{aiError}</span>
          {aiReady && (
            <button type="button" className="link-inline-btn" onClick={onRunAiReview}>
              إعادة المحاولة
            </button>
          )}
        </div>
      )}

      {/* Visual Pair: Balance Gauge + Star Plot */}
      <div className="details-visuals-grid">
        <section className="clean-card visual-card">
          <h3 className="card-heading">ميزان التوازن</h3>
          <BalanceGauge analysis={analysis} size="full" />
          {invalidCount > 0 && (
            <p className="invalid-excluded-note">
              استُبعدت اختيارات غير دقيقة ({invalidCount}) من الميزان والنجمة حتى تبقى الصورة صادقة.
            </p>
          )}
        </section>

        <section className="clean-card visual-card">
          <h3 className="card-heading">المخطط النجمي (ميزان)</h3>
          <StarPlot analysis={analysis} size="full" />
        </section>
      </div>

      {/* The Narrative Story */}
      <section className="clean-card story-card">
        <div className="card-head-icon">
          <span className="soft-icon navy">
            <BookOpen size={18} />
          </span>
          <div className="story-head-text">
            <div className="eyebrow-row">
              <span className="eyebrow">القصة المتوقعة بناءً على اختياراتك</span>
              {aiReview && (
                <span className="ai-badge">
                  <Sparkles size={11} />
                  تحليل مخصّص · Gemini
                </span>
              )}
            </div>
            <h3 className="story-heading">{analysis.storyTitle}</h3>
          </div>
        </div>

        <div className="story-body">
          {analysis.storyParagraphs.map((para, idx) => (
            <p key={idx}>{para}</p>
          ))}
        </div>
      </section>

      {/* AI Verification of User's Checks & Justifications */}
      {reviewedEntries.length > 0 && (
        <section className="clean-card review-card">
          <div className="review-head">
            <div>
              <h3 className="card-heading">تدقيق اختياراتك ومبرّراتك</h3>
              <p className="card-sub">
                {aiReview
                  ? `نتائج التدقيق: ${validCount} صحيح${invalidCount > 0 ? ` · ${invalidCount} غير دقيق` : ''}.`
                  : 'كتبت مبرّراتك — اضغط «دقّق الاختيارات بـ Gemini AI» بالأعلى لفحص صحتها.'}
              </p>
            </div>
          </div>

          <div className="review-list">
            {reviewedEntries.map(({ id, item, reason, review }) => {
              const verdict = review?.verdict;
              return (
                <div
                  key={id}
                  className={`review-row ${verdict ? `verdict-${verdict}` : 'verdict-pending'}`}
                >
                  <div className="review-row-top">
                    <div className="review-item-title">
                      <strong>{item.titleAr}</strong>
                      <small>{item.bookTerm}</small>
                    </div>

                    {verdict === 'valid' && (
                      <span className="verdict-chip valid">
                        <CheckCircle2 size={13} />
                        Check صحيح
                      </span>
                    )}
                    {verdict === 'needs_proof' && (
                      <span className="verdict-chip needs_proof">
                        <AlertTriangle size={13} />
                        يحتاج إثبات أوضح
                      </span>
                    )}
                    {verdict === 'invalid' && (
                      <span className="verdict-chip invalid">
                        <XCircle size={13} />
                        Check غير صحيح
                      </span>
                    )}
                    {!verdict && (
                      <span className="verdict-chip pending">بانتظار مراجعة AI</span>
                    )}
                  </div>

                  {reason && (
                    <p className="review-user-quote">
                      <span>مبرّرك:</span> «{reason}»
                    </p>
                  )}

                  {review && (
                    <div className="review-feedback-line">
                      <p>{review.feedback}</p>
                      {verdict === 'invalid' && (
                        <button
                          type="button"
                          className="uncheck-invalid-btn"
                          onClick={() => onToggleItem(id)}
                        >
                          إلغاء هذا الـ Check
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Bottom Pair: What to Avoid + Quick Next Steps */}
      <div className="details-bottom-grid">
        <section className="clean-card avoid-card">
          <div className="card-head-icon">
            <span className="soft-icon crimson">
              <ShieldAlert size={18} />
            </span>
            <div>
              <h3 className="card-heading-inline">وش اللي يفترض أتجنبه حالياً؟</h3>
            </div>
          </div>

          <ul className="avoid-list">
            {analysis.avoidList.map((item) => (
              <li key={item.id}>
                <strong>{item.title}</strong>
                <span>{item.reason}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="clean-card next-card">
          <h3 className="card-heading">الخطوات التالية الصح</h3>
          <p className="card-sub">
            حدّد أي خطوة أنجزتها الآن لتتحدّث النجمة والميزان فوراً.
          </p>

          {analysis.nextSteps.length === 0 ? (
            <p className="all-done-note">اكتملت كل النقاط الأساسية لمرحلتك!</p>
          ) : (
            <div className="details-next-list">
              {analysis.nextSteps.map((step) => (
                <label key={step.itemId} className="details-next-item">
                  <input
                    type="checkbox"
                    checked={false}
                    onChange={() => onToggleItem(step.itemId)}
                  />
                  <span className="clean-checkbox">
                    <Check size={12} strokeWidth={3} />
                  </span>
                  <div>
                    <strong>{step.label}</strong>
                    <span>{step.whyShort}</span>
                  </div>
                </label>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Post-Gemini Tool Feedback Card */}
      {aiReview && (
        <section
          className="clean-card tool-feedback-card"
          aria-labelledby="tool-feedback-title"
        >
          <div className="card-head-icon">
            <span className="soft-icon navy" aria-hidden="true">
              <MessageSquareHeart size={18} />
            </span>
            <div>
              <h3 id="tool-feedback-title" className="card-heading-inline">
                كيف كانت تجربتك مع «ميزان»؟
              </h3>
              <p className="card-sub">
                بعد قراءة تقييم Gemini لمشروعك، شاركنا رأيك لنطوّر الأداة.
              </p>
            </div>
          </div>

          {!fbEditing && project.toolFeedback ? (
            <div className="feedback-thanks-box" role="status" aria-live="polite">
              <div className="feedback-thanks-top">
                <span
                  className={`feedback-saved-pill ${project.toolFeedback.rating}`}
                >
                  {project.toolFeedback.rating === 'positive' ? (
                    <>
                      <ThumbsUp size={14} aria-hidden="true" />
                      تقييم إيجابي
                    </>
                  ) : (
                    <>
                      <ThumbsDown size={14} aria-hidden="true" />
                      تقييم سلبي
                    </>
                  )}
                </span>
                <button
                  type="button"
                  className="link-inline-btn"
                  onClick={() => setFbEditing(true)}
                >
                  عدّل التقييم
                </button>
              </div>
              <p className="feedback-thanks-msg">
                يعطيك العافية! وصلنا تقييمك، ونستفيد منه في تطوير «ميزان».
              </p>
              {project.toolFeedback.comment && (
                <p className="feedback-saved-comment">
                  <span>ملاحظتك:</span> «{project.toolFeedback.comment}»
                </p>
              )}
            </div>
          ) : (
            <form className="feedback-form" onSubmit={handleFeedbackSubmit}>
              <div
                className="feedback-rating-row"
                role="radiogroup"
                aria-label="تقييم الأداة"
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={fbRating === 'positive'}
                  className={`feedback-rate-btn positive ${fbRating === 'positive' ? 'active' : ''}`}
                  onClick={() => setFbRating('positive')}
                >
                  <ThumbsUp size={17} aria-hidden="true" />
                  <span>مفيد ودقيق</span>
                </button>

                <button
                  type="button"
                  role="radio"
                  aria-checked={fbRating === 'negative'}
                  className={`feedback-rate-btn negative ${fbRating === 'negative' ? 'active' : ''}`}
                  onClick={() => setFbRating('negative')}
                >
                  <ThumbsDown size={17} aria-hidden="true" />
                  <span>يحتاج تحسين</span>
                </button>
              </div>

              <div className="form-field">
                <label htmlFor="tool-feedback-comment">
                  ملاحظاتك أو اقتراحاتك (اختياري)
                </label>
                <textarea
                  id="tool-feedback-comment"
                  className="textarea-clean"
                  rows={3}
                  value={fbComment}
                  onChange={(e) => setFbComment(e.target.value)}
                  placeholder="أخبرنا ما أعجبك أو ما تمنّيت أن يكون أوضح في التقييم…"
                />
              </div>

              {fbError && (
                <div className="login-error" role="alert">
                  <XCircle size={15} aria-hidden="true" />
                  <span>{fbError}</span>
                </div>
              )}

              <div className="feedback-actions">
                <button
                  type="submit"
                  className="btn-primary"
                  disabled={!fbRating || fbSubmitting}
                >
                  {fbSubmitting ? (
                    <>
                      <Loader2 size={15} className="spin" aria-hidden="true" />
                      <span>نرسل تقييمك…</span>
                    </>
                  ) : (
                    <>
                      <Send size={15} aria-hidden="true" />
                      <span>أرسِل التقييم</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </section>
      )}
    </div>
  );
};
