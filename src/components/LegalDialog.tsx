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
                  <strong>خصوصية تامة وعدم اطلاع</strong>
                  <p>
                    مشاريعكِ وأفكاركِ في «<span className="brand-wordmark">ميزان</span>» خاصة بكِ وحدكِ. إدارة الموقع لا تفتح مشاريعكِ ولا تطّلع على أي معلومات تخصها أبداً.
                  </p>
                </div>
              </div>

              <section className="legal-section">
                <h3>1. مشاريعكِ ملككِ وحدكِ</h3>
                <p>
                  كل ما تكتبينه عن مشروعكِ وخطتكِ يبقى ملكاً لكِ بالكامل. لا نعرضه لأي شخص آخر، ولا نبيعه، ولا نستخدمه في أي إعلانات.
                </p>
              </section>

              <section className="legal-section">
                <h3>2. كيف نحمي بياناتكِ؟</h3>
                <p>
                  نحمي حسابكِ ومشاريعكِ بالطرق التقنية المعروفة والمعتمدة، مثل الاتصال المشفّر وحماية جلسات الدخول وفصل حساب كل مستخدم عن الآخر.
                </p>
              </section>

              <section className="legal-section">
                <h3>3. عدم المسؤولية عن الاختراق الخارجي</h3>
                <p>
                  نبذل جهدنا لحماية بياناتكِ بالطرق المعروفة، لكن لا يوجد نظام على الإنترنت آمن بنسبة 100%. لذلك فإن موقع «<span className="brand-wordmark">ميزان</span>» وإدارته غير مسؤولين عن أي اختراق أو هجوم إلكتروني من طرف خارجي خارج سيطرتنا. وننصحكِ دائماً بالاحتفاظ بنسخة احتياطية من مشاريعكِ، وعدم كتابة أرقام بنكية أو كلمات مرور داخل وصف المشروع.
                </p>
              </section>

              <section className="legal-section">
                <h3>4. الذكاء الاصطناعي وحقوقكِ</h3>
                <ul className="legal-list">
                  <li>عند طلب مراجعة الذكاء الاصطناعي، تُستخدم بيانات مشروعكِ فقط لتجهيز تقريركِ في نفس اللحظة.</li>
                  <li>نجمع فقط المعلومات الأساسية لتشغيل حسابكِ (الاسم، البريد الإلكتروني، وحالة الباقة).</li>
                  <li>يمكنكِ تعديل أي مشروع أو تنزيل نسخة منه أو حذفه نهائياً في أي وقت.</li>
                </ul>
              </section>
            </>
          ) : (
            <>
              <section className="legal-section">
                <h3>1. ما هو «<span className="brand-wordmark">ميزان</span>»؟</h3>
                <p>
                  «<span className="brand-wordmark">ميزان</span>» أداة رقمية تساعدكِ على فحص توازن خطة مشروعكِ عبر 30 نقطة في 10 محاور. طوّرت المنصة وتديرها <strong>ميمونة الدغيثر</strong> في المملكة العربية السعودية.
                </p>
              </section>

              <section className="legal-section">
                <h3>2. التقييم أداة مساعدة فقط</h3>
                <p>
                  النتائج والرسوم وتحليلات الذكاء الاصطناعي تساعدكِ على التفكير بوضوح واكتشاف النواقص. لكنها ليست استشارة قانونية أو مالية رسمية، وقراركِ التجاري النهائي يعود لكِ وحدكِ.
                </p>
              </section>

              <section className="legal-section">
                <h3>3. سرّية المشاريع وحدود الأمان</h3>
                <p>
                  مشاريعكِ خاصة بكِ وحدكِ، ولا تطّلع إدارة الموقع على أي معلومات تخصها. نحمي البيانات بالطرق التقنية المعروفة، والموقع غير مسؤول عن أي اختراق غير مشروع يصدر من طرف خارجي. كما يلتزم كل مستخدم بحفظ سرّية كلمة مروره وعدم استخدام الموقع فيما يخالف الأنظمة.
                </p>
              </section>

              <section className="legal-section">
                <h3>4. الباقات والأسعار</h3>
                <ul className="legal-list">
                  <li><strong>الباقة التجريبية الشهرية:</strong> 35 ريالاً شهرياً (شامل الضريبة) لمشروع واحد فقط.</li>
                  <li><strong>الباقة السنوية الكاملة:</strong> 285 ريالاً سنوياً (شامل الضريبة) لعدد غير محدود من المشاريع.</li>
                  <li>أي تعديل مستقبلي في الأسعار يُعلن بوضوح قبل تطبيقه على الاشتراكات الجديدة.</li>
                </ul>
              </section>

              <section className="legal-section">
                <h3>5. حقوق المنصة والنظام المعمول به</h3>
                <p>
                  حقوق تصميم موقع «<span className="brand-wordmark">ميزان</span>» وبرمجته وهويته محفوظة لـ <strong>ميمونة الدغيثر</strong>. تخضع هذه الشروط للأنظمة المعمول بها في المملكة العربية السعودية، ويمكنكِ التواصل معنا في أي وقت عبر قسم «التواصل» أو عبر لينكدإن.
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
