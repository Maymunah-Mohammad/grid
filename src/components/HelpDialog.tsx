import React, { useEffect, useRef } from 'react';
import { HelpCircle, Mail, X } from 'lucide-react';

interface HelpDialogProps {
  onClose: () => void;
  onContact: () => void;
}

export const HelpDialog: React.FC<HelpDialogProps> = ({ onClose, onContact }) => {
  const closeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    closeRef.current?.focus();
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-box"
        role="dialog"
        aria-modal="true"
        aria-labelledby="help-dialog-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <div className="modal-title-row">
            <span className="soft-icon navy" aria-hidden="true">
              <HelpCircle size={18} />
            </span>
            <h2 id="help-dialog-title" className="modal-heading">
              كيف تستخدمين <span className="brand-wordmark">ميزان</span>؟
            </h2>
          </div>
          <button
            ref={closeRef}
            type="button"
            className="btn-icon-subtle"
            onClick={onClose}
            aria-label="إغلاق نافذة المساعدة"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <ol className="help-steps-list">
          <li>
            <strong>أنشئي مشروعاً جديداً :</strong> اكتبي اسم المشروع وفكرته ومرحلته الحالية.
          </li>
          <li>
            <strong>حدّدي النقاط الـ 30 بصدق :</strong> ضعي ✓ فقط على النقاط المتحققة فعلياً، واكتبي سطراً واحداً عن الدليل أو السبب.
          </li>
          <li>
            <strong>اقرئي النجمة والميزان والقصة :</strong> يراجع الذكاء الاصطناعي صحة كل Check، ويرسم توازن مشروعكِ عبر محاور <span className="brand-wordmark">ميزان</span> العشرة، ويوضح ما يجب تجنّبه الآن.
          </li>
        </ol>

        <div className="modal-actions modal-actions-split">
          <button type="button" className="btn-primary" onClick={onClose}>
            حسناً، فهمت
          </button>
          <button
            type="button"
            className="btn-outline"
            onClick={() => {
              onClose();
              onContact();
            }}
          >
            <Mail size={15} aria-hidden="true" />
            <span>تواصل</span>
          </button>
        </div>
      </div>
    </div>
  );
};
