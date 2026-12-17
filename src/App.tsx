import React, { useCallback, useEffect, useState } from 'react';
import {
  FolderKanban,
  Grid3X3,
  HelpCircle,
  Loader2,
  LogOut,
  MessageSquare,
  PlusCircle,
  ShoppingBag,
  Undo2,
} from 'lucide-react';
import { ConfirmDialog } from './components/ConfirmDialog';
import { GeminiChatView } from './components/GeminiChatView';
import { HelpDialog } from './components/HelpDialog';
import { LoginScreen } from './components/LoginScreen';
import { NewProjectWizard } from './components/NewProjectWizard';
import { ProductsView } from './components/ProductsView';
import { ProjectDetailsView } from './components/ProjectDetailsView';
import { ProjectsListView } from './components/ProjectsListView';
import { GRID_ITEMS, INITIAL_SAMPLE_PROJECTS, PILATES_STUDIO_PROJECT } from './data/grid27';
import {
  deleteCloudProject,
  fetchCloudProjects,
  fetchSessionStatus,
  importCloudProjects,
  logoutSession,
  saveCloudProject,
  type AuthUser,
} from './services/cloudApi';
import { runGeminiReview } from './services/geminiReview';
import type { GridItemId, Project } from './types/project';

const STORAGE_KEY = 'the_grid_projects_v4';
const PILATES_SEED_FLAG = 'the_grid_seeded_pilates_v1';
const CLOUD_URL = 'https://grid-production-8bce75cc.up.railway.app';

type ViewMode =
  | { type: 'projects' }
  | { type: 'new'; editingId?: string }
  | { type: 'details'; projectId: string }
  | { type: 'chat'; projectId?: string }
  | { type: 'products' };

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
    const raw = hash.slice('#import='.length).replace(/-/g, '+').replace(/_/g, '/');
    const pad = raw.length % 4 === 0 ? '' : '='.repeat(4 - (raw.length % 4));
    const binary = atob(raw + pad);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json) as Project[];
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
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

  const tryPush = (name: unknown, checkedItems: unknown, stageRaw: unknown, id: string, createdAt?: string) => {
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
    // v3 current & scenarios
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
          tryPush(sc?.name || sc?.state?.projectName, sc?.state?.checkedItems, sc?.state?.situation?.stage, `recovered_${sc?.id || Date.now()}`, sc?.updatedAt);
        }
      }
    }
    // v2 & v1 saved names
    for (const key of ['strategy_sim_current_v2', 'strategy_balance_current_v1']) {
      const raw = localStorage.getItem(key);
      if (raw) {
        const p = JSON.parse(raw);
        if (typeof p?.projectName === 'string' && p.projectName.trim() && !p.projectName.includes('حالة:') && !p.projectName.includes('نموذج')) {
          tryPush(p.projectName, [], p?.breakEven, `recovered_${key}`);
        }
      }
    }
  } catch {
    // ignore malformed legacy data
  }

  return recovered;
}

function loadLocalProjects(): Project[] {
  let current: Project[] = [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Project[];
      if (Array.isArray(parsed)) current = parsed;
    }
  } catch {
    // ignore storage errors
  }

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
    return merged;
  }

  return current;
}

