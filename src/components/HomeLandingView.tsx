import React, { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Compass,
  ShieldCheck,
  Sparkles,
  Target,
} from 'lucide-react';
import { analyzeProject } from '../engine/storyEngine';
import type { AuthUser } from '../services/cloudApi';
import type { Project } from '../types/project';
import { BalanceGauge } from './BalanceGauge';
import { StarPlot } from './StarPlot';

const GOOD_DEMO_PROJECT: Project = {
  id: 'demo_good',
  name: 'منصة حجز وإدارة للعيادات',
  idea: 'اشتراك شهري يساعد العيادات المتوسطة على تنظيم المواعيد وتقليل غياب المرضى بتذكيرات تلقائية.',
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
  name: 'متجر أزياء يعيش على الإعلانات والخصومات',
  idea: 'متجر إلكتروني يضخ ميزانية إعلانات عالية وخصومات مستمرة لجذب مبيعات سريعة بلا ضبط للتكاليف ولا خطة احتفاظ.',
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

  const isSubscribed = Boolean(user?.isSubscribed);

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
        <img
          src="/mizan-logo.png"
          alt="شعار ميزان — تقييم وتوازن المشاريع"
          className="landing-hero-logo"
        />
        <span className="landing-eyebrow">أداة تشخيص وتوازن المشاريع</span>
        <h1 id="landing-hero-title" className="landing-title">
          ازِن قرارات مشروعك قبل أن تدفع ثمنها
        </h1>
        <p className="landing-sub">
          «ميزان» يفحص مشروعك على 30 معياراً في 10 محاور، ويرسم توازنه بالمخطط النجمي فوراً مع تدقيق ذكي لمبرّراتك يكشف الفجوات وما ينبغي تجنّبه الآن.
        </p>

        <div className="landing-hero-actions">
          {isSubscribed ? (
            <button type="button" className="btn-primary btn-lg" onClick={onGoToProjects}>
              اذهب إلى مشاريعي
              <ArrowLeft size={17} aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              className="btn-primary btn-lg"
              onClick={() => onJoinClick()}
            >
              {user ? 'اختر باقتك للبدء' : 'انضم الآن'}
              <ArrowLeft size={17} aria-hidden="true" />
            </button>
          )}
          <a href="#live-examples" className="btn-outline btn-lg landing-anchor-btn">
            شاهد مثالين حيّين
          </a>
        </div>
      </section>

      {/* 2. Key Features */}
      <section className="landing-section" aria-labelledby="features-heading">
        <div className="landing-section-head">
          <h2 id="features-heading">كيف يساعدك «ميزان» على قرارات أوضح؟</h2>
          <p>مبني لروّاد الأعمال بوضوح وهدوء؛ بلا تعقيد نظري ولا تشتّت.</p>
        </div>

        <div className="features-grid">
          <article className="feature-card">
            <span className="soft-icon navy" aria-hidden="true">
              <Compass size={19} />
            </span>
            <h3>30 معياراً في 10 محاور</h3>
            <p>
              يغطي احتياجات العميل، المنافسة، المنتج، الإيرادات، قوى السوق، التكاليف، قاعدة العملاء، الميزة، السيولة، والتشغيل والفريق.
            </p>
          </article>

          <article className="feature-card">
            <span className="soft-icon emerald" aria-hidden="true">
              <Target size={19} />
            </span>
            <h3>مخطط نجمي وميزان فوري</h3>
            <p>
              يرسم توازن مشروعك الفعلي مقارنةً بمتطلبات مرحلتك، فتكتشف أي خلل أو انحياز بنظرة واحدة.
            </p>
          </article>

          <article className="feature-card">
            <span className="soft-icon navy" aria-hidden="true">
              <Sparkles size={19} />
            </span>
            <h3>تدقيق المبرّرات بالذكاء الاصطناعي</h3>
            <p>
              لا يكتفي بعلامة ✓؛ يقرأ دليلك لكل نقطة ويستبعد الاختيارات غير الدقيقة حتى تبقى الصورة صادقة.
            </p>
          </article>

          <article className="feature-card">
            <span className="soft-icon crimson" aria-hidden="true">
              <ShieldCheck size={19} />
            </span>
            <h3>القصة المتوقعة وما تتجنّبه الآن</h3>
            <p>
              يكتب السيناريو المتوقع لمشروعك، ويحدّد الخطوات التالية الصح والقرارات الخطرة في مرحلتك.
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
          <h2 id="examples-heading">الفرق بعينك: مشروع متوازن مقابل مشروع هشّ</h2>
          <p>
            انظر كيف يكشف «ميزان» التماسك المالي في المثال الأول، وكيف يفضح النزيف الصامت في المثال الثاني.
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
                إنفاق عالٍ على الإعلانات والمظهر مع غياب التسعير الصحي وضبط التكاليف والاحتفاظ والسيولة؛ طلبات تتزايد بينما الكاش ينزف بصمت.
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
          <h2 id="pricing-heading">باقات واضحة شاملة الضريبة</h2>
          <p>ابدأ بشهر تجربة لمشروع واحد، أو وفّر 32% مع الباقة السنوية لمشاريع غير محدودة.</p>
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
            <p className="plan-vat-note">شامل الضريبة · شهر واحد</p>

            <ul className="plan-features">
              <li>
                <Check size={15} aria-hidden="true" />
                <span><strong>مشروع واحد</strong> في حسابك</span>
              </li>
              <li>
                <Check size={15} aria-hidden="true" />
                <span>كامل المعايير الـ 30 في 10 محاور</span>
              </li>
              <li>
                <Check size={15} aria-hidden="true" />
                <span>المخطط النجمي وميزان التوازن والقصة المتوقعة</span>
              </li>
              <li>
                <Check size={15} aria-hidden="true" />
                <span>تدقيق المبرّرات بالذكاء الاصطناعي</span>
              </li>
            </ul>

            <button
              type="button"
              className="btn-outline plan-cta-btn"
              onClick={() => handlePlanCta('monthly_trial')}
            >
              {isSubscribed && user?.plan === 'monthly_trial'
                ? 'باقتك الحالية'
                : 'ابدأ الشهر بـ 35 ريال'}
            </button>
          </article>

          {/* Annual Unlimited */}
          <article className="plan-card featured">
            <div className="plan-top-badges">
              <span className="plan-tag featured">الأوفر</span>
              <span className="plan-save-pill">وفّر 135 ريال (32%)</span>
            </div>
            <h3 className="plan-name">الباقة السنوية الكاملة</h3>
            <div className="plan-price-row">
              <strong className="plan-price">285</strong>
              <span className="plan-currency">ريال / سنة</span>
              <span className="plan-old-price">420 ريال</span>
            </div>
            <p className="plan-vat-note">شامل الضريبة (تعادل 23.75 ريال شهرياً)</p>

            <ul className="plan-features">
              <li>
                <Check size={15} aria-hidden="true" />
                <span><strong>مشاريع غير محدودة</strong> مع مقارنة السيناريوهات</span>
              </li>
              <li>
                <Check size={15} aria-hidden="true" />
                <span>كامل المعايير الـ 30 والمخطط النجمي وميزان التوازن</span>
              </li>
              <li>
                <Check size={15} aria-hidden="true" />
                <span>تدقيق المبرّرات وتوليد القصة والمخاطر بالذكاء الاصطناعي</span>
              </li>
              <li>
                <Check size={15} aria-hidden="true" />
                <span>حفظ سحابي دائم وتصدير النسخ الاحتياطية واستيرادها</span>
              </li>
            </ul>

            <button
              type="button"
              className="btn-primary plan-cta-btn"
              onClick={() => handlePlanCta('annual')}
            >
              {isSubscribed && user?.plan === 'annual'
                ? 'باقتك الحالية — اذهب لمشاريعي'
                : 'اشترك سنوياً بـ 285 ريال'}
              <ArrowLeft size={16} aria-hidden="true" />
            </button>
          </article>
        </div>
      </section>
    </div>
  );
};
