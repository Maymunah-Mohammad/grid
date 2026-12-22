import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CreditCard,
  FlaskConical,
  Loader2,
  Lock,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { activateSubscriptionPlan, type AuthUser } from '../services/cloudApi';
import { trackEvent } from '../services/analytics';
import type { LegalTab } from './LegalDialog';

declare global {
  interface Window {
    Moyasar?: {
      init: (config: Record<string, unknown>) => void;
    };
  }
}

interface PlansCheckoutViewProps {
  user: AuthUser;
  initialPlan?: 'monthly_trial' | 'annual';
  moyasarPublishableKey?: string;
  moyasarTestMode?: boolean;
  moyasarServerVerifyReady?: boolean;
  initialError?: string | null;
  onActivated: (updatedUser: AuthUser) => void;
  onOpenLegal?: (tab: LegalTab) => void;
}

const PLAN_DETAILS = {
  monthly_trial: {
    id: 'monthly_trial' as const,
    name: 'الباقة الشهرية',
    priceTotal: 35,
    oldPrice: null as number | null,
    durationLabel: 'لمدة شهر واحد (30 يوماً)',
    projectsLimitLabel: 'مشروع واحد فقط',
    badge: 'لمشروع واحد',
    features: [
      'مشروع واحد فقط داخل حسابك',
      'الوصول الكامل للـ 30 سؤالاً',
      'المخطط النجمي + ميزان التوازن + القصة المتوقعة',
      'حتى 50 تحليل ذكاء اصطناعي شهرياً لمراجعة المبرّرات',
    ],
  },
  annual: {
    id: 'annual' as const,
    name: 'الباقة السنوية الكاملة',
    priceTotal: 285,
    oldPrice: 420,
    durationLabel: 'لمدة سنة كاملة (365 يوماً)',
    projectsLimitLabel: 'عدد غير محدود من المشاريع',
    badge: 'الأكثر توفيراً — وفّر 135 ريال',
    features: [
      'عدد غير محدود من المشاريع والسيناريوهات',
      'كامل الـ 30 سؤالاً والمخطط النجمي وميزان التوازن',
      'حتى 300 تحليل ذكاء اصطناعي سنوياً لمراجعة المبرّرات والقصة',
      'حفظ سحابي دائم وتصدير واستيراد النسخ الاحتياطية',
    ],
  },
};

