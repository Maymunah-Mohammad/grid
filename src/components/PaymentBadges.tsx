import React from 'react';

export const PaymentBadges: React.FC = () => {
  return (
    <div className="footer-payments" aria-label="وسائل الدفع المقبولة عبر ميسّر">
      <span className="footer-payments-label">وسائل الدفع :</span>
      <div className="footer-payments-list" dir="ltr">
        {/* mada */}
        <span className="payment-badge-pill" title="مدى (mada)">
          <svg
            width="52"
            height="18"
            viewBox="0 0 68 24"
            fill="none"
            role="img"
            aria-label="مدى mada"
          >
            <rect x="2" y="5" width="15" height="5.5" rx="1.2" fill="#84BD00" />
            <rect x="2" y="13.5" width="15" height="5.5" rx="1.2" fill="#00A3E0" />
            <text
              x="21"
              y="17.2"
              fill="#004C7A"
              fontFamily="Plus Jakarta Sans, system-ui, sans-serif"
              fontWeight="800"
              fontSize="14.5"
              letterSpacing="-0.5"
            >
              mada
            </text>
          </svg>
        </span>

        {/* Visa */}
        <span className="payment-badge-pill" title="Visa">
          <svg
            width="44"
            height="18"
            viewBox="0 0 56 24"
            fill="none"
            role="img"
            aria-label="Visa"
          >
            <text
              x="28"
              y="17.5"
              textAnchor="middle"
              fill="#1434CB"
              fontFamily="Plus Jakarta Sans, system-ui, sans-serif"
              fontWeight="800"
              fontStyle="italic"
              fontSize="16"
              letterSpacing="0.5"
            >
              VISA
            </text>
          </svg>
        </span>

        {/* Mastercard */}
        <span className="payment-badge-pill" title="Mastercard">
          <svg
            width="36"
            height="18"
            viewBox="0 0 42 24"
            fill="none"
            role="img"
            aria-label="Mastercard"
          >
            <circle cx="16" cy="12" r="7.5" fill="#EB001B" />
            <circle cx="26" cy="12" r="7.5" fill="#F79E1B" />
            <path
              d="M21 6.41A7.5 7.5 0 0 1 21 17.59A7.5 7.5 0 0 1 21 6.41Z"
              fill="#FF5F00"
            />
          </svg>
        </span>
      </div>
    </div>
  );
};
