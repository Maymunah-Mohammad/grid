import React, { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, Mail, Send, ShieldAlert, X } from 'lucide-react';
import { trackEvent } from '../services/analytics';
import { submitContactMessage, type AuthUser } from '../services/cloudApi';

interface ContactDialogProps {
  user: AuthUser;
  onClose: () => void;
}

export const ContactDialog: React.FC<ContactDialogProps> = ({ user, onClose }) => {
  const [name, setName] = useState(user.name || '');
  const [email, setEmail] = useState(user.email || '');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sending) return;
    setError(null);
    setSending(true);
    try {
      await submitContactMessage({ name, email, message });
      trackEvent('contact_submit');
      setSent(true);
      setMessage('');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'تعذر إرسال رسالتك حالياً.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="modal-box"
        role="dialog"
        aria-modal="true"
        aria-labelledby="contact-dialog-title"
      >
        <div className="modal-head">
          <div className="legal-head-title-wrap">
            <span className="soft-icon navy" aria-hidden="true">
              <Mail size={18} />
            </span>
            <h2 id="contact-dialog-title" className="modal-heading">
              التواصل والدعم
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

        {sent ? (
          <div className="contact-sent-box" role="status" aria-live="polite">
            <span className="soft-icon emerald" aria-hidden="true">
              <CheckCircle2 size={20} />
            </span>
            <h3>تم استلام رسالتك بنجاح</h3>
            <p>سنرد عليك على بريدك الإلكتروني في أقرب وقت.</p>
            <button type="button" className="btn-primary" onClick={onClose}>
              إغلاق
            </button>
          </div>
        ) : (
          <form className="contact-form" onSubmit={handleSubmit}>
            <div className="form-field">
              <label htmlFor="modal-contact-name">الاسم</label>
              <input
                id="modal-contact-name"
                type="text"
                className="input-clean"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="form-field">
              <label htmlFor="modal-contact-email">البريد الإلكتروني</label>
              <input
                id="modal-contact-email"
                type="email"
                dir="ltr"
                className="input-clean"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="form-field">
              <label htmlFor="modal-contact-message">رسالتك</label>
              <textarea
                id="modal-contact-message"
                className="textarea-clean"
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="اكتب استفسارك أو ملاحظتك هنا..."
                required
              />
            </div>

            {error && (
              <div className="login-error" role="alert">
                <ShieldAlert size={16} aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <div className="modal-actions">
              <button type="button" className="btn-outline" onClick={onClose}>
                إلغاء
              </button>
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
    </div>
  );
};
