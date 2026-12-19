import React, { useEffect, useRef } from 'react';
import { HelpCircle, X } from 'lucide-react';

interface HelpDialogProps {
  onClose: () => void;
}

export const HelpDialog: React.FC<HelpDialogProps> = ({ onClose }) => {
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
              كيف تستخدم «ميزان»؟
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
            <strong>عرّفنا بمشروعك:</strong> اكتب اسم المشروع وتفاصيله الكاملة ومرحلته الحالية.
          </li>
          <li>
            <strong>حدّد النقاط الـ 30 بصدق:</strong> ضع ✓ على النقاط المتحققة فعلياً، واكتب سطراً عن الدليل أو السبب.
          </li>
          <li>
            <strong>اقرأ النجمة والميزان والقصة:</strong> يدقّق الذكاء الاصطناعي صحة كل اختيار، ويرسم توازن مشروعك في محاور «ميزان» العشرة، ويوضح ما تتجنّبه الآن.
          </li>
        </ol>

        <div className="modal-actions">
          <button type="button" className="btn-primary" onClick={onClose}>
            فهمت، لنبدأ
          </button>
        </div>
      </div>
    </div>
  );
};
