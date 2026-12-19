import React, { useEffect } from 'react';
import { FileText, Lock, ShieldCheck, X } from 'lucide-react';

export type LegalTab = 'privacy' | 'terms';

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

  const isPrivacy = initialTab === 'privacy';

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
              {isPrivacy ? <ShieldCheck size={18} /> : <FileText size={18} />}
            </span>
            <h2 id="legal-dialog-title" className="modal-heading">
              {isPrivacy ? 'سياسة الخصوصية وسرّية المشاريع' : 'شروط الاستخدام'}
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

        <div className="legal-tabs" role="tablist" aria-label="الوثائق القانونية">
          <button
            type="button"
            role="tab"
            aria-selected={isPrivacy}
            className={`legal-tab-btn ${isPrivacy ? 'active' : ''}`}
            onClick={() => onChangeTab('privacy')}
          >
            <ShieldCheck size={15} aria-hidden="true" />
            <span>سياسة الخصوصية</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={!isPrivacy}
            className={`legal-tab-btn ${!isPrivacy ? 'active' : ''}`}
            onClick={() => onChangeTab('terms')}
          >
            <FileText size={15} aria-hidden="true" />
            <span>شروط الاستخدام</span>
          </button>
        </div>

        <div className="legal-body" role="tabpanel">
          {isPrivacy ? (
            <>
              <div className="legal-pledge-box">
                <Lock size={18} aria-hidden="true" />
                <div>
                  <strong>تعهّد السرية التامة وعدم الاطلاع</strong>
                  <p>
                    كل مشروع تُدخلينه في «<span className="brand-wordmark">ميزان</span>» محمي بخصوصية تامة، ولا يطّلع مالك الموقع أو إدارته على تفاصيل مشاريعكِ أو أفكاركِ أو مبرّراتكِ التجارية بأي شكل من الأشكال.
                  </p>
                </div>
              </div>

              <section className="legal-section">
                <h3>1. ملكية المشاريع وسرّية الأفكار</h3>
                <p>
                  جميع تفاصيل المشاريع، الأفكار، خطط العمل، والمبرّرات التي تكتبينها داخل «<span className="brand-wordmark">ميزان</span>» تبقى مملوكة لكِ وحدكِ بنسبة 100%. تقتصر رؤية بيانات مشروعكِ على حسابكِ الشخصي فقط، ولا تُعرض لأي طرف آخر ولا تُستخدم لأي غرض تجاري أو بحثي أو تسويقي.
                </p>
              </section>

              <section className="legal-section">
                <h3>2. عدم اطلاع إدارة الموقع</h3>
                <p>
                  تُحفظ مشاريعكِ بشكل مرتبط بحسابكِ الخاص فقط لتتمكني من العودة إليها وتحديثها متى شئتِ. لا يقوم الموقع ولا القائمون عليه بتصفّح أو مراجعة أو نسخ أو استغلال أي مشروع يخص المستخدمين.
                </p>
              </section>

              <section className="legal-section">
                <h3>3. المعالجة بالذكاء الاصطناعي</h3>
                <p>
                  عند طلبكِ لمراجعة المبرّرات وتوليد التحليل عبر الذكاء الاصطناعي، تُرسل نصوص التقييم بشكل آمن ومباشر لإنتاج التقرير الخاص بكِ فقط، ولا يُعاد نشرها أو مشاركتها مع أي مستخدم آخر.
                </p>
              </section>

              <section className="legal-section">
                <h3>4. البيانات التي نجمعها وحقوقكِ الكاملة</h3>
                <ul className="legal-list">
                  <li>نجمع فقط الحد الأدنى اللازم لتشغيل حسابكِ (الاسم، البريد الإلكتروني، وحالة الاشتراك).</li>
                  <li>يمكنكِ تعديل مشاريعكِ أو تصدير نسخة احتياطية منها أو حذفها نهائياً في أي وقت.</li>
                  <li>تلتزم المنصة بمبادئ حماية البيانات الشخصية المعمول بها في المملكة العربية السعودية.</li>
                </ul>
              </section>
            </>
          ) : (
            <>
              <section className="legal-section">
                <h3>1. التعريف بالمنصة والملكية</h3>
                <p>
                  منصة «<span className="brand-wordmark">ميزان</span>» هي أداة رقمية لتشخيص وتوازن استراتيجيات المشاريع التجارية عبر 30 معياراً أساسياً في 10 محاور، تم تطويرها وإدارتها بواسطة <strong>ميمونة الدغيثر</strong> في المملكة العربية السعودية.
                </p>
              </section>

              <section className="legal-section">
                <h3>2. طبيعة التقييم وإخلاء المسؤولية</h3>
                <p>
                  المخرجات والرسوم البيانية والتحليلات المولّدة في «<span className="brand-wordmark">ميزان</span>» — بما فيها مراجعات الذكاء الاصطناعي — هي أدوات استرشادية لمساعدة روّاد ورائدات الأعمال على التفكير المنظّم وكشف الفجوات، ولا تُعد استشارة قانونية أو مالية أو استثمارية ملزمة. يبقى القرار التجاري النهائي مسؤولية صاحب المشروع.
                </p>
              </section>

              <section className="legal-section">
                <h3>3. خصوصية المشاريع والحسابات</h3>
                <p>
                  يحتفظ المستخدم بكامل حقوق الملكية الفكرية لأفكاره ومشاريعه المُدخلة، وتتعهد المنصة بالحفاظ على سرّيتها وعدم الاطلاع عليها أو مشاركتها. كما يلتزم المستخدم بالحفاظ على سرّية بيانات دخوله وعدم استخدام المنصة في أنشطة مخالفة للأنظمة.
                </p>
              </section>

              <section className="legal-section">
                <h3>4. الباقات والاشتراكات</h3>
                <ul className="legal-list">
                  <li><strong>الباقة التجريبية الشهرية:</strong> 35 ريالاً سعودياً شهرياً (شامل الضريبة) — تشمل مشروعاً واحداً فقط.</li>
                  <li><strong>الباقة السنوية الكاملة:</strong> 285 ريالاً سعودياً سنوياً (شامل الضريبة) — تشمل عدداً غير محدود من المشاريع.</li>
                  <li>تُحدَّث الأسعار أو المزايا مستقبلاً بإشعار واضح قبل سريانها على الاشتراكات الجديدة.</li>
                </ul>
              </section>

              <section className="legal-section">
                <h3>5. حقوق الملكية الفكرية والنظام المعمول به</h3>
                <p>
                  جميع حقوق التصميم، البرمجة، والهوية الخاصة بمنصة «<span className="brand-wordmark">ميزان</span>» محفوظة لـ <strong>ميمونة الدغيثر</strong>. تخضع هذه الشروط للأنظمة المعمول بها في المملكة العربية السعودية، وللاستفسارات يمكنكِ التواصل عبر قسم «التواصل» في الموقع أو عبر حساب لينكدإن.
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