export const App: React.FC = () => {
  const [projects, setProjects] = useState<Project[]>(() => {
    const local = loadLocalProjects();
    let list = local.length > 0 ? local : [...INITIAL_SAMPLE_PROJECTS];
    try {
      if (!localStorage.getItem(PILATES_SEED_FLAG)) {
        const hasPilates = list.some(
          (p) => p.id === PILATES_STUDIO_PROJECT.id || p.name.includes('بيلاتس')
        );
        if (!hasPilates) {
          list = [PILATES_STUDIO_PROJECT, ...list];
        }
        localStorage.setItem(PILATES_SEED_FLAG, '1');
      }
    } catch {
      // ignore storage errors
    }
    return list;
  });
  const [view, setView] = useState<ViewMode>({ type: 'projects' });

  const [booting, setBooting] = useState(true);
  const [authEnabled, setAuthEnabled] = useState(false);
  const [googleClientId, setGoogleClientId] = useState('');
  const [user, setUser] = useState<AuthUser | null>(null);
  const [cloudEnabled, setCloudEnabled] = useState(false);
  const [aiReady, setAiReady] = useState(false);

  const [aiLoadingId, setAiLoadingId] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [pendingHashImport, setPendingHashImport] = useState<Project[] | null>(() =>
    decodeProjectsFromHash()
  );

  // Jakob Usability safeguards: confirmation dialog, help dialog, live status toast with Undo
  const [projectToDelete, setProjectToDelete] = useState<Project | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = useCallback((next: ToastState) => {
    setToast(next);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), toast.undoAction ? 5500 : 3200);
    return () => window.clearTimeout(t);
  }, [toast]);

  const isLocalhost =
    typeof window !== 'undefined' &&
    (window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost');

  const syncFromCloud = useCallback(
    async (extraToImport?: Project[] | null) => {
      try {
        const toPush = extraToImport && extraToImport.length > 0 ? extraToImport : null;
        if (toPush) {
          await importCloudProjects(toPush);
          window.history.replaceState(null, '', window.location.pathname + window.location.search);
          setPendingHashImport(null);
          showToast({ message: `تم نقل ${toPush.length} مشروع إلى حسابكِ السحابي بنجاح.` });
        }

        const data = await fetchCloudProjects();
        if (!data.cloudEnabled) return;
        if (data.projects.length > 0) {
          setProjects(data.projects);
        } else {
          const local = loadLocalProjects().filter((p) => !p.id.startsWith('sample_'));
          if (local.length > 0) {
            await importCloudProjects(local);
            setProjects(local);
          } else {
            setProjects([]);
          }
        }
      } catch {
        // keep local state if fetch fails
      }
    },
    [showToast]
  );

  useEffect(() => {
    document.documentElement.lang = 'ar';
    document.documentElement.dir = 'rtl';

    let active = true;
    fetchSessionStatus().then(async (status) => {
      if (!active) return;
      setAuthEnabled(status.authEnabled);
      setGoogleClientId(status.googleClientId);
      setUser(status.user);
      setCloudEnabled(status.cloudEnabled);
      setAiReady(status.aiReady);

      if (status.cloudEnabled && (!status.authEnabled || status.user)) {
        await syncFromCloud(pendingHashImport);
      }
      if (active) setBooting(false);
    });

    return () => {
      active = false;
    };
  }, [syncFromCloud, pendingHashImport]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(projects));
    } catch {
      // ignore
    }
  }, [projects]);

  const handleLoginSuccess = async (loggedInUser: AuthUser) => {
    setUser(loggedInUser);
    if (cloudEnabled) {
      await syncFromCloud(pendingHashImport);
    }
  };

  const handleTransferToCloud = () => {
    const realProjects = projects.filter((p) => !p.id.startsWith('sample_'));
    const toSend = realProjects.length > 0 ? realProjects : projects;
    const encoded = encodeProjectsForHash(toSend);
    window.open(`${CLOUD_URL}/#import=${encoded}`, '_blank', 'noopener,noreferrer');
  };

  const handleLogout = async () => {
    await logoutSession();
    setUser(null);
    setView({ type: 'projects' });
  };

  const triggerAiReviewForProject = async (targetProject: Project) => {
    setAiLoadingId(targetProject.id);
    setAiError(null);
    try {
      const review = await runGeminiReview(targetProject);
      const updatedProject: Project = { ...targetProject, aiReview: review };
      setProjects((prev) =>
        prev.map((p) => (p.id === targetProject.id ? updatedProject : p))
      );
      if (cloudEnabled) {
        void saveCloudProject(updatedProject);
      }
      showToast({ message: 'اكتملت مراجعة الذكاء الاصطناعي وتم تحديث القصة والميزان.' });
    } catch (err: unknown) {
      setAiError(err instanceof Error ? err.message : 'تعذر الاتصال بـ Gemini AI');
    } finally {
      setAiLoadingId((cur) => (cur === targetProject.id ? null : cur));
    }
  };

  const handleSaveProject = (project: Project, shouldTriggerAi: boolean) => {
    setProjects((prev) => {
      const exists = prev.some((p) => p.id === project.id);
      return exists
        ? prev.map((p) => (p.id === project.id ? project : p))
        : [project, ...prev];
    });
    if (cloudEnabled) {
      void saveCloudProject(project);
    }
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
      void saveCloudProject(updatedProject);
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
            void saveCloudProject(previousProject);
          }
          setToast(null);
        },
      });
    }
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
          void saveCloudProject(deleted);
        }
        setToast(null);
      },
    });
  };

  const handleImportProjects = async (incoming: Project[]) => {
    const valid = incoming.filter((p) => p && typeof p.id === 'string' && typeof p.name === 'string');
    if (valid.length === 0) {
      showToast({ message: 'لم يتم العثور على مشاريع صالحة داخل الملف.', tone: 'error' });
      return;
    }

    setProjects((prev) => {
      const map = new Map(prev.map((p) => [p.id, p]));
      for (const p of valid) map.set(p.id, p);
      return Array.from(map.values());
    });

    if (cloudEnabled) {
      await importCloudProjects(valid);
    }
    showToast({ message: `تم استيراد ${valid.length} مشروع بنجاح.` });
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

  if (authEnabled && !user) {
    return <LoginScreen googleClientId={googleClientId} onSuccess={handleLoginSuccess} />;
  }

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
        <div className="navbar-inner">
          <button
            type="button"
            className="nav-brand"
            onClick={() => setView({ type: 'projects' })}
            aria-label="العودة إلى الرئيسية — ميزان The Grid"
          >
            <span className="nav-logo" aria-hidden="true">
              <Grid3X3 size={18} />
            </span>
            <span className="nav-brand-name">ميزان The Grid</span>
          </button>

          <nav className="nav-links" aria-label="التنقل الرئيسي">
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
              onClick={() => {
                setView({ type: 'new' });
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            >
              <PlusCircle size={16} aria-hidden="true" />
              <span>مشروع جديد</span>
            </button>

            <button
              type="button"
              className={`nav-tab ${view.type === 'chat' ? 'active' : ''}`}
              aria-current={view.type === 'chat' ? 'page' : undefined}
              onClick={() => {
                setView({ type: 'chat' });
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            >
              <MessageSquare size={16} aria-hidden="true" />
              <span>محادثة Gemini</span>
            </button>

            <button
              type="button"
              className={`nav-tab ${view.type === 'products' ? 'active' : ''}`}
              aria-current={view.type === 'products' ? 'page' : undefined}
              onClick={() => {
                setView({ type: 'products' });
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            >
              <ShoppingBag size={16} aria-hidden="true" />
              <span>المنتجات</span>
            </button>

            <button
              type="button"
              className="btn-icon-subtle nav-help-btn"
              onClick={() => setHelpOpen(true)}
              title="كيف تستخدمين التطبيق؟"
              aria-label="مساعدة — كيف تستخدمين ميزان The Grid"
            >
              <HelpCircle size={17} aria-hidden="true" />
            </button>

            {user && (
              <div className="nav-user-pill" title={user.email}>
                {user.picture && (
                  <img
                    src={user.picture}
                    alt={`صورة ${user.name}`}
                    className="nav-avatar"
                    referrerPolicy="no-referrer"
                  />
                )}
                <button
                  type="button"
                  className="nav-logout-btn"
                  onClick={handleLogout}
                  title="تسجيل الخروج"
                  aria-label="تسجيل الخروج"
                >
                  <LogOut size={15} aria-hidden="true" />
                </button>
              </div>
            )}
          </nav>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="page-container">
        {view.type === 'projects' && (
          <ProjectsListView
            projects={projects}
            showTransferToCloud={isLocalhost}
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
            onCreateNew={() => {
              setView({ type: 'new' });
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onImportProjects={(list) => void handleImportProjects(list)}
            onImportError={(msg) => showToast({ message: msg, tone: 'error' })}
          />
        )}

        {view.type === 'new' && (
          <NewProjectWizard
            key={editingProject?.id ?? 'brand_new'}
            editingProject={editingProject}
            aiReady={aiReady}
            onComplete={handleSaveProject}
            onCancel={() =>
              editingProject
                ? setView({ type: 'details', projectId: editingProject.id })
                : setView({ type: 'projects' })
            }
          />
        )}

        {view.type === 'details' && activeDetailsProject && (
          <ProjectDetailsView
            project={activeDetailsProject}
            aiReady={aiReady}
            aiLoading={aiLoadingId === activeDetailsProject.id}
            aiError={aiError}
            onBackToProjects={() => setView({ type: 'projects' })}
            onEditChecklist={() => {
              setView({ type: 'new', editingId: activeDetailsProject.id });
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onToggleItem={(itemId) =>
              handleToggleItemOnProject(activeDetailsProject.id, itemId, true)
            }
            onRunAiReview={() => void triggerAiReviewForProject(activeDetailsProject)}
            onOpenChat={() => {
              setView({ type: 'chat', projectId: activeDetailsProject.id });
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {view.type === 'chat' && (
          <GeminiChatView projects={projects} initialProjectId={view.projectId} />
        )}

        {view.type === 'products' && <ProductsView />}
      </main>

      {projectToDelete && (
        <ConfirmDialog
          title={`حذف مشروع «${projectToDelete.name}»؟`}
          message="سيتم إزالة هذا المشروع من قائمتكِ (ويمكنكِ التراجع مباشرةً من شريط الإشعار بعد الحذف)."
          confirmLabel="نعم، احذف المشروع"
          onConfirm={confirmDeleteProject}
          onCancel={() => setProjectToDelete(null)}
        />
      )}

      {helpOpen && <HelpDialog onClose={() => setHelpOpen(false)} />}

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
              <button type="button" className="toast-undo-btn" onClick={toast.undoAction}>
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
