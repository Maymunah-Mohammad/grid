import React, { useEffect, useRef, useState } from 'react';
import { Loader2, ShieldAlert } from 'lucide-react';
import { verifyGoogleCredential, type AuthUser } from '../services/cloudApi';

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
  onSuccess: (user: AuthUser) => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ googleClientId, onSuccess }) => {
  const btnRef = useRef<HTMLDivElement | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scriptReady, setScriptReady] = useState(false);

  useEffect(() => {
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
  }, []);

  useEffect(() => {
    if (!scriptReady || !btnRef.current || !window.google?.accounts?.id || !googleClientId) return;

    window.google.accounts.id.initialize({
      client_id: googleClientId,
      callback: async (response) => {
        if (!response.credential) return;
        setLoading(true);
        setError(null);
        try {
          const user = await verifyGoogleCredential(response.credential);
          onSuccess(user);
        } catch (err: unknown) {
          setError(err instanceof Error ? err.message : 'فشل تسجيل الدخول.');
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
      width: 280,
    });
  }, [scriptReady, googleClientId, onSuccess]);

  return (
    <div className="login-shell">
      <div className="login-card">
        <img
          src="/mizan-logo.png"
          alt="شعار ميزان — تقييم وتوازن المشاريع"
          className="login-brand-logo"
        />
        <h1 className="sr-only">ميزان — تقييم وتوازن المشاريع</h1>
        <p className="login-sub">
          سجّلي دخولكِ بحساب Google لحفظ مشاريعكِ ومراجعاتكِ بأمان والوصول إليها من أي جهاز.
        </p>

        <div className="google-btn-holder">
          {loading ? (
            <div className="login-loading">
              <Loader2 size={18} className="spin" />
              <span>جارٍ التحقق من حسابكِ...</span>
            </div>
          ) : (
            <div ref={btnRef} />
          )}
        </div>

        {error && (
          <div className="login-error">
            <ShieldAlert size={16} />
            <span>{error}</span>
          </div>
        )}
      </div>
    </div>
  );
};
