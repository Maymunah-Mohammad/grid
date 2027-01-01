import React, { useCallback, useEffect, useState } from 'react';
import {
  CreditCard,
  FolderKanban,
  HelpCircle,
  LayoutDashboard,
  Loader2,
  Lock,
  LogIn,
  LogOut,
  Menu,
  PlusCircle,
  Undo2,
  X,
} from 'lucide-react';
import { AdminDashboardView } from './components/AdminDashboardView';
import { ConfirmDialog } from './components/ConfirmDialog';
import { HelpCenterView } from './components/HelpCenterView';
import { HomeLandingView } from './components/HomeLandingView';
import { LegalDialog, type LegalTab } from './components/LegalDialog';
import { PaymentBadges } from './components/PaymentBadges';
import { LoginScreen } from './components/LoginScreen';
import { NewProjectWizard } from './components/NewProjectWizard';
import { PlansCheckoutView } from './components/PlansCheckoutView';
import { ProjectDetailsView } from './components/ProjectDetailsView';
import { ProjectsListView } from './components/ProjectsListView';
import { GRID_ITEMS, INITIAL_SAMPLE_PROJECTS, PILATES_STUDIO_PROJECT } from './data/grid27';
import {
  confirmMoyasarPayment,
  deleteCloudProject,
  fetchCloudProjects,
  fetchSessionStatus,
  importCloudProjects,
  logoutSession,
  saveCloudProject,
  submitToolFeedback,
  type AiQuotaInfo,
  type AuthUser,
} from './services/cloudApi';
import { runGeminiReview } from './services/geminiReview';
import { initAnalytics, trackEvent } from './services/analytics';
import type { GridItemId, Project, ToolFeedback } from './types/project';

const STORAGE_KEY = 'the_grid_projects_v4';
const PILATES_SEED_FLAG = 'the_grid_seeded_pilates_v1';
const DEFAULT_CLOUD_URL = 'https://mizan-for-businesses.up.railway.app';

type ViewMode =
  | { type: 'home' }
  | { type: 'auth'; mode: 'register' | 'login' | 'forgot' | 'reset'; resetToken?: string }
  | { type: 'plans'; preferredPlan?: 'monthly_trial' | 'annual' }
  | { type: 'projects' }
  | { type: 'new'; editingId?: string }
  | { type: 'details'; projectId: string }
  | { type: 'help' }
  | { type: 'admin' };

interface ToastState {
  message: string;
  tone?: 'info' | 'error';
  undoAction?: () => void;
}

function encodeProjectsForHash(list: Project[]): string {
  const json = JSON.stringify(list);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function decodeProjectsFromHash(): Project[] | null {
  try {
    const hash = window.location.hash || '';
    if (!hash.startsWith('#import=')) return null;
    // Strip hash immediately so sensitive payload does not linger in browser URL
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
    const raw = hash.slice('#import='.length).replace(/-/g, '+').replace(/_/g, '/');
    const pad = raw.length % 4 === 0 ? '' : '='.repeat(4 - (raw.length % 4));
    const binary = atob(raw + pad);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json) as unknown[];
    if (!Array.isArray(parsed)) return null;
    const sanitized = sanitizeImportedProjects(parsed);
    return sanitized.length > 0 ? sanitized : null;
  } catch {
    return null;
  }
}

const VALID_STAGES = new Set<Project['stage']>(['idea', 'below_be', 'above_be', 'scale']);

function sanitizeImportedProjects(list: unknown[]): Project[] {
  const result: Project[] = [];
  for (const item of list.slice(0, 50)) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const rec = item as Record<string, unknown>;
    const rawId = typeof rec.id === 'string' ? rec.id.trim().slice(0, 80) : '';
    const name = typeof rec.name === 'string' ? rec.name.trim().slice(0, 160) : '';
    if (!rawId || !name || !/^[a-zA-Z0-9_.:-]+$/.test(rawId)) continue;

    const idea = typeof rec.idea === 'string' ? rec.idea.trim().slice(0, 4000) : '';
    const stage: Project['stage'] =
      typeof rec.stage === 'string' && VALID_STAGES.has(rec.stage as Project['stage'])
        ? (rec.stage as Project['stage'])
        : 'idea';
    const checkedItems = Array.isArray(rec.checkedItems)
      ? Array.from(
          new Set(
            rec.checkedItems.filter(
              (x): x is GridItemId => typeof x === 'string' && x in GRID_ITEMS
            )
          )
        ).slice(0, 33)
      : [];
    const reasons: Partial<Record<GridItemId, string>> = {};
    if (rec.reasons && typeof rec.reasons === 'object' && !Array.isArray(rec.reasons)) {
      for (const [k, v] of Object.entries(rec.reasons as Record<string, unknown>)) {
        if (k in GRID_ITEMS && typeof v === 'string') {
          const trimmed = v.trim().slice(0, 500);
          if (trimmed) reasons[k as GridItemId] = trimmed;
        }
      }
    }
    const createdAt =
      typeof rec.createdAt === 'string' && !Number.isNaN(Date.parse(rec.createdAt))
        ? rec.createdAt
        : new Date().toISOString();

    result.push({
      id: rawId,
      name,
      idea,
      stage,
      checkedItems,
      reasons,
      createdAt,
    });
  }
  return result;
}

