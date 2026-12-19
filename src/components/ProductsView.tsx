import React from 'react';
import { Check, CreditCard, ExternalLink } from 'lucide-react';
import { PRODUCTS_CATALOG } from '../data/products';

export const ProductsView: React.FC = () => {
  return (
    <div className="products-page">
      <div className="page-intro">
        <div>
          <h1 className="page-title">المنتجات</h1>
          <p className="page-sub">قراءات ومراجع استراتيجية مقترحة لتطوير مشروعكِ.</p>
        </div>
      </div>

      <div className="products-stack">
        {PRODUCTS_CATALOG.map((product) => (
          <article key={product.id} className="product-feature-card">
            {/* Minimal Editorial Book Cover */}
            <div className="book-cover-art" aria-hidden="true">
              <div className="book-grid-dots">
                {Array.from({ length: 9 }).map((_, idx) => (
                  <span key={idx} />
                ))}
              </div>
              <div className="book-cover-titles" dir="ltr">
                <span className="book-kicker">MASTER MODEL</span>
                <strong>THE GRID</strong>
                <small>{product.author}</small>
              </div>
            </div>

            {/* Product Details */}
            <div className="product-body">
              <span className="stage-pill">{product.badge}</span>
              <h3 className="product-title">{product.titleAr}</h3>
              <p className="product-subtitle-en" dir="ltr">
                {product.subtitleEn} — {product.author}
              </p>
              <p className="product-desc">{product.description}</p>

              <ul className="product-highlights">
                {product.highlights.map((h, i) => (
                  <li key={i}>
                    <Check size={14} />
                    <span>{h}</span>
                  </li>
                ))}
              </ul>

              {product.links && product.links.length > 0 && (
                <div className="product-links-row">
                  {product.links.map((link) => (
                    <a
                      key={link.url}
                      href={link.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={link.primary ? 'btn-primary product-link' : 'btn-outline product-link'}
                    >
                      <span>{link.label}</span>
                      <ExternalLink size={14} />
                    </a>
                  ))}
                </div>
              )}
            </div>
          </article>
        ))}

        {/* Clean Future Payment Placeholder */}
        <div className="payment-soon-banner">
          <span className="soft-icon navy">
            <CreditCard size={18} />
          </span>
          <div>
            <strong>الشراء المباشر والدفع داخل الموقع — قريباً</strong>
            <p>سيتم إضافة بوابة دفع مباشرة قريباً لتوفير قوالب وأدلة استراتيجية إضافية جاهزة للتحميل الفوري.</p>
          </div>
        </div>
      </div>
    </div>
  );
};