export const PlansCheckoutView: React.FC<PlansCheckoutViewProps> = ({
  user,
  initialPlan = 'annual',
  moyasarPublishableKey = '',
  moyasarTestMode = false,
  moyasarServerVerifyReady = false,
  initialError = null,
  onActivated,
  onOpenLegal,
}) => {
  const [selectedPlan, setSelectedPlan] = useState<'monthly_trial' | 'annual'>(initialPlan);
  const [processing, setProcessing] = useState(false);
  const [moyasarReady, setMoyasarReady] = useState(false);
  const [error, setError] = useState<string | null>(initialError);
  const formHostRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setError(initialError);
  }, [initialError]);

  const active = PLAN_DETAILS[selectedPlan];
  const basePrice = Number((active.priceTotal / 1.15).toFixed(2));
  const vatAmount = Number((active.priceTotal - basePrice).toFixed(2));
  const useMoyasar = Boolean(moyasarPublishableKey);

  // Initialize Moyasar official payment form whenever the selected plan changes
  useEffect(() => {
    if (!useMoyasar) return;
    let cancelled = false;
    let retryTimer: number | null = null;

    const mountForm = () => {
      if (cancelled || !formHostRef.current) return;
      if (!window.Moyasar || typeof window.Moyasar.init !== 'function') {
        retryTimer = window.setTimeout(mountForm, 250);
        return;
      }

      formHostRef.current.innerHTML = '';
      const slot = document.createElement('div');
      slot.className = 'mysr-form';
      formHostRef.current.appendChild(slot);

      const callbackUrl = `${window.location.origin}/?payment_callback=moyasar&plan=${selectedPlan}`;

      try {
        window.Moyasar.init({
          element: slot,
          amount: active.priceTotal * 100, // halalas
          currency: 'SAR',
          language: 'ar',
          description: `اشتراك ميزان — ${active.name}`,
          publishable_api_key: moyasarPublishableKey,
          callback_url: callbackUrl,
          methods: ['creditcard'],
          supported_networks: ['mada', 'visa', 'mastercard'],
          metadata: {
            user_email: user.email,
            plan: selectedPlan,
          },
        });
        setMoyasarReady(true);
      } catch (err) {
        console.error('[moyasar] init error:', err);
        setError('تعذر تحميل نموذج الدفع من ميسّر. حاول تحديث الصفحة.');
      }
    };

    setMoyasarReady(false);
    mountForm();

    return () => {
      cancelled = true;
      if (retryTimer !== null) window.clearTimeout(retryTimer);
      if (formHostRef.current) formHostRef.current.innerHTML = '';
    };
  }, [useMoyasar, moyasarPublishableKey, selectedPlan, active.priceTotal, active.name, user.email]);

  const handleFallbackPayment = async () => {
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
          <span className="chk-step done">١. تسجيل الحساب ✓</span>
          <span className="chk-sep" aria-hidden="true">←</span>
          <span className="chk-step active">٢. اختيار الباقة والدفع</span>
          <span className="chk-sep" aria-hidden="true">←</span>
          <span className="chk-step">٣. فتح مشاريعك</span>
        </div>

        <h1 id="checkout-page-title" className="page-title">
          أهلاً {user.name} — اختر باقتك للبدء في «<span className="brand-wordmark">ميزان</span>»
        </h1>
        <p className="page-sub">
          بمجرد إتمام الدفع تنفتح لك فوراً لوحة المشاريع وإضافة مشروع جديد وحفظ سحابي دائم لحسابك ({user.email}).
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
                onClick={() => {
                  setSelectedPlan(planKey);
                  trackEvent('select_plan', { plan: planKey, value: p.priceTotal, currency: 'SAR' });
                }}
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
                    <strong className="cpo-price">{p.priceTotal} ر.س</strong>
                    {p.oldPrice && <span className="cpo-old-price">{p.oldPrice} ر.س</span>}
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

        {/* Left side (RTL): Order Summary & Moyasar Payment Form */}
        <aside className="checkout-summary-card" aria-label="ملخص الطلب والدفع">
          <div className="summary-head-row">
            <h2 className="summary-card-title">ملخص الاشتراك</h2>
            {useMoyasar && moyasarTestMode && (
              <span className="moyasar-test-pill">
                <FlaskConical size={12} aria-hidden="true" />
                وضع التجربة (Test)
              </span>
            )}
          </div>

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
              <span dir="ltr">{basePrice} SAR</span>
            </div>
            <div className="summary-row">
              <span>ضريبة القيمة المضافة (15%)</span>
              <span dir="ltr">{vatAmount} SAR</span>
            </div>
            <div className="summary-row total">
              <span>الإجمالي شامل الضريبة</span>
              <strong>{active.priceTotal} ريال</strong>
            </div>
          </div>

          {error && (
            <div className="login-error" role="alert">
              <ShieldAlert size={16} aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {useMoyasar ? (
            <div className="moyasar-section">
              <div className="moyasar-head-label">
                <CreditCard size={15} aria-hidden="true" />
                <span>الدفع الآمن عبر بوابة ميسّر (مدى · فيزا · ماستركارد)</span>
              </div>

              {!moyasarReady && (
                <div className="moyasar-loading-row">
                  <Loader2 size={15} className="spin" aria-hidden="true" />
                  <span>جارٍ تجهيز نموذج الدفع الآمن من ميسّر...</span>
                </div>
              )}

              <div ref={formHostRef} className="moyasar-form-host" />

              {moyasarTestMode && (
                <details className="moyasar-test-cards">
                  <summary>بطاقات اختبار ميسّر (لتجربة الدفع بدون خصم حقيقي)</summary>
                  <div className="moyasar-test-cards-body">
                    <p>
                      <strong>بطاقة مدى تجريبية :</strong>{' '}
                      <code dir="ltr">4201 3200 0000 0000</code>
                    </p>
                    <p>
                      <strong>بطاقة فيزا تجريبية :</strong>{' '}
                      <code dir="ltr">4111 1111 1111 1111</code>
                    </p>
                    <p>
                      استخدم أي تاريخ انتهاء مستقبلي (مثلاً <code dir="ltr">12/28</code>) وأي 3 أرقام للأمان (<code dir="ltr">123</code>).
                    </p>
                  </div>
                </details>
              )}

              <p className="checkout-secure-note">
                <ShieldCheck size={14} aria-hidden="true" />
                <span>
                  {moyasarServerVerifyReady
                    ? 'الدفع مشفّر بالكامل عبر بوابة ميسّر (Moyasar) مع تحقق سيرفري مباشر قبل تفعيل الباقة.'
                    : 'الدفع يعمل بوضع التجربة عبر بوابة ميسّر (Moyasar) — لا يُخصم أي مبلغ حقيقي.'}
                </span>
              </p>

              {onOpenLegal && (
                <p className="checkout-legal-consent">
                  بإتمام الدفع، فإنك توافق على{' '}
                  <button
                    type="button"
                    className="checkout-legal-btn"
                    onClick={() => onOpenLegal('terms')}
                  >
                    الشروط والأحكام
                  </button>
                  {' '}و{' '}
                  <button
                    type="button"
                    className="checkout-legal-btn"
                    onClick={() => onOpenLegal('refund')}
                  >
                    سياسة الاسترجاع والإلغاء
                  </button>
                  {' '}و{' '}
                  <button
                    type="button"
                    className="checkout-legal-btn"
                    onClick={() => onOpenLegal('privacy')}
                  >
                    سياسة الخصوصية
                  </button>
                  .
                </p>
              )}
            </div>
          ) : (
            <>
              <button
                type="button"
                className="btn-primary checkout-pay-btn"
                disabled={processing}
                onClick={() => void handleFallbackPayment()}
              >
                {processing ? (
                  <>
                    <Loader2 size={16} className="spin" aria-hidden="true" />
                    <span>جارٍ تأكيد الدفع وتفعيل الباقة...</span>
                  </>
                ) : (
                  <>
                    <Lock size={15} aria-hidden="true" />
                    <span>إتمام الدفع ({active.priceTotal} ريال) وتفعيل حسابي</span>
                    <ArrowLeft size={16} aria-hidden="true" />
                  </>
                )}
              </button>

              <p className="checkout-secure-note">
                <ShieldCheck size={14} aria-hidden="true" />
                <span>
                  بوابة ميسّر جاهزة للربط فور إضافة مفاتيح API في إعدادات السيرفر.
                </span>
              </p>
            </>
          )}
        </aside>
      </div>
    </section>
  );
};