function recoverLegacyLocalProjects(): Project[] {
  const recovered: Project[] = [];
  const stageMap: Record<string, Project['stage']> = {
    idea: 'idea',
    launch: 'idea',
    below_be: 'below_be',
    above_be: 'above_be',
    scale: 'scale',
    below: 'below_be',
    at: 'below_be',
    above: 'above_be',
  };

  const tryPush = (
    name: unknown,
    checkedItems: unknown,
    stageRaw: unknown,
    id: string,
    createdAt?: string
  ) => {
    if (typeof name !== 'string' || !name.trim()) return;
    const validChecked = Array.isArray(checkedItems)
      ? (checkedItems.filter((x) => typeof x === 'string' && x in GRID_ITEMS) as GridItemId[])
      : [];
    recovered.push({
      id,
      name: name.trim(),
      idea: '',
      stage: stageMap[String(stageRaw)] ?? 'idea',
      checkedItems: validChecked,
      createdAt: createdAt || new Date().toISOString(),
    });
  };

  try {
    const v3Cur = localStorage.getItem('the_grid_27_current_v3');
    if (v3Cur) {
      const p = JSON.parse(v3Cur);
      tryPush(p?.projectName, p?.checkedItems, p?.situation?.stage, 'recovered_v3_cur');
    }
    const v3Sc = localStorage.getItem('the_grid_27_scenarios_v3');
    if (v3Sc) {
      const arr = JSON.parse(v3Sc);
      if (Array.isArray(arr)) {
        for (const sc of arr) {
          tryPush(
            sc?.name || sc?.state?.projectName,
            sc?.state?.checkedItems,
            sc?.state?.situation?.stage,
            `recovered_${sc?.id || Date.now()}`,
            sc?.updatedAt
          );
        }
      }
    }
    for (const key of ['strategy_sim_current_v2', 'strategy_balance_current_v1']) {
      const raw = localStorage.getItem(key);
      if (raw) {
        const p = JSON.parse(raw);
        if (
          typeof p?.projectName === 'string' &&
          p.projectName.trim() &&
          !p.projectName.includes('حالة:') &&
          !p.projectName.includes('نموذج')
        ) {
          tryPush(p.projectName, [], p?.breakEven, `recovered_${key}`);
        }
      }
    }
  } catch {
    // ignore malformed legacy data
  }

  return recovered;
}

function storageKeyForUser(email?: string | null): string {
  if (!email) return STORAGE_KEY;
  const clean = email.trim().toLowerCase();
  return `${STORAGE_KEY}_${clean}`;
}

function sanitizeLegacyProjectIdea(idea: string): string {
  if (!idea) return '';
  return idea
    .replace(
      /جاهز لاختيار نقاط\s+(?:The\s+Grid|ميزان)\s+الـ\s*(?:27|30)\s+وتقييم توازن الاستراتيجية/gi,
      'جاهز لتقييم توازن الاستراتيجية عبر «ميزان»'
    )
    .replace(/\bThe\s+Grid\b/gi, '«ميزان»');
}

function loadLocalProjectsForUser(email?: string | null): Project[] {
  const key = storageKeyForUser(email);
  let current: Project[] = [];
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw) as Project[];
      if (Array.isArray(parsed)) {
        current = parsed.map((p) =>
          p && typeof p.idea === 'string'
            ? { ...p, idea: sanitizeLegacyProjectIdea(p.idea) }
            : p
        );
      }
    }
  } catch {
    // ignore storage errors
  }

  if (key === STORAGE_KEY) {
    const legacy = recoverLegacyLocalProjects();
    if (legacy.length > 0) {
      const existingNames = new Set(current.map((p) => p.name.trim()));
      const merged = [...current];
      for (const item of legacy) {
        if (!existingNames.has(item.name.trim())) {
          merged.unshift(item);
          existingNames.add(item.name.trim());
        }
      }
      current = merged;
    }

    if (current.length === 0) {
      current = [...INITIAL_SAMPLE_PROJECTS];
    }

    try {
      if (!localStorage.getItem(PILATES_SEED_FLAG)) {
        const hasPilates = current.some(
          (p) => p.id === PILATES_STUDIO_PROJECT.id || p.name.includes('بيلاتس')
        );
        if (!hasPilates) {
          current = [PILATES_STUDIO_PROJECT, ...current];
        }
        localStorage.setItem(PILATES_SEED_FLAG, '1');
      }
    } catch {
      // ignore
    }
  }

  return current;
}

