import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Compass,
  Loader2,
  Mail,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Target,
} from 'lucide-react';
import { analyzeProject } from '../engine/storyEngine';
import { submitContactMessage, type AuthUser } from '../services/cloudApi';
import type { Project } from '../types/project';
import { BalanceGauge } from './BalanceGauge';
import { StarPlot } from './StarPlot';

const GOOD_DEMO_PROJECT: Project = {
  id: 'demo_good',
  name: 'منصة حجز وإدارة للعيادات',
  idea: 'اشتراك شهري يساعد العيادات المتوسطة على تنظيم المواعيد وتقليل غياب المرضى تلقائياً عبر تذكيرات ذكية.',
  stage: 'above_be',
  checkedItems: [
    'values_beliefs',
    'goals',
    'barriers',
    'category',
    'territory',
    'proposition_product',
    'customer_experience',
    'revenue_model',
    'price',
    'bp_regulators',
    'fixed_costs',
    'variable_costs',
    'acquisition',
    'retention',
    'competitive_advantage',
    'cash_reserves',
    'agility_low_complexity',
    'tech_automation',
    'metrics_kpis',
  ],
  createdAt: '2026-01-01T00:00:00.000Z',
};

const BAD_DEMO_PROJECT: Project = {
  id: 'demo_bad',
  name: 'متجر أزياء يعتمد على الإعلانات فقط',
  idea: 'متجر إلكتروني يضخ ميزانية إعلانات عالية وخصومات مستمرة لجذب مبيعات سريعة بدون ضبط للتكاليف أو خطة احتفاظ.',
  stage: 'below_be',
  checkedItems: [
    'brand_appeal',
    'volume',
    'awareness',
    'acquisition',
  ],
  createdAt: '2026-01-01T00:00:00.000Z',
};

interface HomeLandingViewProps {
  user: AuthUser | null;
  onJoinClick: (preferredPlan?: 'monthly_trial' | 'annual') => void;
  onGoToProjects: () => void;
}

