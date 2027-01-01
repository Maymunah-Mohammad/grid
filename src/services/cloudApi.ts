import type { Project } from '../types/project';
import type { MarketingConfig } from './analytics';

export type SubscriptionPlan = 'none' | 'monthly_trial' | 'annual';

export interface AuthUser {
  email: string;
  name: string;
  picture?: string;
  provider?: 'google' | 'apple' | 'huawei' | 'email';
  plan: SubscriptionPlan;
  planExpiresAt?: string | null;
  isSubscribed: boolean;
  isOwner?: boolean;
  maxProjects: number | null;
}

export interface AiQuotaInfo {
  used: number;
  limit: number | null;
  remaining: number | null;
  periodLabel: string;
  unlimited: boolean;
}

export interface SessionStatus {
  authEnabled: boolean;
  googleClientId: string;
  appleConfigured: boolean;
  huaweiConfigured: boolean;
  moyasarPublishableKey: string;
  moyasarTestMode: boolean;
  moyasarServerVerifyReady: boolean;
  passwordResetEmailReady?: boolean;
  user: AuthUser | null;
  aiQuota: AiQuotaInfo | null;
  cloudEnabled: boolean;
  aiReady: boolean;
  marketingConfig?: MarketingConfig;
}

export async function fetchSessionStatus(): Promise<SessionStatus> {
  try {
    const res = await fetch('/api/auth/me', { credentials: 'include' });
    if (!res.ok) throw new Error('status');
    return (await res.json()) as SessionStatus;
  } catch {
    return {
      authEnabled: true,
      googleClientId: '',
      appleConfigured: false,
      huaweiConfigured: false,
      moyasarPublishableKey: '',
      moyasarTestMode: false,
      moyasarServerVerifyReady: false,
      passwordResetEmailReady: false,
      user: null,
      aiQuota: null,
      cloudEnabled: false,
      aiReady: false,
      marketingConfig: undefined,
    };
  }
}

export async function registerWithEmail(params: {
  name: string;
  email: string;
  password: string;
}): Promise<AuthUser> {
  const res = await fetch('/api/auth/register', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = (await res.json()) as { user?: AuthUser; error?: string };
  if (!res.ok || !data.user) {
    throw new Error(data.error || 'تعذر إنشاء الحساب حالياً.');
  }
  return data.user;
}

export async function loginWithEmail(params: {
  email: string;
  password: string;
}): Promise<AuthUser> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = (await res.json()) as { user?: AuthUser; error?: string };
  if (!res.ok || !data.user) {
    throw new Error(data.error || 'تعذر تسجيل الدخول.');
  }
  return data.user;
}

export async function requestPasswordReset(email: string): Promise<{ message: string }> {
  const res = await fetch('/api/auth/forgot-password', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
  const data = (await res.json().catch(() => ({}))) as { message?: string; error?: string };
  if (!res.ok) {
    throw new Error(data.error || 'تعذر إرسال رابط إعادة تعيين كلمة المرور حالياً.');
  }
  return {
    message:
      data.message ||
      'إذا كان هذا البريد مسجّلاً بكلمة مرور لدينا، فقد أرسلنا رابط إعادة تعيين كلمة المرور.',
  };
}

export async function resetPasswordWithToken(params: {
  token: string;
  password: string;
}): Promise<{ message: string }> {
  const res = await fetch('/api/auth/reset-password', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = (await res.json().catch(() => ({}))) as { message?: string; error?: string };
  if (!res.ok) {
    throw new Error(data.error || 'تعذر تحديث كلمة المرور. يرجى طلب رابط جديد.');
  }
  return {
    message: data.message || 'تم تحديث كلمة المرور بنجاح. يمكنك الآن تسجيل الدخول.',
  };
}

export async function verifyGoogleCredential(credential: string): Promise<AuthUser> {
  const res = await fetch('/api/auth/google', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ credential }),
  });
  const data = (await res.json()) as { user?: AuthUser; error?: string };
  if (!res.ok || !data.user) {
    throw new Error(data.error || 'تعذر تسجيل الدخول بحساب Google.');
  }
  return data.user;
}

export async function confirmMoyasarPayment(params: {
  paymentId: string;
  plan: 'monthly_trial' | 'annual';
  status?: string;
}): Promise<{ user: AuthUser; verifiedByServer: boolean; mode: 'test' | 'live' }> {
  const res = await fetch('/api/billing/moyasar/confirm', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = (await res.json().catch(() => ({}))) as {
    user?: AuthUser;
    verifiedByServer?: boolean;
    mode?: 'test' | 'live';
    error?: string;
  };
  if (!res.ok || !data.user) {
    throw new Error(data.error || 'تعذر تأكيد الدفع عبر ميسّر.');
  }
  return {
    user: data.user,
    verifiedByServer: Boolean(data.verifiedByServer),
    mode: data.mode === 'live' ? 'live' : 'test',
  };
}

export async function activateSubscriptionPlan(
  plan: 'monthly_trial' | 'annual'
): Promise<AuthUser> {
  const res = await fetch('/api/billing/activate', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ plan }),
  });
  const data = (await res.json()) as { user?: AuthUser; error?: string };
  if (!res.ok || !data.user) {
    throw new Error(data.error || 'تعذر تفعيل الباقة حالياً.');
  }
  return data.user;
}

