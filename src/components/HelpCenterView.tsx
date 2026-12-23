import React, { useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  HelpCircle,
  Loader2,
  Mail,
  Send,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { FAQ_ITEMS } from '../data/faq';
import { trackEvent } from '../services/analytics';
import {
  deleteMyAccount,
  submitContactMessage,
  type AuthUser,
} from '../services/cloudApi';

interface HelpCenterViewProps {
  user: AuthUser;
  onAccountDeleted: () => void;
}

export const HelpCenterView: React.FC<HelpCenterViewProps> = ({
  user,
  onAccountDeleted,
}) => {
  const [openFaqId, setOpenFaqId] = useState<string | null>(FAQ_ITEMS[0].id);
  const [contactName, setContactName] = useState(user.name || '');
  const [contactEmail, setContactEmail] = useState(user.email || '');
  const [contactMsg, setContactMsg] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const handleDeleteAccount = async () => {
    if (deletingAccount) return;
    setDeleteError(null);
    setDeletingAccount(true);
    try {
      await deleteMyAccount();
      onAccountDeleted();
    } catch (err: unknown) {
      setDeleteError(err instanceof Error ? err.message : 'تعذر حذف الحساب حالياً.');
      setDeletingAccount(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sending) return;
    setError(null);
    setSending(true);
    try {
      await submitContactMessage({
        name: contactName,
        email: contactEmail,
        message: contactMsg,
      });
      trackEvent('contact_submit');
      setSent(true);
      setContactMsg('');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'تعذر إرسال رسالتك حالياً.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="help-center-page">
      <section className="help-center-head" aria-labelledby="help-center-title">
        <span className="landing-eyebrow">مركز المساعدة</span>
        <h1 id="help-center-title" className="page-title">
          كيف نساعدك في «<span className="brand-wordmark">ميزان</span>»؟
        </h1>
        <p className="page-sub">
          خطوات الاستخدام السريع، إجابات الأسئلة الشائعة، ونموذج التواصل المباشر معنا.
        </p>
        <div className="help-center-jumps">
          <a href="#help-faq" className="btn-outline help-jump-btn">
            <HelpCircle size={15} aria-hidden="true" />
            <span>الأسئلة الشائعة</span>
          </a>
          <a href="#help-contact" className="btn-primary help-jump-btn">
            <Mail size={15} aria-hidden="true" />
            <span>تواصل معنا</span>
          </a>
        </div>
      </section>

      {/* 1. Quick 3-Step Usage Guide */}
      <section className="help-center-section" aria-labelledby="help-steps-heading">
        <h2 id="help-steps-heading" className="help-section-title">
          خطوات الاستخدام السريع
        </h2>
        <div className="help-steps-grid">
          <article className="help-step-card">
            <span className="help-step-num" aria-hidden="true">١</span>
            <h3>أنشئ مشروعاً جديداً</h3>
            <p>اكتب اسم المشروع وتفاصيله الكاملة واختر مرحلته الحالية.</p>
          </article>

          <article className="help-step-card">
            <span className="help-step-num" aria-hidden="true">٢</span>
            <h3>حدّد النقاط الـ 30 بصدق</h3>
            <p>ضع ✓ فقط على النقاط المتحققة فعلياً، واكتب تبريرك أو دليلك لكل نقطة.</p>
          </article>

          <article className="help-step-card">
            <span className="help-step-num" aria-hidden="true">٣</span>
            <h3>اقرأ التقييم والقصة</h3>
            <p>يراجع الذكاء الاصطناعي صحة تبريراتك ويوضح توازن المشروع وما يجب تجنّبه الآن.</p>
          </article>
        </div>
      </section>

      {/* 2. FAQ Accordion */}
      <section id="help-faq" className="help-center-section" aria-labelledby="help-faq-heading">
        <h2 id="help-faq-heading" className="help-section-title">
          الأسئلة الشائعة
        </h2>
        <div className="faq-list">
          {FAQ_ITEMS.map((item) => {
            const isOpen = openFaqId === item.id;
            return (
              <div key={item.id} className={`faq-item ${isOpen ? 'open' : ''}`}>
                <button
                  type="button"
                  className="faq-trigger"
                  aria-expanded={isOpen}
                  aria-controls={`help-faq-panel-${item.id}`}
                  onClick={() => {
                    const next = isOpen ? null : item.id;
                    setOpenFaqId(next);
                    if (next) trackEvent('faq_toggle', { faq_id: item.id });
                  }}
                >
                  <span>{item.q}</span>
                  <ChevronDown size={18} className="faq-chevron" aria-hidden="true" />
                </button>
                {isOpen && (
                  <div id={`help-faq-panel-${item.id}`} className="faq-answer">
                    <p>{item.a}</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 3. Direct Contact Form */}
      <section id="help-contact" className="help-center-section" aria-labelledby="help-contact-heading">
        <h2 id="help-contact-heading" className="help-section-title">
          التواصل معنا
        </h2>
        <div className="contact-card">
          {sent ? (
            <div className="contact-sent-box" role="status" aria-live="polite">
              <span className="soft-icon emerald" aria-hidden="true">
                <CheckCircle2 size={20} />
              </span>
              <h3>تم استلام رسالتك بنجاح</h3>
              <p>شكراً لتواصلك معنا، سنعود لك على بريدك الإلكتروني في أقرب وقت.</p>
              <button
                type="button"
                className="btn-outline"
                onClick={() => setSent(false)}
              >
                إرسال رسالة أخرى
              </button>
            </div>
          ) : (
            <form className="contact-form" onSubmit={handleSubmit}>
              <div className="contact-form-row">
                <div className="form-field">
                  <label htmlFor="help-contact-name">الاسم</label>
                  <input
                    id="help-contact-name"
                    type="text"
                    className="input-clean"
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    required
                  />
                </div>

                <div className="form-field">
                  <label htmlFor="help-contact-email">البريد الإلكتروني</label>
                  <input
                    id="help-contact-email"
                    type="email"
                    dir="ltr"
                    className="input-clean"
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="form-field">
                <label htmlFor="help-contact-message">رسالتك</label>
                <textarea
                  id="help-contact-message"
                  className="textarea-clean"
                  rows={4}
                  value={contactMsg}
                  onChange={(e) => setContactMsg(e.target.value)}
                  placeholder="اكتب استفسارك أو ملاحظتك أو المشكلة التي واجهتها هنا..."
                  required
                />
              </div>

              {error && (
                <div className="login-error" role="alert">
                  <ShieldAlert size={16} aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}

              <div className="contact-form-footer">
                <span className="contact-note">
                  <Mail size={14} aria-hidden="true" />
                  بيانات تواصلك تُستخدم فقط للرد على استفسارك.
                </span>
                <button type="submit" className="btn-primary" disabled={sending}>
                  {sending ? (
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

      {/* 4. Account Management & Permanent Deletion */}
      <section className="help-center-section" aria-labelledby="help-account-heading">
        <div className="account-danger-card">
          <div className="account-danger-copy">
            <h2 id="help-account-heading">إلغاء وحذف الحساب</h2>
            <p>
              يمكنك حذف حسابك (<span dir="ltr">{user.email}</span>) وجميع مشاريعك المحفوظة نهائياً في أي وقت. هذا الإجراء لا يمكن التراجع عنه، ولا يترتب عليه استرجاع لأي باقة مفعّلة مسبقاً.
            </p>
          </div>

          {deleteError && (
            <div className="login-error" role="alert">
              <ShieldAlert size={16} aria-hidden="true" />
              <span>{deleteError}</span>
            </div>
          )}

          {confirmDelete ? (
            <div className="account-danger-confirm" role="alert">
              <p className="account-danger-warn">
                هل أنت متأكد؟ سيتم حذف حسابك وجميع مشاريعك المحفوظة نهائياً فوراً.
              </p>
              <div className="account-danger-actions">
                <button
                  type="button"
                  className="btn-danger"
                  disabled={deletingAccount}
                  onClick={() => void handleDeleteAccount()}
                >
                  {deletingAccount ? (
                    <>
                      <Loader2 size={15} className="spin" aria-hidden="true" />
                      <span>جارٍ حذف الحساب...</span>
                    </>
                  ) : (
                    <>
                      <Trash2 size={15} aria-hidden="true" />
                      <span>نعم، احذف حسابي نهائياً</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  className="btn-outline"
                  disabled={deletingAccount}
                  onClick={() => {
                    setConfirmDelete(false);
                    setDeleteError(null);
                  }}
                >
                  إلغاء
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              className="btn-outline account-delete-trigger"
              onClick={() => setConfirmDelete(true)}
            >
              <Trash2 size={15} aria-hidden="true" />
              <span>حذف الحساب نهائياً</span>
            </button>
          )}
        </div>
      </section>
    </div>
  );
};
