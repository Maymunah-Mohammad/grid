import React, { useEffect } from 'react';
import { FileText, Lock, RotateCcw, ShieldCheck, X } from 'lucide-react';

export type LegalTab = 'privacy' | 'terms' | 'refund';

interface LegalDialogProps {
  initialTab: LegalTab;
  onChangeTab: (tab: LegalTab) => void;
  onClose: () => void;
}

export const LegalDialog: React.FC<LegalDialogProps> = ({
  initialTab,
  onChangeTab,
  onClose,
}) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const titleText =
    initialTab === 'privacy'
      ? 'سياسة الخصوصية وسرّية المشاريع'
      : initialTab === 'refund'
        ? 'سياسة الاسترجاع والإلغاء'
        : 'الشروط والأحكام';

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="modal-box legal-modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="legal-dialog-title"
      >
        <div className="modal-head">
          <div className="legal-head-title-wrap">
            <span className="soft-icon emerald" aria-hidden="true">
              {initialTab === 'privacy' ? (
                <ShieldCheck size={18} />
              ) : initialTab === 'refund' ? (
                <RotateCcw size={18} />
              ) : (
                <FileText size={18} />
              )}
            </span>
            <h2 id="legal-dialog-title" className="modal-heading">
              {titleText}
            </h2>
          </div>
          <button
            type="button"
            className="btn-icon-subtle"
            onClick={onClose}
            aria-label="إغلاق"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <div className="legal-tabs" role="tablist" aria-label="السياسات والشروط">
          <button
            type="button"
            role="tab"
            aria-selected={initialTab === 'privacy'}
            className={`legal-tab-btn ${initialTab === 'privacy' ? 'active' : ''}`}
            onClick={() => onChangeTab('privacy')}
          >
            <ShieldCheck size={15} aria-hidden="true" />
            <span>سياسة الخصوصية</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={initialTab === 'terms'}
            className={`legal-tab-btn ${initialTab === 'terms' ? 'active' : ''}`}
            onClick={() => onChangeTab('terms')}
          >
            <FileText size={15} aria-hidden="true" />
            <span>الشروط والأحكام</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={initialTab === 'refund'}
            className={`legal-tab-btn ${initialTab === 'refund' ? 'active' : ''}`}
            onClick={() => onChangeTab('refund')}
          >
            <RotateCcw size={15} aria-hidden="true" />
            <span>الاسترجاع والإلغاء</span>
          </button>
        </div>

        <div className="legal-body" role="tabpanel">
          {initialTab === 'privacy' && (
            <>
              <div className="legal-pledge-box">
                <Lock size={18} aria-hidden="true" />
                <div>
                  <strong>خصوصية تامة وعدم اطلاع</strong>
                  <p>
                    مشاريعك وأفكارك في «<span className="brand-wordmark">ميزان</span>» خاصة بك وحدك. إدارة الموقع لا تفتح مشاريعك ولا تطّلع على أي معلومات تخصها أبداً.
                  </p>
                </div>
              </div>

              <section className="legal-section">
                <h3>1. مشاريعك ملكك وحدك</h3>
                <p>
                  كل ما تكتبه عن مشروعك وخطتك يبقى ملكاً لك بالكامل. لا نعرضه لأي شخص آخر، ولا نبيعه، ولا نستخدمه في أي إعلانات.
                </p>
              </section>

              <section className="legal-section">
                <h3>2. كيف نحمي بياناتك؟</h3>
                <p>
                  نحمي حسابك ومشاريعك بالطرق التقنية المعروفة والمعتمدة، مثل الاتصال المشفّر (HTTPS) وحماية جلسات الدخول وفصل حساب كل مستخدم عن الآخر. أما بيانات بطاقتك البنكية فلا تُحفظ لدينا أبداً، بل تُعالج مباشرةً عبر بوابة الدفع المرخّصة «ميسّر» (Moyasar).
                </p>
              </section>

              <section className="legal-section">
                <h3>3. عدم المسؤولية عن الاختراق الخارجي</h3>
                <p>
                  نبذل جهدنا لحماية بياناتك بالطرق المعروفة، لكن لا يوجد نظام على الإنترنت آمن بنسبة 100%. لذلك فإن موقع «<span className="brand-wordmark">ميزان</span>» وإدارته غير مسؤولين عن أي اختراق أو هجوم إلكتروني من طرف خارجي خارج سيطرتنا. وننصحك دائماً بالاحتفاظ بنسخة احتياطية من مشاريعك، وعدم كتابة أرقام بنكية أو كلمات مرور داخل وصف المشروع.
                </p>
              </section>

              <section className="legal-section">
                <h3>4. الذكاء الاصطناعي والتحكّم في بياناتك</h3>
                <ul className="legal-list">
                  <li>عند طلب مراجعة الذكاء الاصطناعي، تُستخدم بيانات مشروعك فقط لتجهيز تقريرك في نفس اللحظة.</li>
                  <li>نجمع فقط المعلومات الأساسية لتشغيل حسابك (الاسم، البريد الإلكتروني، وحالة الباقة).</li>
                  <li>يمكنك تعديل أي مشروع أو تنزيل نسخة منه أو حذف حسابك وجميع مشاريعك نهائياً في أي وقت من «مركز المساعدة».</li>
                </ul>
              </section>
            </>
          )}

          {initialTab === 'terms' && (
            <>
              <section className="legal-section">
                <h3>1. ما هو «<span className="brand-wordmark">ميزان</span>»؟</h3>
                <p>
                  «<span className="brand-wordmark">ميزان</span>» أداة رقمية تساعدك على فحص توازن قرارات مشروعك عبر 33 سؤالاً. تتبع المنصة لـ <a href="https://madaratalqimah.com/" target="_blank" rel="noopener noreferrer" className="legal-inline-link"><strong>مؤسسة مدارات القيمة</strong></a> (سجل تجاري : <span dir="ltr">7053980277</span>) في المملكة العربية السعودية.
                </p>
              </section>

              <section className="legal-section">
                <h3>2. التقييم أداة مساعدة فقط</h3>
                <p>
                  النتائج والرسوم وتحليلات الذكاء الاصطناعي تساعدك على التفكير بوضوح واكتشاف النواقص. لكنها ليست استشارة قانونية أو مالية رسمية، وقرارك التجاري النهائي يعود لك وحدك.
                </p>
              </section>

              <section className="legal-section">
                <h3>3. الباقات، الأسعار، وتسليم الخدمة الرقمية</h3>
                <ul className="legal-list">
                  <li><strong>الباقة الشهرية :</strong> 35 ريالاً سعودياً شهرياً (شامل الضريبة) — لمشروع واحد، وتشمل حتى 50 تحليل ذكاء اصطناعي شهرياً.</li>
                  <li><strong>الباقة السنوية الكاملة :</strong> 285 ريالاً سعودياً سنوياً (شامل الضريبة) — لعدد غير محدود من المشاريع، وتشمل حتى 300 تحليل ذكاء اصطناعي سنوياً.</li>
                  <li><strong>التسليم الفوري :</strong> الخدمة رقمية بالكامل ولا تتطلب شحناً؛ يُفعَّل حسابك وتفتح لوحة المشاريع مباشرةً فور نجاح الدفع.</li>
                  <li><strong>وسائل الدفع والعملة :</strong> جميع الأسعار بالريال السعودي (SAR)، وتُعالج المدفوعات بأمان عبر بوابة «ميسّر» (مدى، فيزا، ماستركارد، Apple Pay، وSamsung Pay).</li>
                </ul>
              </section>

              <section className="legal-section">
                <h3>4. سرّية المشاريع وحدود الأمان</h3>
                <p>
                  مشاريعك خاصة بك وحدك، ولا تطّلع إدارة الموقع على أي معلومات تخصها. نحمي البيانات بالطرق التقنية المعروفة، والموقع غير مسؤول عن أي اختراق غير مشروع يصدر من طرف خارجي. كما يلتزم كل مستخدم بحفظ سرّية كلمة مروره وعدم استخدام الموقع فيما يخالف الأنظمة.
                </p>
              </section>

              <section className="legal-section">
                <h3>5. التواصل والنظام المعمول به</h3>
                <p>
                  يُدار موقع «<span className="brand-wordmark">ميزان</span>» بواسطة <a href="https://madaratalqimah.com/" target="_blank" rel="noopener noreferrer" className="legal-inline-link"><strong>مؤسسة مدارات القيمة</strong></a> (سجل تجاري : <span dir="ltr">7053980277</span>) في المملكة العربية السعودية، وتخضع هذه الشروط والأحكام للأنظمة المعمول بها في المملكة. للتواصل أو الدعم، استخدم قسم «التواصل معنا» في الصفحة الرئيسية.
                </p>
              </section>
            </>
          )}

          {initialTab === 'refund' && (
            <>
              <section className="legal-section">
                <h3>1. طبيعة الخدمة والتفعيل الفوري</h3>
                <p>
                  الاشتراك في «<span className="brand-wordmark">ميزان</span>» هو خدمة رقمية تُفعَّل مباشرةً في حسابك فور تأكيد الدفع، ولا يوجد شحن أو توصيل مادي.
                </p>
              </section>

              <section className="legal-section">
                <h3>2. سياسة الاسترجاع</h3>
                <p>
                  الاشتراك خدمة رقمية تُفعَّل فور الدفع، ولا يتوفر استرجاع بعد إتمام عملية الدفع.
                </p>
              </section>

              <section className="legal-section">
                <h3>3. التواصل لحل أي مشكلة</h3>
                <p>
                  إذا واجهت أي مشكلة تقنية في تفعيل الحساب أو استخدام المنصة، تواصل معنا مباشرةً عبر قسم <strong>«التواصل معنا»</strong> في الصفحة الرئيسية مع كتابة بريدك الإلكتروني المسجّل وتفاصيل المشكلة، وسنعمل على متابعتها وحلها لك في أقرب وقت.
                </p>
              </section>

              <section className="legal-section">
                <h3>4. إلغاء الاشتراك</h3>
                <p>
                  لا يوجد تجديد تلقائي إجباري ولا توجد أي رسوم إلغاء؛ عند انتهاء مدة باقتك (شهر أو سنة) يتوقف الاشتراك دون أي خصم إضافي، ويمكنك التجديد متى شئت.
                </p>
              </section>
            </>
          )}
        </div>

        <div className="modal-actions">
          <button type="button" className="btn-primary" onClick={onClose}>
            فهمت، إغلاق
          </button>
        </div>
      </div>
    </div>
  );
};
