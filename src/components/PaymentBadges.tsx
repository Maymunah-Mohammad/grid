import React from 'react';

export const PaymentBadges: React.FC = () => {
  return (
    <div className="footer-payments" aria-label="وسائل الدفع المقبولة عبر ميسّر">
      <span className="footer-payments-label">وسائل الدفع :</span>
      <div className="footer-payments-list" dir="ltr">
        {/* Apple Pay */}
        <span className="payment-badge-pill" title="Apple Pay">
          <svg
            width="44"
            height="18"
            viewBox="0 0 54 24"
            fill="none"
            role="img"
            aria-label="Apple Pay"
          >
            <path
              d="M12.95 7.45c.56-.69.94-1.64.84-2.6-.81.04-1.8.54-2.38 1.22-.52.6-.98 1.57-.86 2.5.91.07 1.83-.46 2.4-1.12zm.83 1.32c-1.33-.08-2.46.76-3.1.76-.64 0-1.61-.72-2.66-.7-1.37.02-2.63.8-3.33 2.02-1.42 2.47-.37 6.13 1.02 8.13.68.99 1.49 2.09 2.55 2.05 1.03-.04 1.42-.66 2.66-.66 1.24 0 1.59.66 2.67.64 1.1-.02 1.8-.99 2.47-1.98.78-1.14 1.1-2.25 1.12-2.31-.03-.01-2.15-.82-2.17-3.27-.02-2.05 1.67-3.03 1.75-3.08-.96-1.41-2.45-1.56-2.98-1.6z"
              fill="#161a22"
            />
            <text
              x="21"
              y="17.3"
              fill="#161a22"
              fontFamily="Plus Jakarta Sans, -apple-system, BlinkMacSystemFont, sans-serif"
              fontWeight="600"
              fontSize="14"
              letterSpacing="-0.2"
            >
              Pay
            </text>
          </svg>
        </span>

        {/* Samsung Pay */}
        <span className="payment-badge-pill" title="Samsung Pay">
          <svg
            width="76"
            height="18"
            viewBox="0 0 96 24"
            fill="none"
            role="img"
            aria-label="Samsung Pay"
          >
            <text
              x="2"
              y="16.5"
              fill="#1428A0"
              fontFamily="Plus Jakarta Sans, system-ui, sans-serif"
              fontWeight="800"
              fontSize="11.5"
              letterSpacing="0.4"
            >
              SAMSUNG
            </text>
            <text
              x="71"
              y="16.5"
              fill="#161a22"
              fontFamily="Plus Jakarta Sans, system-ui, sans-serif"
              fontWeight="600"
              fontSize="12"
            >
              Pay
            </text>
          </svg>
        </span>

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