export async function logoutSession(): Promise<void> {
  try {
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
  } catch {
    // ignore
  }
}

export async function deleteMyAccount(): Promise<void> {
  const res = await fetch('/api/auth/account', {
    method: 'DELETE',
    credentials: 'include',
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(data.error || 'تعذر حذف الحساب حالياً.');
  }
}

export async function fetchCloudProjects(): Promise<{
  projects: Project[];
  cloudEnabled: boolean;
}> {
  const res = await fetch('/api/projects', { credentials: 'include' });
  if (!res.ok) throw new Error('فشل تحميل المشاريع من السحابة');
  return (await res.json()) as { projects: Project[]; cloudEnabled: boolean };
}

export async function saveCloudProject(project: Project): Promise<void> {
  const res = await fetch(`/api/projects/${encodeURIComponent(project.id)}`, {
    method: 'PUT',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(project),
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(data.error || 'تعذر حفظ المشروع في السحابة.');
  }
}

export async function importCloudProjects(projects: Project[]): Promise<void> {
  const res = await fetch('/api/projects/import', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ projects }),
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(data.error || 'تعذر استيراد المشاريع في السحابة.');
  }
}

export async function deleteCloudProject(projectId: string): Promise<void> {
  await fetch(`/api/projects/${encodeURIComponent(projectId)}`, {
    method: 'DELETE',
    credentials: 'include',
  });
}

export async function submitToolFeedback(params: {
  projectId: string;
  projectName: string;
  rating: 'positive' | 'negative';
  comment: string;
}): Promise<void> {
  const res = await fetch('/api/feedback', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(data.error || 'تعذر إرسال التقييم حالياً.');
  }
}

export async function submitContactMessage(params: {
  name: string;
  email: string;
  message: string;
}): Promise<void> {
  const res = await fetch('/api/contact', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(data.error || 'تعذر إرسال رسالتك حالياً.');
  }
}

export interface AdminFeedbackItem {
  id: string;
  userEmail: string;
  projectName: string;
  rating: 'positive' | 'negative';
  comment: string;
  createdAt: string;
}

export interface AdminContactItem {
  id: string;
  name: string;
  email: string;
  message: string;
  createdAt: string;
}

export interface AdminPaymentItem {
  paymentId: string;
  userEmail: string;
  plan: string;
  amountSar: number;
  status: string;
  mode: string;
  verifiedByServer: boolean;
  createdAt: string;
}

export interface AdminOverviewData {
  stats: {
    totalUsers: number;
    subscribedUsers: number;
    monthlyUsers: number;
    annualUsers: number;
    totalFeedback: number;
    positiveFeedback: number;
    negativeFeedback: number;
    totalContacts: number;
    liveRevenueSar: number;
    testPaymentsCount: number;
    moyasarTestMode: boolean;
  };
  feedback: AdminFeedbackItem[];
  contacts: AdminContactItem[];
  payments: AdminPaymentItem[];
  funnel: Array<{ event_name: string; total: number; unique_sessions: number }>;
  sources: Array<{
    source: string;
    campaign: string;
    sessions: number;
    signups: number;
    purchases: number;
  }>;
}

export async function fetchAdminOverview(): Promise<AdminOverviewData> {
  const res = await fetch('/api/admin/overview', { credentials: 'include' });
  const data = (await res.json().catch(() => ({}))) as AdminOverviewData & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || 'تعذر تحميل لوحة الإدارة.');
  }
  return data;
}

export async function resetTestSubscriptions(): Promise<{ resetCount: number }> {
  const res = await fetch('/api/admin/reset-test-subscriptions', {
    method: 'POST',
    credentials: 'include',
  });
  const data = (await res.json().catch(() => ({}))) as { resetCount?: number; error?: string };
  if (!res.ok) {
    throw new Error(data.error || 'تعذر تصفير اشتراكات التجربة.');
  }
  return { resetCount: Number(data.resetCount || 0) };
}

export async function downloadEncryptedAdminBackup(): Promise<{ filename: string }> {
  const res = await fetch('/api/admin/backup', {
    method: 'GET',
    credentials: 'include',
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(data.error || 'تعذر تحميل النسخة الاحتياطية المشفّرة.');
  }
  const cd = res.headers.get('content-disposition') || '';
  const match = cd.match(/filename="([^"]+)"/i);
  const filename = match?.[1] || `mizan-backup-${new Date().toISOString().slice(0, 10)}.enc.json`;
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  return { filename };
}
