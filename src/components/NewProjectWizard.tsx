import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Lock, ShieldCheck, Sparkles } from 'lucide-react';
import { GRID_BOXES, GRID_BOX_ORDER, GRID_ITEMS, ROW_COLORS, STAGE_LABELS } from '../data/grid27';
import type { GridItemId, Project, ProjectStage } from '../types/project';

interface NewProjectWizardProps {
  editingProject?: Project | null;
  aiReady: boolean;
  onComplete: (project: Project, shouldTriggerAi: boolean) => void;
  onCancel: () => void;
}

const STAGES: ProjectStage[] = ['idea', 'below_be', 'above_be', 'scale'];

export const NewProjectWizard: React.FC<NewProjectWizardProps> = ({
  editingProject,
  aiReady,
  onComplete,
  onCancel,
}) => {
  const [step, setStep] = useState<1 | 2>(editingProject ? 2 : 1);
  const [name, setName] = useState(editingProject?.name ?? '');
  const [idea, setIdea] = useState(editingProject?.idea ?? '');
  const [stage, setStage] = useState<ProjectStage>(editingProject?.stage ?? 'idea');
  const [nameError, setNameError] = useState(false);
  const [checkedItems, setCheckedItems] = useState<GridItemId[]>(
    editingProject?.checkedItems ?? []
  );
  const [reasons, setReasons] = useState<Partial<Record<GridItemId, string>>>(
    editingProject?.reasons ?? {}
  );

  const handleNextStep = () => {
    if (!name.trim()) {
      setNameError(true);
      document.getElementById('new-proj-name')?.focus();
      return;
    }
    setNameError(false);
    setStep(2);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const toggleItem = (id: GridItemId) => {
    setCheckedItems((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const updateReason = (id: GridItemId, text: string) => {
    setReasons((prev) => ({ ...prev, [id]: text }));
  };

  const handleFinish = () => {
    const cleanedReasons: Partial<Record<GridItemId, string>> = {};
    for (const id of checkedItems) {
      const val = reasons[id]?.trim();
      if (val) cleanedReasons[id] = val;
    }

    const project: Project = {
      id: editingProject?.id ?? `proj_${Date.now()}`,
      name: name.trim() || 'مشروع جديد',
      idea: idea.trim(),
      stage,
      checkedItems,
      reasons: cleanedReasons,
      aiReview: null, // clear stale review since checks/reasons may have changed
      toolFeedback: null,
      createdAt: editingProject?.createdAt ?? new Date().toISOString(),
    };
    onComplete(project, aiReady && checkedItems.length > 0);
  };

  return (
    <div className="wizard-page">
      <div className="wizard-stepper">
        <button
          type="button"
          className={`stepper-item ${step === 1 ? 'active' : 'done'}`}
          onClick={() => setStep(1)}
        >
          <span className="stepper-num">1</span>
          <span>تخصيص المشروع</span>
        </button>
        <span className="stepper-line" />
        <button
          type="button"
          className={`stepper-item ${step === 2 ? 'active' : ''}`}
          onClick={() => {
            if (name.trim()) setStep(2);
          }}
        >
          <span className="stepper-num">2</span>
          <span>
            الـ 30 نقطة في <span className="brand-wordmark">ميزان</span>
          </span>
        </button>
      </div>

      {/* STEP 1 */}
      {step === 1 && (
        <section className="wizard-card-narrow" aria-labelledby="wizard-step1-title">
          <h1 id="wizard-step1-title" className="wizard-title">
            عرّفيني بمشروعكِ
          </h1>
          <p className="wizard-sub">
            الخطوة ١ من ٢ — أسئلة بسيطة لتخصيص التحليل والقصة المتوقعة لمشروعكِ.
          </p>

          <div className="form-field">
            <label htmlFor="new-proj-name">
              اسم المشروع <span className="req-star" aria-hidden="true">*</span>
            </label>
            <input
              id="new-proj-name"
              type="text"
              className={`input-clean ${nameError ? 'input-error' : ''}`}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (nameError && e.target.value.trim()) setNameError(false);
              }}
              aria-required="true"
              aria-invalid={nameError}
              aria-describedby={nameError ? 'proj-name-error' : 'proj-name-hint'}
              placeholder="مثال: استديو بيلاتس، متجر عطور، منصة تدريب..."
              autoFocus
            />
            {nameError ? (
              <span id="proj-name-error" className="field-error" role="alert">
                يرجى كتابة اسم المشروع أولاً للانتقال إلى الخطوة التالية.
              </span>
            ) : (
              <span id="proj-name-hint" className="field-hint">
                سيظهر هذا الاسم في قائمة مشاريعكِ وداخل القصة التحليلية.
              </span>
            )}
          </div>

          <div className="form-field">
            <label htmlFor="new-proj-idea">
              احكِ لنا عن مشروعكِ بتفاصيل التفاصيل
            </label>
            <textarea
              id="new-proj-idea"
              className="textarea-clean textarea-detailed"
              rows={7}
              maxLength={4000}
              value={idea}
              onChange={(e) => setIdea(e.target.value)}
              aria-describedby="proj-idea-hint proj-privacy-note"
              placeholder="اكتبي كل تفاصيل مشروعكِ بحرية وبدون اختصار: ما الخدمة أو المنتج بالضبط؟ من العميل المستهدف وفي أي مدينة؟ كيف التسعير وما هي التكاليف المتوقعة (إيجار، فريق، تجهيزات)؟ من هم المنافسون؟ وما أكبر تحدٍ أو سؤال يشغل بالكِ حالياً؟ كلما زادت التفاصيل كان تقييم Gemini والقصة المتوقعة أدق بكثير لمشروعكِ..."
            />
            <span id="proj-idea-hint" className="field-hint">
              لا تترددي في التفصيل — الأرقام، التحديات، والافتراضات الواقعية تساعد «<span className="brand-wordmark">ميزان</span>» و Gemini على تقديم قراءة مخصّصة ودقيقة لمشروعكِ.
            </span>

            <div id="proj-privacy-note" className="privacy-assurance-box" role="note">
              <span className="privacy-icon" aria-hidden="true">
                <Lock size={16} />
              </span>
              <div className="privacy-copy">
                <strong>
                  <ShieldCheck size={14} aria-hidden="true" />
                  خصوصيتكِ وبيانات مشروعكِ محمية وسرّية بالكامل
                </strong>
                <p>
                  جميع تفاصيل مشروعكِ وأفكاركِ وأرقامكِ محفوظة بشكل خاص ومرتبط بحسابكِ وحدكِ؛ لا يطّلع عليها أي مستخدم آخر، ولا تُنشر ولا تُشارك مع أي طرف ثالث، ولا تُستخدم في تدريب نماذج الذكاء الاصطناعي.
                </p>
              </div>
            </div>
          </div>

          <fieldset className="form-fieldset">
            <legend>المرحلة الحالية للمشروع</legend>
            <div className="stage-pills-grid" role="radiogroup" aria-label="المرحلة الحالية للمشروع">
              {STAGES.map((st) => (
                <button
                  key={st}
                  type="button"
                  role="radio"
                  aria-checked={stage === st}
                  className={`stage-option ${stage === st ? 'active' : ''}`}
                  onClick={() => setStage(st)}
                >
                  <strong>{STAGE_LABELS[st].title}</strong>
                  <span>{STAGE_LABELS[st].hint}</span>
                </button>
              ))}
            </div>
          </fieldset>

          <div className="wizard-footer">
            <button type="button" className="btn-ghost" onClick={onCancel}>
              إلغاء
            </button>
            <button type="button" className="btn-primary" onClick={handleNextStep}>
              التالي: الـ 30 نقطة
              <ArrowLeft size={16} aria-hidden="true" />
            </button>
          </div>
        </section>
      )}

      {/* STEP 2 */}
      {step === 2 && (
        <section className="wizard-grid-wrap" aria-labelledby="wizard-step2-title">
          <div className="wizard-grid-head">
            <div>
              <h1 id="wizard-step2-title" className="wizard-title">
                حدّدي النقاط المتحققة حالياً في «{name.trim() || 'مشروعكِ'}»
              </h1>
              <p className="wizard-sub">
                الخطوة ٢ من ٢ — عند وضع ✓ على أي نقطة، اكتبي بسطر واحد الدليل أو السبب، وسيراجع الذكاء الاصطناعي صحته.
              </p>
            </div>
            <span className="counter-badge" dir="ltr" aria-live="polite">
              {checkedItems.length} / 30
            </span>
          </div>

          <div className="boxes-9-grid">
            {GRID_BOX_ORDER.map((boxId) => {
              const box = GRID_BOXES[boxId];
              const accent = ROW_COLORS[box.row];
              return (
                <div key={boxId} className="clean-box-card">
                  <div className="clean-box-head" style={{ borderInlineStartColor: accent }}>
                    <span className="clean-box-num" style={{ color: accent }}>
                      {box.number}
                    </span>
                    <div>
                      <h3>{box.titleAr}</h3>
                      <span>{box.bookName}</span>
                    </div>
                  </div>

                  <div className="clean-box-items">
                    {box.itemIds.map((itemId) => {
                      const item = GRID_ITEMS[itemId];
                      const isChecked = checkedItems.includes(itemId);
                      return (
                        <div
                          key={itemId}
                          className={`clean-check-block ${isChecked ? 'checked' : ''}`}
                        >
                          <label className="clean-check-row-inner">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => toggleItem(itemId)}
                            />
                            <span className="clean-checkbox">
                              {isChecked && <Check size={12} strokeWidth={3} />}
                            </span>
                            <div className="clean-check-text">
                              <div className="clean-check-title">
                                <strong>{item.titleAr}</strong>
                                <small>{item.bookTerm}</small>
                              </div>
                              <span className="clean-check-brief">{item.briefAr}</span>
                            </div>
                          </label>

                          {isChecked && (
                            <div className="reason-input-wrap">
                              <input
                                type="text"
                                className="reason-input"
                                maxLength={400}
                                value={reasons[itemId] ?? ''}
                                onChange={(e) => updateReason(itemId, e.target.value)}
                                placeholder="وش الدليل أو السبب اللي يخليكِ تسوّين Check هنا؟"
                              />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="wizard-sticky-bar">
            <button type="button" className="btn-ghost" onClick={() => setStep(1)}>
              <ArrowRight size={15} />
              رجوع لبيانات المشروع
            </button>
            <div className="sticky-bar-right">
              <span className="sticky-count">
                اخترتِ <strong>{checkedItems.length}</strong> من 30 نقطة
              </span>
              <button type="button" className="btn-primary" onClick={handleFinish}>
                {aiReady && checkedItems.length > 0 && <Sparkles size={15} />}
                عرض النجمة والميزان والقصة
                <ArrowLeft size={16} />
              </button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