export const App: React.FC = () => {
  const [projects, setProjects] = useState<Project[]>([]);
  const [view, setView] = useState<ViewMode>({ type: 'home' });

  const [booting, setBooting] = useState(true);
  const [googleClientId, setGoogleClientId] = useState('');
  const [moyasarPublishableKey, setMoyasarPublishableKey] = useState('');
  const [moyasarTestMode, setMoyasarTestMode] = useState(false);
  const [moyasarServerVerifyReady, setMoyasarServerVerifyReady] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [aiQuota, setAiQuota] = useState<AiQuotaInfo | null>(null);
  const [cloudEnabled, setCloudEnabled] = useState(false);
  const [aiReady, setAiReady] = useState(false);
  const [publicSiteUrl, setPublicSiteUrl] = useState(DEFAULT_CLOUD_URL);

  const [preferredPlan, setPreferredPlan] = useState<'monthly_trial' | 'annual'>('annual');
  const [activeHomeSection, setActiveHomeSection] = useState<'top' | 'try-mini' | 'live-examples' | 'pricing' | 'faq' | 'contact'>('top');
  const [aiLoadingId, setAiLoadingId] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [pendingHashImport, setPendingHashImport] = useState<Project[] | null>(() =>
    decodeProjectsFromHash()
  );

  // Jakob Usability safeguards: confirmation dialog, legal dialog, live status toast with Undo
  const [projectToDelete, setProjectToDelete] = useState<Project | null>(null);
  const [legalTab, setLegalTab] = useState<LegalTab | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileMenuOpen]);

  const showToast = useCallback((next: ToastState) => {
    setToast(next);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), toast.undoAction ? 5500 : 3500);
    return () => window.clearTimeout(t);
  }, [toast]);

  const isLocalhost =
    typeof window !== 'undefined' &&
    (window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost');

  const loadUserWorkspace = useCallback(
    async (activeUser: AuthUser, isCloud: boolean) => {
      if (!activeUser.isSubscribed) {
        setProjects([]);
        return;
      }

      if (isCloud) {
        try {
          const data = await fetchCloudProjects();
          if (data.cloudEnabled) {
            setProjects(
              data.projects.map((p) =>
                p && typeof p.idea === 'string'
                  ? { ...p, idea: sanitizeLegacyProjectIdea(p.idea) }
                  : p
              )
            );
            return;
          }
        } catch {
          // fall back to local storage for user
        }
      }

      setProjects(loadLocalProjectsForUser(activeUser.email));
    },
    []
  );

  useEffect(() => {
    document.documentElement.lang = 'ar';
    document.documentElement.dir = 'rtl';

    let active = true;
    fetchSessionStatus().then(async (status) => {
      if (!active) return;
      setGoogleClientId(status.googleClientId);
      setMoyasarPublishableKey(status.moyasarPublishableKey || '');
      setMoyasarTestMode(Boolean(status.moyasarTestMode));
      setMoyasarServerVerifyReady(Boolean(status.moyasarServerVerifyReady));
      setUser(status.user);
      setAiQuota(status.aiQuota ?? null);
      setCloudEnabled(status.cloudEnabled);
      setAiReady(status.aiReady);
      if (status.marketingConfig?.publicSiteUrl) {
        setPublicSiteUrl(status.marketingConfig.publicSiteUrl);
      }
      initAnalytics(status.marketingConfig, { allowSessionReplay: !status.user });
      trackEvent('page_view');

      // Handle password reset link (?reset_token=...) and scrub token from browser URL immediately
      const params = new URLSearchParams(window.location.search);
      const rawResetToken = (params.get('reset_token') || '').trim();
      if (rawResetToken) {
        window.history.replaceState(null, '', window.location.pathname + window.location.hash);
        if (active) {
          setView({ type: 'auth', mode: 'reset', resetToken: rawResetToken });
          setBooting(false);
        }
        return;
      }

      // Handle Moyasar payment callback redirect (?payment_callback=moyasar&plan=...&id=...&status=...)
      const isMoyasarCb = params.get('payment_callback') === 'moyasar';
      if (isMoyasarCb) {
        const paymentId = (params.get('id') || '').trim();
        const cbPlan = params.get('plan') === 'monthly_trial' ? 'monthly_trial' : 'annual';
        const cbStatus = (params.get('status') || '').trim().toLowerCase();
        const cbMessage = (params.get('message') || '').trim();

        // Clean query params from URL immediately
        window.history.replaceState(null, '', window.location.pathname + window.location.hash);

        if (status.user && paymentId && cbStatus !== 'failed') {
          try {
            const result = await confirmMoyasarPayment({
              paymentId,
              plan: cbPlan,
              status: cbStatus,
            });
            if (!active) return;
            setUser(result.user);
            setCheckoutError(null);
            await loadUserWorkspace(result.user, status.cloudEnabled);
            if (active) {
              trackEvent('purchase', {
                plan: result.user.plan,
                value: result.user.plan === 'annual' ? 285 : 35,
                currency: 'SAR',
                mode: result.mode,
              });
              setView({ type: 'projects' });
              showToast({
                message:
                  result.user.plan === 'annual'
                    ? 'تم تأكيد الدفع عبر ميسّر وتفعيل الباقة السنوية الكاملة بنجاح!'
                    : 'تم تأكيد الدفع عبر ميسّر وتفعيل الباقة الشهرية بنجاح!',
              });
              setBooting(false);
            }
            return;
          } catch (err: unknown) {
            if (!active) return;
            setCheckoutError(
              err instanceof Error ? err.message : 'تعذر تأكيد الدفع عبر ميسّر. حاول مرة أخرى.'
            );
            setView({ type: 'plans', preferredPlan: cbPlan });
            setBooting(false);
            return;
          }
        } else if (status.user) {
          setCheckoutError(
            cbMessage
              ? `لم تكتمل عملية الدفع عبر ميسّر (${cbMessage}).`
              : 'لم تكتمل عملية الدفع عبر ميسّر. يمكنك المحاولة مرة أخرى.'
          );
          setView({ type: 'plans', preferredPlan: cbPlan });
          setBooting(false);
          return;
        }
      }

      if (status.user) {
        if (status.user.isSubscribed) {
          await loadUserWorkspace(status.user, status.cloudEnabled);
          if (active) setView({ type: 'projects' });
        } else {
          if (active) setView({ type: 'plans', preferredPlan: 'annual' });
        }
      } else {
        if (active) setView({ type: 'home' });
      }
      if (active) setBooting(false);
    });

    return () => {
      active = false;
    };
  }, [loadUserWorkspace]);

  useEffect(() => {
    if (!user?.isSubscribed || cloudEnabled) return;
    try {
      localStorage.setItem(storageKeyForUser(user.email), JSON.stringify(projects));
    } catch {
      // ignore
    }
  }, [projects, user, cloudEnabled]);

  const handleJoinClick = (plan?: 'monthly_trial' | 'annual') => {
    const nextPlan = plan ?? preferredPlan;
    setPreferredPlan(nextPlan);
    if (user) {
      trackEvent('view_checkout', { plan: nextPlan, value: nextPlan === 'annual' ? 285 : 35, currency: 'SAR' });
      setView({ type: 'plans', preferredPlan: nextPlan });
    } else {
      trackEvent('view_auth', { mode: 'register', plan: nextPlan });
      setView({ type: 'auth', mode: 'register' });
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAuthSuccess = async (loggedInUser: AuthUser, isNewAccount = false) => {
    setUser(loggedInUser);
    trackEvent(isNewAccount ? 'sign_up' : 'login', { provider: loggedInUser.provider || 'email' });
    if (loggedInUser.isSubscribed) {
      await loadUserWorkspace(loggedInUser, cloudEnabled);
      setView({ type: 'projects' });
      showToast({ message: `أهلاً بعودتك ${loggedInUser.name}!` });
    } else {
      trackEvent('view_checkout', {
        plan: preferredPlan,
        value: preferredPlan === 'annual' ? 285 : 35,
        currency: 'SAR',
      });
      setView({ type: 'plans', preferredPlan });
      showToast({ message: 'تم تسجيل الحساب بنجاح — اختر باقتك للمتابعة.' });
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handlePlanActivated = async (updatedUser: AuthUser) => {
    setUser(updatedUser);
    trackEvent('purchase', {
      plan: updatedUser.plan,
      value: updatedUser.plan === 'annual' ? 285 : 35,
      currency: 'SAR',
      mode: 'fallback',
    });
    await loadUserWorkspace(updatedUser, cloudEnabled);
    setView({ type: 'projects' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
    showToast({
      message:
        updatedUser.plan === 'annual'
          ? 'تم تفعيل الباقة السنوية الكاملة بنجاح — يمكنك إضافة عدد غير محدود من المشاريع!'
          : 'تم تفعيل الباقة الشهرية (35 ريال · مشروع واحد) بنجاح — ابدأ بمشروعك الآن!',
    });
  };

  const handleOpenNewProject = () => {
    if (!user?.isSubscribed) {
      setView({ type: 'plans', preferredPlan });
      return;
    }
    if (user.maxProjects !== null && projects.length >= user.maxProjects) {
      setPreferredPlan('annual');
      setView({ type: 'plans', preferredPlan: 'annual' });
      window.scrollTo({ top: 0, behavior: 'smooth' });
      showToast({
        message:
          'الباقة الشهرية (35 ريال) تتيح مشروعاً واحداً فقط — يمكنك الترقية للباقة السنوية (285 ريال) لعدد غير محدود من المشاريع.',
        tone: 'error',
      });
      return;
    }
    setView({ type: 'new' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleTransferToCloud = () => {
    const realProjects = projects.filter((p) => !p.id.startsWith('sample_'));
    const toSend = realProjects.length > 0 ? realProjects : projects;
    const encoded = encodeProjectsForHash(toSend);
    window.open(`${publicSiteUrl}/#import=${encoded}`, '_blank', 'noopener,noreferrer');
  };

  const navigateToHomeSection = (
    section: 'top' | 'try-mini' | 'live-examples' | 'pricing' | 'faq' | 'contact'
  ) => {
    setActiveHomeSection(section);
    setView({ type: 'home' });
    window.setTimeout(() => {
      if (section === 'top') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        document.getElementById(section)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 40);
  };

  const handleAccountDeleted = () => {
    if (user?.email) {
      try {
        localStorage.removeItem(storageKeyForUser(user.email));
      } catch {
        // ignore storage errors
      }
    }
    setUser(null);
    setAiQuota(null);
    setProjects([]);
    setActiveHomeSection('top');
    setView({ type: 'home' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
    showToast({ message: 'تم حذف حسابك وجميع مشاريعك نهائياً.' });
  };

  const handleLogout = async () => {
    setUser(null);
    setAiQuota(null);
    setProjects([]);
    setActiveHomeSection('top');
    setView({ type: 'home' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
    await logoutSession();
    showToast({ message: 'تم تسجيل الخروج بنجاح.' });
  };

  const triggerAiReviewForProject = async (targetProject: Project) => {
    setAiLoadingId(targetProject.id);
    setAiError(null);
    try {
      const { review, aiQuota: nextQuota } = await runGeminiReview(targetProject);
      if (nextQuota) setAiQuota(nextQuota);
      const updatedProject: Project = { ...targetProject, aiReview: review };
      setProjects((prev) =>
        prev.map((p) => (p.id === targetProject.id ? updatedProject : p))
      );
      if (cloudEnabled) {
        void saveCloudProject(updatedProject).catch(() => {});
      }
      showToast({ message: 'اكتملت مراجعة الذكاء الاصطناعي وتم تحديث القصة والميزان.' });
    } catch (err: unknown) {
      setAiError(err instanceof Error ? err.message : 'تعذر الاتصال بـ Gemini AI');
    } finally {
      setAiLoadingId((cur) => (cur === targetProject.id ? null : cur));
    }
  };

  const handleSaveProject = async (project: Project, shouldTriggerAi: boolean) => {
    const isExisting = projects.some((p) => p.id === project.id);
    if (!isExisting && user && user.maxProjects !== null && projects.length >= user.maxProjects) {
      setPreferredPlan('annual');
      setView({ type: 'plans', preferredPlan: 'annual' });
      showToast({
        message:
          'الباقة الشهرية (35 ريال) تتيح مشروعاً واحداً فقط — يمكنك الترقية للباقة السنوية (285 ريال) لمشاريع غير محدودة.',
        tone: 'error',
      });
      return;
    }

    if (cloudEnabled) {
      try {
        await saveCloudProject(project);
      } catch (err: unknown) {
        showToast({
          message: err instanceof Error ? err.message : 'تعذر حفظ المشروع في السحابة.',
          tone: 'error',
        });
        return;
      }
    }

    setProjects((prev) =>
      isExisting ? prev.map((p) => (p.id === project.id ? project : p)) : [project, ...prev]
    );
    setAiError(null);
    setView({ type: 'details', projectId: project.id });
    window.scrollTo({ top: 0, behavior: 'smooth' });
    showToast({
      message: cloudEnabled
        ? `تم حفظ «${project.name}» في السحابة بنجاح.`
        : `تم حفظ «${project.name}» بنجاح.`,
    });

    if (shouldTriggerAi) {
      void triggerAiReviewForProject(project);
    }
  };

  const handleToggleItemOnProject = (
    projectId: string,
    itemId: GridItemId,
    withUndoToast = false
  ) => {
    const previousProject = projects.find((p) => p.id === projectId);
    if (!previousProject) return;

    const exists = previousProject.checkedItems.includes(itemId);
    const wasAdded = !exists;
    const nextChecked = exists
      ? previousProject.checkedItems.filter((x) => x !== itemId)
      : [...previousProject.checkedItems, itemId];
    const nextAiReview = previousProject.aiReview
      ? {
          ...previousProject.aiReview,
          itemReviews: Object.fromEntries(
            Object.entries(previousProject.aiReview.itemReviews).filter(([k]) => k !== itemId)
          ),
        }
      : null;

    const updatedProject: Project = {
      ...previousProject,
      checkedItems: nextChecked,
      aiReview: nextAiReview,
    };

    setProjects((prev) => prev.map((p) => (p.id === projectId ? updatedProject : p)));

    if (cloudEnabled) {
      void saveCloudProject(updatedProject).catch(() => {});
    }

    if (withUndoToast) {
      const itemTitle = GRID_ITEMS[itemId]?.titleAr ?? '';
      showToast({
        message: wasAdded
          ? `تمت إضافة «${itemTitle}» إلى مشروع «${previousProject.name}».`
          : `تمت إزالة «${itemTitle}» من مشروع «${previousProject.name}».`,
        undoAction: () => {
          setProjects((prev) =>
            prev.map((p) => (p.id === projectId ? previousProject : p))
          );
          if (cloudEnabled) {
            void saveCloudProject(previousProject).catch(() => {});
          }
          setToast(null);
        },
      });
    }
  };

  const handleSubmitToolFeedback = async (
    targetProject: Project,
    feedback: ToolFeedback
  ) => {
    await submitToolFeedback({
      projectId: targetProject.id,
      projectName: targetProject.name,
      rating: feedback.rating,
      comment: feedback.comment,
    });
    const updatedProject: Project = { ...targetProject, toolFeedback: feedback };
    setProjects((prev) =>
      prev.map((p) => (p.id === targetProject.id ? updatedProject : p))
    );
    if (cloudEnabled) {
      void saveCloudProject(updatedProject).catch(() => {});
    }
    showToast({ message: 'شكراً لتقييمك! تم حفظ ملاحظتك بنجاح.' });
  };

  const confirmDeleteProject = () => {
    if (!projectToDelete) return;
    const deleted = projectToDelete;
    setProjects((prev) => prev.filter((p) => p.id !== deleted.id));
    if (cloudEnabled) {
      void deleteCloudProject(deleted.id);
    }
    if (view.type === 'details' && view.projectId === deleted.id) {
      setView({ type: 'projects' });
    }
    setProjectToDelete(null);

    showToast({
      message: `تم حذف مشروع «${deleted.name}».`,
      undoAction: () => {
        setProjects((prev) => [deleted, ...prev]);
        if (cloudEnabled) {
          void saveCloudProject(deleted).catch(() => {});
        }
        setToast(null);
      },
    });
  };

  const handleImportProjects = async (incoming: Project[]) => {
    let valid = sanitizeImportedProjects(incoming);
    if (valid.length === 0) {
      showToast({ message: 'لم يتم العثور على مشاريع صالحة داخل الملف.', tone: 'error' });
      return;
    }

    const existingIds = new Set(projects.map((p) => p.id));
    if (user?.maxProjects !== null && user?.maxProjects !== undefined) {
      const remaining = Math.max(0, user.maxProjects - projects.length);
      const allowed: Project[] = [];
      let newCount = 0;
      for (const p of valid) {
        if (existingIds.has(p.id)) {
          allowed.push(p);
        } else if (newCount < remaining) {
          allowed.push(p);
          newCount += 1;
        }
      }
      if (allowed.length === 0) {
        showToast({
          message: 'الباقة الشهرية تتيح مشروعاً واحداً فقط — يرجى الترقية للباقة السنوية لاستيراد مشاريع إضافية.',
          tone: 'error',
        });
        return;
      }
      valid = allowed;
    }

    if (cloudEnabled) {
      try {
        await importCloudProjects(valid);
      } catch (err: unknown) {
        showToast({
          message: err instanceof Error ? err.message : 'تعذر استيراد المشاريع في السحابة.',
          tone: 'error',
        });
        return;
      }
    }

    setProjects((prev) => {
      const map = new Map(prev.map((p) => [p.id, p]));
      for (const p of valid) map.set(p.id, p);
      return Array.from(map.values());
    });
    showToast({ message: `تم استيراد ${valid.length} مشروع بنجاح.` });
  };

  const confirmHashImport = async () => {
    if (!pendingHashImport) return;
    const toImport = pendingHashImport;
    setPendingHashImport(null);
    await handleImportProjects(toImport);
  };

  if (booting) {
    return (
      <div className="login-shell" role="status" aria-live="polite">
        <div className="login-loading">
          <Loader2 size={22} className="spin" aria-hidden="true" />
          <span>جارٍ التحميل...</span>
        </div>
      </div>
    );
  }

  const isSubscribed = Boolean(user?.isSubscribed);

  const activeDetailsProject =
    view.type === 'details' ? projects.find((p) => p.id === view.projectId) ?? null : null;

  const editingProject =
    view.type === 'new' && view.editingId
      ? projects.find((p) => p.id === view.editingId) ?? null
      : null;

  return (
    <div className="app-shell">
      {/* WCAG 2.4.1 Skip Navigation Link */}
      <a href="#main-content" className="skip-link">
        تجاوز إلى المحتوى الرئيسي
      </a>

      <header className="navbar">
        <div className={`navbar-inner ${!user ? 'is-visitor' : ''}`}>
          <button
            type="button"
            className="nav-brand"
            onClick={() => {
              setMobileMenuOpen(false);
              if (!user) {
                navigateToHomeSection('top');
              } else if (isSubscribed) {
                setView({ type: 'projects' });
                window.scrollTo({ top: 0, behavior: 'smooth' });
              } else {
                setView({ type: 'plans', preferredPlan });
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }
            }}
            aria-label={
              !user
                ? 'العودة إلى الرئيسية — ميزان'
                : isSubscribed
                  ? 'العودة إلى المشاريع — ميزان'
                  : 'الباقات والدفع — ميزان'
            }
          >
            <span className="nav-logo-wrap" aria-hidden="true">
              <img src="/mizan-mark.png" alt="" className="nav-logo-img" />
            </span>
            <span className="nav-brand-name">ميزان</span>
          </button>

          {!user ? (
            <>
              {/* VISITOR CENTER NAV (desktop): الرئيسية · أمثلة · الباقات · التواصل */}
              <nav className="nav-links nav-links-center desktop-only-nav" aria-label="التنقل الرئيسي">
                <button
                  type="button"
                  className={`nav-tab ${view.type === 'home' && activeHomeSection === 'top' ? 'active' : ''}`}
                  aria-current={view.type === 'home' && activeHomeSection === 'top' ? 'page' : undefined}
                  onClick={() => navigateToHomeSection('top')}
                >
                  <span>الرئيسية</span>
                </button>

                <button
                  type="button"
                  className={`nav-tab ${view.type === 'home' && activeHomeSection === 'try-mini' ? 'active' : ''}`}
                  onClick={() => navigateToHomeSection('try-mini')}
                >
                  <span>تجربة مجانية</span>
                </button>

                <button
                  type="button"
                  className={`nav-tab ${view.type === 'home' && activeHomeSection === 'live-examples' ? 'active' : ''}`}
                  onClick={() => navigateToHomeSection('live-examples')}
                >
                  <span>أمثلة</span>
                </button>

                <button
                  type="button"
                  className={`nav-tab ${view.type === 'home' && activeHomeSection === 'pricing' ? 'active' : ''}`}
                  onClick={() => navigateToHomeSection('pricing')}
                >
                  <span>الباقات</span>
                </button>

                <button
                  type="button"
                  className={`nav-tab ${view.type === 'home' && activeHomeSection === 'faq' ? 'active' : ''}`}
                  onClick={() => navigateToHomeSection('faq')}
                >
                  <span>الأسئلة الشائعة</span>
                </button>

                <button
                  type="button"
                  className={`nav-tab ${view.type === 'home' && activeHomeSection === 'contact' ? 'active' : ''}`}
                  onClick={() => navigateToHomeSection('contact')}
                >
                  <span>التواصل</span>
                </button>
              </nav>

              {/* STANDALONE LOGIN + MOBILE MENU BUTTON */}
              <div className="nav-auth-standalone">
                <button
                  type="button"
                  className={`nav-login-standalone ${view.type === 'auth' ? 'active' : ''}`}
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setView({ type: 'auth', mode: 'login' });
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                >
                  <LogIn size={15} aria-hidden="true" />
                  <span>دخول</span>
                </button>

                <button
                  type="button"
                  className="mobile-menu-btn"
                  aria-expanded={mobileMenuOpen}
                  aria-controls="mobile-nav-drawer"
                  aria-label={mobileMenuOpen ? 'إغلاق القائمة' : 'فتح القائمة'}
                  onClick={() => setMobileMenuOpen((v) => !v)}
                >
                  {mobileMenuOpen ? (
                    <X size={20} aria-hidden="true" />
                  ) : (
                    <Menu size={20} aria-hidden="true" />
                  )}
                </button>
              </div>
            </>
          ) : (
            <>
              <nav className="nav-links desktop-only-nav" aria-label="التنقل الرئيسي">
                {/* SUBSCRIBED MEMBER NAV: Projects + New Project + Admin (owner) + Help + Logout */}
                {isSubscribed && (
                  <>
                    <button
                      type="button"
                      className={`nav-tab ${view.type === 'projects' || view.type === 'details' ? 'active' : ''}`}
                      aria-current={view.type === 'projects' || view.type === 'details' ? 'page' : undefined}
                      onClick={() => setView({ type: 'projects' })}
                    >
                      <FolderKanban size={16} aria-hidden="true" />
                      <span>المشاريع</span>
                      <span className="nav-count">{projects.length}</span>
                    </button>

                    <button
                      type="button"
                      className={`nav-tab ${view.type === 'new' ? 'active' : ''}`}
                      aria-current={view.type === 'new' ? 'page' : undefined}
                      onClick={handleOpenNewProject}
                    >
                      <PlusCircle size={16} aria-hidden="true" />
                      <span>مشروع جديد</span>
                    </button>

                    {user.isOwner && (
                      <button
                        type="button"
                        className={`nav-tab ${view.type === 'admin' ? 'active' : ''}`}
                        aria-current={view.type === 'admin' ? 'page' : undefined}
                        onClick={() => {
                          setView({ type: 'admin' });
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                      >
                        <LayoutDashboard size={16} aria-hidden="true" />
                        <span>الإدارة</span>
                      </button>
                    )}

                    {user.plan === 'monthly_trial' && (
                      <button
                        type="button"
                        className={`nav-plan-pill ${view.type === 'plans' ? 'active' : ''}`}
                        onClick={() => {
                          setPreferredPlan('annual');
                          setView({ type: 'plans', preferredPlan: 'annual' });
                        }}
                        title="الباقة الشهرية (مشروع واحد) — اضغط للترقية للباقة السنوية"
                      >
                        الباقة الشهرية · ترقية
                      </button>
                    )}

                    <button
                      type="button"
                      className={`nav-tab ${view.type === 'help' ? 'active' : ''}`}
                      aria-current={view.type === 'help' ? 'page' : undefined}
                      onClick={() => {
                        setView({ type: 'help' });
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                    >
                      <HelpCircle size={16} aria-hidden="true" />
                      <span>مركز المساعدة</span>
                    </button>

                    <button
                      type="button"
                      className="nav-tab nav-logout-tab"
                      onClick={() => void handleLogout()}
                      title={`تسجيل الخروج (${user.email})`}
                    >
                      <LogOut size={15} aria-hidden="true" />
                      <span>تسجيل الخروج</span>
                    </button>
                  </>
                )}

                {/* LOGGED IN BUT NOT PAID YET: Plans + Help Center + Logout */}
                {!isSubscribed && (
                  <>
                    <button
                      type="button"
                      className={`nav-tab ${view.type === 'plans' ? 'active' : ''}`}
                      aria-current={view.type === 'plans' ? 'page' : undefined}
                      onClick={() => setView({ type: 'plans', preferredPlan })}
                    >
                      <CreditCard size={16} aria-hidden="true" />
                      <span>الباقات والدفع</span>
                    </button>

                    <button
                      type="button"
                      className={`nav-tab ${view.type === 'help' ? 'active' : ''}`}
                      aria-current={view.type === 'help' ? 'page' : undefined}
                      onClick={() => {
                        setView({ type: 'help' });
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                    >
                      <HelpCircle size={16} aria-hidden="true" />
                      <span>مركز المساعدة</span>
                    </button>

                    <button
                      type="button"
                      className="nav-tab nav-logout-tab"
                      onClick={() => void handleLogout()}
                    >
                      <LogOut size={15} aria-hidden="true" />
                      <span>تسجيل الخروج</span>
                    </button>
                  </>
                )}
              </nav>

              <button
                type="button"
                className="mobile-menu-btn"
                aria-expanded={mobileMenuOpen}
                aria-controls="mobile-nav-drawer"
                aria-label={mobileMenuOpen ? 'إغلاق القائمة' : 'فتح القائمة'}
                onClick={() => setMobileMenuOpen((v) => !v)}
              >
                {mobileMenuOpen ? (
                  <X size={20} aria-hidden="true" />
                ) : (
                  <Menu size={20} aria-hidden="true" />
                )}
              </button>
            </>
          )}
        </div>

        {/* Mobile Dropdown Navigation Drawer (48px accessible tap targets) */}
        {mobileMenuOpen && (
          <nav
            id="mobile-nav-drawer"
            className="mobile-nav-drawer"
            aria-label="قائمة التنقل للجوال"
          >
            {!user ? (
              <>
                <button
                  type="button"
                  className={`mobile-nav-item ${view.type === 'home' && activeHomeSection === 'top' ? 'active' : ''}`}
                  onClick={() => {
                    setMobileMenuOpen(false);
                    navigateToHomeSection('top');
                  }}
                >
                  الرئيسية
                </button>
                <button
                  type="button"
                  className={`mobile-nav-item ${view.type === 'home' && activeHomeSection === 'try-mini' ? 'active' : ''}`}
                  onClick={() => {
                    setMobileMenuOpen(false);
                    navigateToHomeSection('try-mini');
                  }}
                >
                  تجربة مجانية
                </button>
                <button
                  type="button"
                  className={`mobile-nav-item ${view.type === 'home' && activeHomeSection === 'live-examples' ? 'active' : ''}`}
                  onClick={() => {
                    setMobileMenuOpen(false);
                    navigateToHomeSection('live-examples');
                  }}
                >
                  أمثلة
                </button>
                <button
                  type="button"
                  className={`mobile-nav-item ${view.type === 'home' && activeHomeSection === 'pricing' ? 'active' : ''}`}
                  onClick={() => {
                    setMobileMenuOpen(false);
                    navigateToHomeSection('pricing');
                  }}
                >
                  الباقات
                </button>
                <button
                  type="button"
                  className={`mobile-nav-item ${view.type === 'home' && activeHomeSection === 'faq' ? 'active' : ''}`}
                  onClick={() => {
                    setMobileMenuOpen(false);
                    navigateToHomeSection('faq');
                  }}
                >
                  الأسئلة الشائعة
                </button>
                <button
                  type="button"
                  className={`mobile-nav-item ${view.type === 'home' && activeHomeSection === 'contact' ? 'active' : ''}`}
                  onClick={() => {
                    setMobileMenuOpen(false);
                    navigateToHomeSection('contact');
                  }}
                >
                  التواصل
                </button>
              </>
            ) : (
              <>
                {isSubscribed ? (
                  <>
                    <button
                      type="button"
                      className={`mobile-nav-item ${view.type === 'projects' || view.type === 'details' ? 'active' : ''}`}
                      onClick={() => {
                        setMobileMenuOpen(false);
                        setView({ type: 'projects' });
                      }}
                    >
                      <FolderKanban size={16} aria-hidden="true" />
                      <span>المشاريع ({projects.length})</span>
                    </button>
                    <button
                      type="button"
                      className={`mobile-nav-item ${view.type === 'new' ? 'active' : ''}`}
                      onClick={() => {
                        setMobileMenuOpen(false);
                        handleOpenNewProject();
                      }}
                    >
                      <PlusCircle size={16} aria-hidden="true" />
                      <span>مشروع جديد</span>
                    </button>
                    {user.isOwner && (
                      <button
                        type="button"
                        className={`mobile-nav-item ${view.type === 'admin' ? 'active' : ''}`}
                        onClick={() => {
                          setMobileMenuOpen(false);
                          setView({ type: 'admin' });
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                      >
                        <LayoutDashboard size={16} aria-hidden="true" />
                        <span>لوحة الإدارة</span>
                      </button>
                    )}
                    {user.plan === 'monthly_trial' && (
                      <button
                        type="button"
                        className="mobile-nav-item"
                        onClick={() => {
                          setMobileMenuOpen(false);
                          setPreferredPlan('annual');
                          setView({ type: 'plans', preferredPlan: 'annual' });
                        }}
                      >
                        <CreditCard size={16} aria-hidden="true" />
                        <span>ترقية للباقة السنوية</span>
                      </button>
                    )}
                    <button
                      type="button"
                      className={`mobile-nav-item ${view.type === 'help' ? 'active' : ''}`}
                      onClick={() => {
                        setMobileMenuOpen(false);
                        setView({ type: 'help' });
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                    >
                      <HelpCircle size={16} aria-hidden="true" />
                      <span>مركز المساعدة</span>
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      className={`mobile-nav-item ${view.type === 'plans' ? 'active' : ''}`}
                      onClick={() => {
                        setMobileMenuOpen(false);
                        setView({ type: 'plans', preferredPlan });
                      }}
                    >
                      <CreditCard size={16} aria-hidden="true" />
                      <span>الباقات والدفع</span>
                    </button>
                    <button
                      type="button"
                      className={`mobile-nav-item ${view.type === 'help' ? 'active' : ''}`}
                      onClick={() => {
                        setMobileMenuOpen(false);
                        setView({ type: 'help' });
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                    >
                      <HelpCircle size={16} aria-hidden="true" />
                      <span>مركز المساعدة</span>
                    </button>
                  </>
                )}
                <button
                  type="button"
                  className="mobile-nav-item danger"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    void handleLogout();
                  }}
                >
                  <LogOut size={16} aria-hidden="true" />
                  <span>تسجيل الخروج</span>
                </button>
              </>
            )}
          </nav>
        )}
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="page-container"
        data-clarity-mask={user ? 'true' : undefined}
      >
        {view.type === 'home' && !user && (
          <HomeLandingView
            user={user}
            onJoinClick={handleJoinClick}
            onGoToProjects={() => {
              setView({ type: 'projects' });
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {view.type === 'auth' && (!user || view.mode === 'reset') && (
          <LoginScreen
            googleClientId={googleClientId}
            initialMode={view.mode}
            initialResetToken={view.resetToken}
            onSuccess={(u, isNew) => void handleAuthSuccess(u, isNew)}
            onBackHome={() => setView({ type: 'home' })}
          />
        )}

        {view.type === 'plans' && user && (
          <PlansCheckoutView
            user={user}
            initialPlan={view.preferredPlan ?? preferredPlan}
            moyasarPublishableKey={moyasarPublishableKey}
            moyasarTestMode={moyasarTestMode}
            moyasarServerVerifyReady={moyasarServerVerifyReady}
            initialError={checkoutError}
            onActivated={(u) => void handlePlanActivated(u)}
            onOpenLegal={(tab) => setLegalTab(tab)}
          />
        )}

        {view.type === 'projects' && isSubscribed && (
          <ProjectsListView
            projects={projects}
            showTransferToCloud={isLocalhost && Boolean(user?.isOwner)}
            onTransferToCloud={handleTransferToCloud}
            onOpenDetails={(projectId) => {
              setAiError(null);
              setView({ type: 'details', projectId });
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onToggleQuickStep={(projectId, itemId) =>
              handleToggleItemOnProject(projectId, itemId, true)
            }
            onRequestDeleteProject={(proj) => setProjectToDelete(proj)}
            onCreateNew={handleOpenNewProject}
            onImportProjects={(list) => void handleImportProjects(list)}
            onImportError={(msg) => showToast({ message: msg, tone: 'error' })}
          />
        )}

        {view.type === 'new' && isSubscribed && (
          <NewProjectWizard
            key={editingProject?.id ?? 'brand_new'}
            editingProject={editingProject}
            aiReady={aiReady}
            onComplete={(proj, runAi) => void handleSaveProject(proj, runAi)}
            onCancel={() =>
              editingProject
                ? setView({ type: 'details', projectId: editingProject.id })
                : setView({ type: 'projects' })
            }
          />
        )}

        {view.type === 'details' && isSubscribed && activeDetailsProject && (
          <ProjectDetailsView
            project={activeDetailsProject}
            aiReady={aiReady}
            aiLoading={aiLoadingId === activeDetailsProject.id}
            aiError={aiError}
            aiQuota={aiQuota}
            onBackToProjects={() => setView({ type: 'projects' })}
            onEditChecklist={() => {
              setView({ type: 'new', editingId: activeDetailsProject.id });
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onToggleItem={(itemId) =>
              handleToggleItemOnProject(activeDetailsProject.id, itemId, true)
            }
            onRunAiReview={() => void triggerAiReviewForProject(activeDetailsProject)}
            onSubmitToolFeedback={(fb) =>
              handleSubmitToolFeedback(activeDetailsProject, fb)
            }
          />
        )}
        {view.type === 'help' && user && (
          <HelpCenterView user={user} onAccountDeleted={handleAccountDeleted} />
        )}

        {view.type === 'admin' && user?.isOwner && <AdminDashboardView />}
      </main>

      <footer className="site-footer" aria-label="تذييل الموقع">
        <div className="site-footer-inner">
          <div className="footer-brand-block">
            <div className="footer-brand-row">
              <span className="nav-logo-wrap footer-logo-wrap" aria-hidden="true">
                <img src="/mizan-mark.png" alt="" className="nav-logo-img" />
              </span>
              <span className="nav-brand-name footer-brand-name">ميزان</span>
            </div>
            <p className="footer-tagline">
              أداة تشخيص وتوازن المشاريع التجارية
            </p>
            <p className="footer-privacy-note">
              <Lock size={13} aria-hidden="true" />
              <span>جميع المشاريع محمية بخصوصية تامة وعدم اطلاع من قبل الموقع.</span>
            </p>
          </div>

          <div className="footer-trust-col">
            <div className="footer-badges" aria-label="الشعارات الوطنية والمبادرات">
              <img
                src="/saudi-made.png"
                alt="شعار صنع في السعودية"
                className="footer-badge-saudi"
              />
              <span className="footer-badges-divider" aria-hidden="true" />
              <img
                src="/ai-year-2026.svg"
                alt="شعار عام الذكاء الاصطناعي 2026"
                className="footer-badge-ai"
              />
            </div>

            <PaymentBadges />
          </div>
        </div>

        <div className="site-footer-bottom">
          <div className="site-footer-bottom-inner">
            <div className="footer-founder-group">
              <span className="footer-founder-credit">
                تطوير{' '}
                <a
                  href="https://madaratalqimah.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="footer-founder-link"
                >
                  مؤسسة مدارات القيمة
                </a>
              </span>
              <span className="footer-legal-dot" aria-hidden="true">·</span>
              <span className="footer-cr-number">
                سجل تجاري : <span dir="ltr">7053980277</span>
              </span>
            </div>

            <div className="footer-legal-links">
              <button
                type="button"
                className="footer-legal-link"
                onClick={() => setLegalTab('privacy')}
              >
                سياسة الخصوصية
              </button>
              <span className="footer-legal-dot" aria-hidden="true">·</span>
              <button
                type="button"
                className="footer-legal-link"
                onClick={() => setLegalTab('terms')}
              >
                الشروط والأحكام
              </button>
              <span className="footer-legal-dot" aria-hidden="true">·</span>
              <button
                type="button"
                className="footer-legal-link"
                onClick={() => setLegalTab('refund')}
              >
                سياسة الاسترجاع والإلغاء
              </button>
            </div>
          </div>
        </div>
      </footer>

      {pendingHashImport && pendingHashImport.length > 0 && isSubscribed && (
        <ConfirmDialog
          title={`تأكيد استيراد ${pendingHashImport.length} مشروع من الرابط؟`}
          message="تضمّن الرابط الذي فتحته بيانات مشاريع للاستيراد. وافق فقط إذا كنتِ أنتِ من أنشأ هذا الرابط من جهازك."
          confirmLabel="نعم، استورد المشاريع"
          onConfirm={() => void confirmHashImport()}
          onCancel={() => setPendingHashImport(null)}
        />
      )}

      {projectToDelete && (
        <ConfirmDialog
          title={`حذف مشروع «${projectToDelete.name}»؟`}
          message="سيتم إزالة هذا المشروع من قائمتك (ويمكنك التراجع مباشرةً من شريط الإشعار بعد الحذف)."
          confirmLabel="نعم، احذف المشروع"
          onConfirm={confirmDeleteProject}
          onCancel={() => setProjectToDelete(null)}
        />
      )}

      {legalTab && (
        <LegalDialog
          initialTab={legalTab}
          onChangeTab={setLegalTab}
          onClose={() => setLegalTab(null)}
        />
      )}

      {/* Accessible Live Status Region + Undo (Jakob's Heuristic #1 & #3 + WCAG 4.1.3) */}
      <div
        className="toast-region"
        role={toast?.tone === 'error' ? 'alert' : 'status'}
        aria-live={toast?.tone === 'error' ? 'assertive' : 'polite'}
        aria-atomic="true"
      >
        {toast && (
          <div className={`toast-bar ${toast.tone === 'error' ? 'error' : ''}`}>
            <span>{toast.message}</span>
            {toast.undoAction && (
              <button
                type="button"
                className="toast-undo-btn"
                onClick={toast.undoAction}
              >
                <Undo2 size={14} aria-hidden="true" />
                تراجع
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default App;
