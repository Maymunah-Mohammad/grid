import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Loader2, Mail, ShieldAlert } from 'lucide-react';
import {
  loginWithEmail,
  registerWithEmail,
  verifyGoogleCredential,
  type AuthUser,
} from '../services/cloudApi';

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: {
          initialize: (opts: {
            client_id: string;
            callback: (res: { credential?: string }) => void;
          }) => void;
          renderButton: (
            el: HTMLElement,
            opts: {
              theme?: 'outline' | 'filled_blue' | 'filled_black';
              size?: 'large' | 'medium' | 'small';
              shape?: 'rectangular' | 'pill';
              text?: 'signin_with' | 'continue_with';
              locale?: string;
              width?: number;
            }
          ) => void;
        };
      };
    };
  }
}

interface LoginScreenProps {
  googleClientId: string;
  appleConfigured: boolean;
  huaweiConfigured: boolean;
  initialMode?: 'register' | 'login';
  onSuccess: (user: AuthUser) => void;
  onBackHome: () => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  googleClientId,
  appleConfigured,
  huaweiConfigured,
  initialMode = 'register',
  onSuccess,
  onBackHome,
}) => {
  const btnRef = useRef<HTMLDivElement | null>(null);
  const [mode, setMode] = useState<'register' | 'login'>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [providerNotice, setProviderNotice] = useState<string | null>(null);
  const [scriptReady, setScriptReady] = useState(false);

  useEffect(() => {
    if (!googleClientId) return;
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]'
    );
    if (existing && window.google?.accounts?.id) {
      setScriptReady(true);
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => setScriptReady(true);
    script.onerror = () => setError('تعذر تحميل خدمة تسجيل الدخول من Google.');
    document.head.appendChild(script);
  }, [googleClientId]);

  useEffect(() => {
    if (!scriptReady || !btnRef.current || !window.google?.accounts?.id || !googleClientId) return;

    window.google.accounts.id.initialize({
      client_id: googleClientId,
      callback: async (response) => {
        if (!response.credential) return;
        setLoading(true);
        setError(null);
        setProviderNotice(null);
        try {
          const user = await verifyGoogleCredential(response.credential);
          onSuccess(user);
        } catch (err: unknown) {
          setError(err instanceof Error ? err.message : 'فشل تسجيل الدخول بحساب Google.');
        } finally {
          setLoading(false);
        }
      },
    });

    btnRef.current.innerHTML = '';
    window.google.accounts.id.renderButton(btnRef.current, {
      theme: 'outline',
      size: 'large',
      shape: 'pill',
      text: 'continue_with',
      locale: 'ar',
      width: 310,
    });
  }, [scriptReady, googleClientId, onSuccess]);

  const handleOAuthClick = (provider: 'google' | 'apple' | 'huawei') => {
    setError(null);
    if (provider === 'google' && !googleClientId) {
      setProviderNotice(
        'دخول Google مفعّل أونلاين على رابط Railway؛ للتجربة هنا محلياً يمكنكِ إنشاء حساب أو الدخول بالإيميل العادي أدناه فوراً.'
      );
      return;
    }
    if (provider === 'apple' && !appleConfigured) {
      setProviderNotice(
        'زر الدخول بحساب Apple جاهز في الواجهة وسيتفعّل تلقائياً فور ربط مفاتيح Apple Developer (Services ID). يمكنكِ المتابعة الآن عبر Google أو الإيميل العادي.'
      );
      return;
    }
    if (provider === 'huawei' && !huaweiConfigured) {
      setProviderNotice(
        'زر الدخول بحساب Huawei ID جاهز في الواجهة وسيتفعّل تلقائياً فور ربط مفاتيح Huawei AppGallery Connect. يمكنكِ المتابعة الآن عبر Google أو الإيميل العادي.'
      );
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setProviderNotice(null);
    setLoading(true);
    try {
      const user =
        mode === 'register'
          ? await registerWithEmail({ name, email, password })
          : await loginWithEmail({ email, password });
      onSuccess(user);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'حدث خطأ أثناء تسجيل الدخول.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="auth-page" aria-labelledby="auth-page-title">
      <div className="auth-card">
        <button type="button" className="back-link auth-back-btn" onClick={onBackHome}>
          <ArrowRight size={15} aria-hidden="true" />
          العودة إلى الرئيسية
        </button>

        <div className="brand-lockup compact">
          <img
            src="/mizan-mark.png"
            alt="شعار ميزان"
            className="brand-lockup-mark"
          />
          <span className="brand-lockup-name">ميزان</span>
          <span className="brand-lockup-tag">تقييم وتوازن المشاريع</span>
        </div>

        <h1 id="auth-page-title" className="auth-heading">
          {mode === 'register' ? (
            <>
              انضم إلى <span className="brand-wordmark">ميزان</span>
            </>
          ) : (
            <>
              تسجيل الدخول إلى <span className="brand-wordmark">ميزان</span>
            </>
          )}
        </h1>
        <p className="auth-sub">
          {mode === 'register'
            ? 'أنشئ حسابكِ في ثوانٍ ثم اختر الباقة المناسبة للبدء في تقييم مشروعكِ.'
            : 'سجّل دخولكِ للوصول إلى مشاريعكِ المحفوظة في السحابة.'}
        </p>

        {/* Social Providers: Google, Apple, Huawei */}
        <div className="oauth-stack">
          {googleClientId ? (
            <div className="google-btn-holder">
              <div ref={btnRef} />
            </div>
          ) : (
            <button
              type="button"
              className="oauth-btn google"
              disabled={loading}
              onClick={() => handleOAuthClick('google')}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#4285F4" d="M21.8 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.5a4.7 4.7 0 0 1-2 3.1v2.6h3.3c1.9-1.8 3-4.4 3-7.5z" />
                <path fill="#34A853" d="M12 22c2.8 0 5.1-.9 6.8-2.5l-3.3-2.6c-.9.6-2.1 1-3.5 1-2.7 0-5-1.8-5.8-4.3H2.8v2.7A10 10 0 0 0 12 22z" />
                <path fill="#FBBC05" d="M6.2 13.6a6 6 0 0 1 0-3.2V7.7H2.8a10 10 0 0 0 0 8.6l3.4-2.7z" />
                <path fill="#EA4335" d="M12 6.1c1.5 0 2.9.5 4 1.6l3-3A9.9 9.9 0 0 0 12 2a10 10 0 0 0-9.2 5.7l3.4 2.7C7 7.9 9.3 6.1 12 6.1z" />
              </svg>
              <span>المتابعة بحساب Google</span>
            </button>
          )}

          <button
            type="button"
            className="oauth-btn apple"
            disabled={loading}
            onClick={() => handleOAuthClick('apple')}
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M16.7 12.6c0-2.1 1.7-3.1 1.8-3.2-1-1.5-2.5-1.7-3.1-1.7-1.3-.1-2.5.8-3.2.8-.7 0-1.7-.8-2.8-.7-1.4 0-2.8.8-3.5 2.1-1.5 2.6-.4 6.4 1.1 8.5.7 1 1.6 2.2 2.7 2.1 1.1 0 1.5-.7 2.8-.7s1.7.7 2.8.7c1.2 0 1.9-1 2.6-2.1.8-1.2 1.2-2.4 1.2-2.5-.1 0-2.4-.9-2.4-3.3zM14.6 6.2c.6-.7 1-1.7.9-2.7-.9 0-1.9.6-2.5 1.3-.5.6-1 1.6-.9 2.6 1 .1 2-.5 2.5-1.2z" />
            </svg>
            <span>المتابعة بحساب Apple</span>
          </button>

          <button
            type="button"
            className="oauth-btn huawei"
            disabled={loading}
            onClick={() => handleOAuthClick('huawei')}
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M12 3c-1.1 2.2-1.7 4.7-1.5 7.4L6.2 5.2C5.4 7.3 5.8 9.9 7.3 12L2.5 10c.4 2.4 2.2 4.6 4.7 5.6L3 16.5c1.5 1.9 4.2 2.9 7 2.4L12 21l2-2.1c2.8.5 5.5-.5 7-2.4l-4.2-.9c2.5-1 4.3-3.2 4.7-5.6L16.7 12c1.5-2.1 1.9-4.7 1.1-6.8l-4.3 5.2C13.7 7.7 13.1 5.2 12 3z" />
            </svg>
            <span>المتابعة بحساب Huawei</span>
          </button>
        </div>

        {providerNotice && (
          <div className="auth-info-banner" role="status" aria-live="polite">
            <span>{providerNotice}</span>
          </div>
        )}

        <div className="auth-divider" aria-hidden="true">
          <span>أو بالبريد الإلكتروني العادي</span>
        </div>

        <form className="auth-form" onSubmit={handleEmailSubmit}>
          {mode === 'register' && (
            <div className="form-field">
              <label htmlFor="auth-name">الاسم</label>
              <input
                id="auth-name"
                type="text"
                className="input-clean"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="مثال: ميمونة محمد"
                required
                autoComplete="name"
              />
            </div>
          )}

          <div className="form-field">
            <label htmlFor="auth-email">البريد الإلكتروني</label>
            <input
              id="auth-email"
              type="email"
              dir="ltr"
              className="input-clean"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              required
              autoComplete="email"
            />
          </div>

          <div className="form-field">
            <label htmlFor="auth-password">كلمة المرور</label>
            <input
              id="auth-password"
              type="password"
              dir="ltr"
              className="input-clean"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="6 أحرف على الأقل"
              minLength={6}
              required
              autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
            />
          </div>

          {error && (
            <div className="login-error" role="alert">
              <ShieldAlert size={16} aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <button type="submit" className="btn-primary auth-submit-btn" disabled={loading}>
            {loading ? (
              <>
                <Loader2 size={16} className="spin" aria-hidden="true" />
                <span>جارٍ المتابعة...</span>
              </>
            ) : (
              <>
                <Mail size={16} aria-hidden="true" />
                <span>
                  {mode === 'register' ? 'إنشاء الحساب والانتقال للباقات' : 'تسجيل الدخول'}
                </span>
              </>
            )}
          </button>
        </form>

        <div className="auth-mode-switch">
          {mode === 'register' ? (
            <>
              <span>لديكِ حساب مسبقاً؟</span>
              <button
                type="button"
                className="link-inline-btn"
                onClick={() => {
                  setError(null);
                  setMode('login');
                }}
              >
                سجّلي الدخول هنا
              </button>
            </>
          ) : (
            <>
              <span>
                مستخدمة جديدة في <span className="brand-wordmark">ميزان</span>؟
              </span>
              <button
                type="button"
                className="link-inline-btn"
                onClick={() => {
                  setError(null);
                  setMode('register');
                }}
              >
                أنشئي حساباً جديداً
              </button>
            </>
          )}
        </div>
      </div>
    </section>
  );
};
