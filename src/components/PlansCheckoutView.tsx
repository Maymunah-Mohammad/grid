import React, { useState } from 'react';
import {
  ArrowLeft,
  Check,
  CreditCard,
  Loader2,
  Lock,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { activateSubscriptionPlan, type AuthUser } from '../services/cloudApi';

interface PlansCheckoutViewProps {
  user: AuthUser;
  initialPlan?: 'monthly_trial' | 'annual';
  onActivated: (updatedUser: AuthUser) => void;
}

const PLAN_DETAILS = {
  monthly_trial: {
    id: 'monthly_trial' as const,
    name: 'باقة التجربة الشهرية',
    priceTotal: 35,
    oldPrice: null as number | null,
    durationLabel: 'شهر واحد (30 يوماً)',
    projectsLimitLabel: 'مشروع واحد',
    badge: 'تجربة سريعة',
    features: [
      'مشروع واحد في حسابك',
      'كامل المعايير الـ 30 في 10 محاور',
      'المخطط النجمي وميزان التوازن والقصة المتوقعة',
      'تدقيق المبرّرات بالذكاء الاصطناعي',
    ],
  },
  annual: {
    id: 'annual' as const,
    name: 'الباقة السنوية الكاملة',
    priceTotal: 285,
    oldPrice: 420,
    durationLabel: 'سنة كاملة (365 يوماً)',
    projectsLimitLabel: 'مشاريع غير محدودة',
    badge: 'الأوفر — وفّر 135 ريال',
    features: [
      'مشاريع غير محدودة مع مقارنة السيناريوهات',
      'كامل المعايير الـ 30 والمخطط النجمي وميزان التوازن',
      'تدقيق المبرّرات وتوليد القصة والمخاطر بالذكاء الاصطناعي',
      'حفظ سحابي دائم وتصدير النسخ الاحتياطية واستيرادها',
    ],
  },
};

export const PlansCheckoutView: React.FC<PlansCheckoutViewProps> = ({
  user,
  initialPlan = 'annual',
  onActivated,
}) => {
  const [selectedPlan, setSelectedPlan] = useState<'monthly_trial' | 'annual'>(initialPlan);
  const [paymentMethod, setPaymentMethod] = useState<'mada' | 'apple_pay' | 'card'>('mada');
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const active = PLAN_DETAILS[selectedPlan];
  const basePrice = Number((active.priceTotal / 1.15).toFixed(2));
  const vatAmount = Number((active.priceTotal - basePrice).toFixed(2));

  const handleCompletePayment = async () => {
    setError(null);
    setProcessing(true);
    try {
      const updatedUser = await activateSubscriptionPlan(selectedPlan);
      onActivated(updatedUser);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'تعذر إتمام الدفع حالياً.');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <section className="checkout-page" aria-labelledby="checkout-page-title">
      <div className="checkout-header">
        <div className="checkout-stepper" aria-label="خطوات الاشتراك">
          <span className="chk-step done">1. إنشاء الحساب ✓</span>
          <span className="chk-sep" aria-hidden="true">←</span>
          <span className="chk-step active">2. اختيار الباقة والدفع</span>
          <span className="chk-sep" aria-hidden="true">←</span>
          <span className="chk-step">3. فتح مشاريعك</span>
        </div>

        <h1 id="checkout-page-title" className="page-title">
          حيّاك {user.name} — اختر باقتك للبدء
        </h1>
        <p className="page-sub">
          فور إتمام الدفع تفتح لك لوحة المشاريع وإضافة مشروع جديد مع حفظ سحابي دائم لحسابك ({user.email}).
        </p>
      </div>

      <div className="checkout-layout">
        {/* Right side (RTL): Plan Selection Cards */}
        <div className="checkout-plans-col" role="radiogroup" aria-label="اختيار باقة الاشتراك">
          {(['monthly_trial', 'annual'] as const).map((planKey) => {
            const p = PLAN_DETAILS[planKey];
            const isSelected = selectedPlan === planKey;
            return (
              <button
                key={planKey}
                type="button"
                role="radio"
                aria-checked={isSelected}
                className={`checkout-plan-option ${isSelected ? 'selected' : ''} ${planKey === 'annual' ? 'annual' : ''}`}
                onClick={() => setSelectedPlan(planKey)}
              >
                <div className="cpo-top">
                  <span className={`cpo-radio-dot ${isSelected ? 'selected' : ''}`} aria-hidden="true">
                    {isSelected && <Check size={12} strokeWidth={3} />}
                  </span>
                  <div className="cpo-title-block">
                    <span className={`plan-tag ${planKey === 'annual' ? 'featured' : ''}`}>
                      {p.badge}
                    </span>
                    <h2>{p.name}</h2>
                    <span className="cpo-duration">{p.durationLabel} · {p.projectsLimitLabel}</span>
                  </div>
                  <div className="cpo-price-col">
                    <strong className="cpo-price">{p.priceTotal} ريال</strong>
                    {p.oldPrice && <span className="cpo-old-price">{p.oldPrice} ريال</span>}
                    <small>شامل الضريبة</small>
                  </div>
                </div>

                <ul className="cpo-features">
                  {p.features.map((f) => (
                    <li key={f}>
                      <Check size={14} aria-hidden="true" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </button>
            );
          })}
        </div>

        {/* Left side (RTL): Order Summary & Payment Action */}
        <aside className="checkout-summary-card" aria-label="ملخص الطلب والدفع">
          <h2 className="summary-card-title">ملخص الاشتراك</h2>

          <div className="summary-rows">
            <div className="summary-row">
              <span>الباقة المختارة</span>
              <strong>{active.name}</strong>
            </div>
            <div className="summary-row">
              <span>المدة والسعة</span>
              <span>{active.projectsLimitLabel}</span>
            </div>
            <div className="summary-row">
              <span>المبلغ قبل الضريبة</span>
              <span>{basePrice} ريال</span>
            </div>
            <div className="summary-row">
              <span>ضريبة القيمة المضافة (15%)</span>
              <span>{vatAmount} ريال</span>
            </div>
            <div className="summary-row total">
              <span>الإجمالي شامل الضريبة</span>
              <strong>{active.priceTotal} ريال</strong>
            </div>
          </div>

          <div className="payment-methods-block">
            <span className="pm-label">وسيلة الدفع المفضلة:</span>
            <div className="pm-pills" role="radiogroup" aria-label="وسيلة الدفع">
              <button
                type="button"
                role="radio"
                aria-checked={paymentMethod === 'mada'}
                className={`pm-pill ${paymentMethod === 'mada' ? 'active' : ''}`}
                onClick={() => setPaymentMethod('mada')}
              >
                <CreditCard size={14} aria-hidden="true" />
                مدى (mada)
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={paymentMethod === 'apple_pay'}
                className={`pm-pill ${paymentMethod === 'apple_pay' ? 'active' : ''}`}
                onClick={() => setPaymentMethod('apple_pay')}
              >
                Apple Pay
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={paymentMethod === 'card'}
                className={`pm-pill ${paymentMethod === 'card' ? 'active' : ''}`}
                onClick={() => setPaymentMethod('card')}
              >
                بطاقة ائتمانية
              </button>
            </div>
          </div>

          {error && (
            <div className="login-error" role="alert">
              <ShieldAlert size={16} aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="button"
            className="btn-primary checkout-pay-btn"
            disabled={processing}
            onClick={() => void handleCompletePayment()}
          >
            {processing ? (
              <>
                <Loader2 size={16} className="spin" aria-hidden="true" />
                <span>نفعّل باقتك الآن…</span>
              </>
            ) : (
              <>
                <Lock size={15} aria-hidden="true" />
                <span>أكمِل الدفع ({active.priceTotal} ريال)</span>
                <ArrowLeft size={16} aria-hidden="true" />
              </>
            )}
          </button>

          <p className="checkout-secure-note">
            <ShieldCheck size={14} aria-hidden="true" />
            <span>
              دفع تجريبي لاختبار الرحلة كاملة؛ لا يُخصم منك شيء الآن حتى ربط بوابة الدفع الرسمية (مدى وApple Pay).
            </span>
          </p>
        </aside>
      </div>
    </section>
  );
};