export const HomeLandingView: React.FC<HomeLandingViewProps> = ({
  user,
  onJoinClick,
  onGoToProjects,
}) => {
  const goodAnalysis = useMemo(() => analyzeProject(GOOD_DEMO_PROJECT), []);
  const badAnalysis = useMemo(() => analyzeProject(BAD_DEMO_PROJECT), []);

  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactMsg, setContactMsg] = useState('');
  const [contactSending, setContactSending] = useState(false);
  const [contactSent, setContactSent] = useState(false);
  const [contactError, setContactError] = useState<string | null>(null);

  const isSubscribed = Boolean(user?.isSubscribed);

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (contactSending) return;
    setContactError(null);
    setContactSending(true);
    try {
      await submitContactMessage({
        name: contactName,
        email: contactEmail,
        message: contactMsg,
      });
      setContactSent(true);
      setContactName('');
      setContactEmail('');
      setContactMsg('');
    } catch (err: unknown) {
      setContactError(err instanceof Error ? err.message : 'تعذر إرسال رسالتكِ حالياً.');
    } finally {
      setContactSending(false);
    }
  };

  const handlePlanCta = (plan: 'monthly_trial' | 'annual') => {
    if (isSubscribed && user?.plan === 'annual') {
      onGoToProjects();
      return;
    }
    onJoinClick(plan);
  };

  return (
    <div className="landing-page">
      {/* 1. Calm Editorial Hero */}
      <section className="landing-hero" aria-labelledby="landing-hero-title">
        <div className="brand-lockup">
          <img
            src="/mizan-mark.png"
            alt="شعار ميزان"
            className="brand-lockup-mark"
          />
          <span className="brand-lockup-name">ميزان</span>
          <span className="brand-lockup-tag">تقييم وتوازن المشاريع</span>
        </div>
        <span className="landing-eyebrow">أداة تشخيص وتوازن المشاريع التجارية</span>
        <h1 id="landing-hero-title" className="landing-title">
          تأكّدي من توازن استراتيجية مشروعكِ قبل أن تتحمّلي تكلفة القرار الخطأ
        </h1>
        <p className="landing-sub">
          «<span className="brand-wordmark">ميزان</span>» يفحص مشروعكِ عبر 30 معياراً أساسياً في 10 محاور مترابطة، يرسم لكِ المخطط النجمي وميزان التوازن فوراً، ويراجع مبرّراتكِ بالذكاء الاصطناعي ليكشف الفجوات وما يجب تجنّبه الآن.
        </p>

        <div className="landing-hero-actions">
          {isSubscribed ? (
            <button type="button" className="btn-primary btn-lg" onClick={onGoToProjects}>
              الانتقال إلى مشاريعي
              <ArrowLeft size={17} aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              className="btn-primary btn-lg"
              onClick={() => onJoinClick()}
            >
              {user ? 'اختيار الباقة وإتمام الاشتراك' : 'انضم الآن'}
              <ArrowLeft size={17} aria-hidden="true" />
            </button>
          )}
          <a href="#live-examples" className="btn-outline btn-lg landing-anchor-btn">
            شاهدي مثالين حيّين
          </a>
        </div>
      </section>

      {/* 2. Key Features */}
      <section className="landing-section" aria-labelledby="features-heading">
        <div className="landing-section-head">
          <h2 id="features-heading">
            ليش «<span className="brand-wordmark">ميزان</span>» يفرق معكِ في قرارات المشروع؟
          </h2>
          <p>مصمّم بهدوء ووضوح لروّاد ورائدات الأعمال بدون تعقيد أكاديمي أو تشتّت.</p>
        </div>

        <div className="features-grid">
          <article className="feature-card">
            <span className="soft-icon navy" aria-hidden="true">
              <Compass size={19} />
            </span>
            <h3>30 معياراً عبر 10 محاور</h3>
            <p>
              يغطي احتياجات العميل، المنافسة، المنتج، الإيرادات، القوى التفاوضية، التكاليف، قاعدة العملاء، الميزة، السيولة، والتشغيل والفريق.
            </p>
          </article>

          <article className="feature-card">
            <span className="soft-icon emerald" aria-hidden="true">
              <Target size={19} />
            </span>
            <h3>مخطط نجمي وميزان فوري</h3>
            <p>
              يرسم توازن مشروعكِ الفعلي مقارنةً بما تتطلبه مرحلتكِ الحالية، فتكتشفين أي خلل أو انحياز بنظرة واحدة.
            </p>
          </article>

          <article className="feature-card">
            <span className="soft-icon navy" aria-hidden="true">
              <Sparkles size={19} />
            </span>
            <h3>تدقيق المبرّرات بالذكاء الاصطناعي</h3>
            <p>
              لا يكتفي بوضع علامة ✓ — يقرأ سببكِ لكل نقطة، ويستبعد الاختيارات غير الصحيحة من رفع الدرجة حتى تبقى الصورة صادقة.
            </p>
          </article>

          <article className="feature-card">
            <span className="soft-icon crimson" aria-hidden="true">
              <ShieldCheck size={19} />
            </span>
            <h3>القصة المتوقعة وما يجب تجنّبه</h3>
            <p>
              يكتب لكِ السيناريو المتوقع بناءً على اختياراتكِ، ويحدّد الخطوات التالية الصح والقرارات الخطرة في مرحلتكِ.
            </p>
          </article>
        </div>
      </section>

      {/* 3. Two Live Interactive Examples: Good vs Bad */}
      <section
        id="live-examples"
        className="landing-section"
        aria-labelledby="examples-heading"
      >
        <div className="landing-section-head">
          <h2 id="examples-heading">الفرق بعينكِ: مثال لمشروع متوازن مقابل مشروع هشّ</h2>
          <p>
            نفس الأداة — شوفِي كيف يكشف «<span className="brand-wordmark">ميزان</span>» التماسك المالي والاستراتيجي في المثال الأول، وكيف يفضح النزيف الصامت في المثال الثاني.
          </p>
        </div>

        <div className="examples-compare-grid">
          {/* GOOD EXAMPLE */}
          <article className="example-showcase-card good">
            <div className="example-top-bar">
              <span className="example-badge good">
                <CheckCircle2 size={14} aria-hidden="true" />
                مثال مشروع متوازن وقوي
              </span>
              <span className="checked-count-tag" dir="ltr">
                {GOOD_DEMO_PROJECT.checkedItems.length}/30
              </span>
            </div>

            <h3 className="example-title">{GOOD_DEMO_PROJECT.name}</h3>
            <p className="example-idea">{GOOD_DEMO_PROJECT.idea}</p>

            <div className="example-visuals">
              <StarPlot analysis={goodAnalysis} size="compact" />
              <BalanceGauge analysis={goodAnalysis} size="compact" />
            </div>

            <div className="example-takeaway good">
              <strong>لماذا نجح توازنه؟</strong>
              <p>
                غطّى أساسيات العميل والتسعير والتكاليف الثابتة والمتغيرة والاحتفاظ والسيولة والتقنية معاً؛ لذلك كل عميل جديد يرفع الربحية بثبات دون استنزاف الكاش.
              </p>
            </div>
          </article>

          {/* BAD EXAMPLE */}
          <article className="example-showcase-card bad">
            <div className="example-top-bar">
              <span className="example-badge bad">
                <AlertTriangle size={14} aria-hidden="true" />
                مثال مشروع هشّ وغير متوازن
              </span>
              <span className="checked-count-tag" dir="ltr">
                {BAD_DEMO_PROJECT.checkedItems.length}/30
              </span>
            </div>

            <h3 className="example-title">{BAD_DEMO_PROJECT.name}</h3>
            <p className="example-idea">{BAD_DEMO_PROJECT.idea}</p>

            <div className="example-visuals">
              <StarPlot analysis={badAnalysis} size="compact" />
              <BalanceGauge analysis={badAnalysis} size="compact" />
            </div>

            <div className="example-takeaway bad">
              <strong>أين الخلل الخفي؟</strong>
              <p>
                تركيز مفرط على الإعلانات والمظهر وزيادة المبيعات بخصومات مع غياب التسعير الصحي وضبط التكاليف والاحتفاظ والسيولة — النتيجة: طلبات تتزايد بينما الكاش ينزف بصمت!
              </p>
            </div>
          </article>
        </div>
      </section>

      {/* 4. Pricing Plans */}
      <section
        id="pricing"
        className="landing-section"
        aria-labelledby="pricing-heading"
      >
        <div className="landing-section-head">
          <h2 id="pricing-heading">باقات واضحة وشاملة الضريبة</h2>
          <p>ابدئي بشهر تجربة لمشروع واحد، أو وفّري 32% مع الباقة السنوية لعدد غير محدود من المشاريع.</p>
        </div>

        <div className="pricing-two-grid">
          {/* Monthly Trial */}
          <article className="plan-card">
            <span className="plan-tag">تجربة سريعة</span>
            <h3 className="plan-name">باقة التجربة الشهرية</h3>
            <div className="plan-price-row">
              <strong className="plan-price">35</strong>
              <span className="plan-currency">ريال / شهر</span>
            </div>
            <p className="plan-vat-note">شامل ضريبة القيمة المضافة · لمدة شهر واحد</p>

            <ul className="plan-features">
              <li>
                <Check size={15} aria-hidden="true" />
                <span><strong>مشروع واحد فقط</strong> داخل حسابكِ</span>
              </li>
              <li>
                <Check size={15} aria-hidden="true" />
                <span>الوصول الكامل للـ 30 معياراً و10 محاور</span>
              </li>
              <li>
                <Check size={15} aria-hidden="true" />
                <span>المخطط النجمي + ميزان التوازن + القصة المتوقعة</span>
              </li>
              <li>
                <Check size={15} aria-hidden="true" />
                <span>مراجعة مبرّرات الـ Checks بالذكاء الاصطناعي</span>
              </li>
            </ul>

            <button
              type="button"
              className="btn-outline plan-cta-btn"
              onClick={() => handlePlanCta('monthly_trial')}
            >
              {isSubscribed && user?.plan === 'monthly_trial'
                ? 'باقتكِ الحالية'
                : 'ابدئي التجربة بـ 35 ريال'}
            </button>
          </article>

          {/* Annual Unlimited */}
          <article className="plan-card featured">
            <div className="plan-top-badges">
              <span className="plan-tag featured">الأكثر توفيراً</span>
              <span className="plan-save-pill">وفّري 135 ريال (32%)</span>
            </div>
            <h3 className="plan-name">الباقة السنوية الكاملة</h3>
            <div className="plan-price-row">
              <strong className="plan-price">285</strong>
              <span className="plan-currency">ريال / سنة</span>
              <span className="plan-old-price">420 ريال</span>
            </div>
            <p className="plan-vat-note">شامل ضريبة القيمة المضافة (تعادل 23.75 ريال/شهر فقط)</p>

            <ul className="plan-features">
              <li>
                <Check size={15} aria-hidden="true" />
                <span><strong>عدد غير محدود من المشاريع</strong> والسيناريوهات</span>
              </li>
              <li>
                <Check size={15} aria-hidden="true" />
                <span>كامل الـ 30 معياراً والمخطط النجمي وميزان التوازن</span>
              </li>
              <li>
                <Check size={15} aria-hidden="true" />
                <span>مراجعة مبرّراتكِ وتوليد القصة والمخاطر بالذكاء الاصطناعي</span>
              </li>
              <li>
                <Check size={15} aria-hidden="true" />
                <span>حفظ سحابي دائم + تصدير واستيراد النسخ الاحتياطية</span>
              </li>
            </ul>

            <button
              type="button"
              className="btn-primary plan-cta-btn"
              onClick={() => handlePlanCta('annual')}
            >
              {isSubscribed && user?.plan === 'annual'
                ? 'باقتكِ الحالية — الانتقال لمشاريعي'
                : 'انضم للباقة السنوية بـ 285 ريال'}
              <ArrowLeft size={16} aria-hidden="true" />
            </button>
          </article>
        </div>
      </section>

      {/* 5. Contact Section */}
      <section
        id="contact"
        className="landing-section"
        aria-labelledby="contact-heading"
      >
        <div className="landing-section-head">
          <h2 id="contact-heading">التواصل معنا</h2>
          <p>
            عندكِ استفسار عن «<span className="brand-wordmark">ميزان</span>» أو الباقات أو اقتراح لتطوير الأداة؟ ارسلي لنا وسنرد عليكِ قريباً.
          </p>
        </div>

        <div className="contact-card">
          {contactSent ? (
            <div className="contact-sent-box" role="status" aria-live="polite">
              <span className="soft-icon emerald" aria-hidden="true">
                <CheckCircle2 size={20} />
              </span>
              <h3>تم استلام رسالتكِ بنجاح!</h3>
              <p>
                شكراً لتواصلكِ مع فريق «<span className="brand-wordmark">ميزان</span>»، سنعود لكِ على بريدكِ الإلكتروني في أقرب وقت.
              </p>
              <button
                type="button"
                className="btn-outline"
                onClick={() => setContactSent(false)}
              >
                إرسال رسالة أخرى
              </button>
            </div>
          ) : (
            <form className="contact-form" onSubmit={handleContactSubmit}>
              <div className="contact-form-row">
                <div className="form-field">
                  <label htmlFor="contact-name">الاسم</label>
                  <input
                    id="contact-name"
                    type="text"
                    className="input-clean"
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    placeholder="اكتبي اسمكِ"
                    required
                  />
                </div>

                <div className="form-field">
                  <label htmlFor="contact-email">البريد الإلكتروني</label>
                  <input
                    id="contact-email"
                    type="email"
                    dir="ltr"
                    className="input-clean"
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder="name@example.com"
                    required
                  />
                </div>
              </div>

              <div className="form-field">
                <label htmlFor="contact-message">رسالتكِ</label>
                <textarea
                  id="contact-message"
                  className="textarea-clean"
                  rows={4}
                  value={contactMsg}
                  onChange={(e) => setContactMsg(e.target.value)}
                  placeholder="اكتبي استفساركِ أو ملاحظتكِ هنا..."
                  required
                />
              </div>

              {contactError && (
                <div className="login-error" role="alert">
                  <ShieldAlert size={16} aria-hidden="true" />
                  <span>{contactError}</span>
                </div>
              )}

              <div className="contact-form-footer">
                <span className="contact-note">
                  <Mail size={14} aria-hidden="true" />
                  بيانات تواصلكِ تُستخدم فقط للرد على استفساركِ.
                </span>
                <button
                  type="submit"
                  className="btn-primary"
                  disabled={contactSending}
                >
                  {contactSending ? (
                    <>
                      <Loader2 size={15} className="spin" aria-hidden="true" />
                      <span>جارٍ الإرسال...</span>
                    </>
                  ) : (
                    <>
                      <Send size={15} aria-hidden="true" />
                      <span>إرسال الرسالة</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </section>
    </div>
  );
};
