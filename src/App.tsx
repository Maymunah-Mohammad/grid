import React, { useCallback, useEffect, useState } from 'react';
import { FolderKanban, Grid3X3, Loader2, LogOut, PlusCircle, ShoppingBag } from 'lucide-react';
import { LoginScreen } from './components/LoginScreen';
import { NewProjectWizard } from './components/NewProjectWizard';
import { ProductsView } from './components/ProductsView';
import { ProjectDetailsView } from './components/ProjectDetailsView';
import { ProjectsListView } from './components/ProjectsListView';
import { INITIAL_SAMPLE_PROJECTS } from './data/grid27';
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
const CLOUD_URL = 'https://grid-production-8bce75cc.up.railway.app';

type ViewMode =
  | { type: 'projects' }
  | { type: 'new'; editingId?: string }
  | { type: 'details'; projectId: string }
  | { type: 'products' };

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

function loadLocalProjects(): Project[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Project[];
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return [];
}

export const App: React.FC = () => {
  const [projects, setProjects] = useState<Project[]>(() => {
    const local = loadLocalProjects();
    return local.length > 0 ? local : INITIAL_SAMPLE_PROJECTS;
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
    []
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

  // Keep localStorage cache updated as well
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

    if (shouldTriggerAi) {
      void triggerAiReviewForProject(project);
    }
  };

  const handleToggleItemOnProject = (projectId: string, itemId: GridItemId) => {
    let updatedToSync: Project | null = null;
    setProjects((prev) =>
      prev.map((p) => {
        if (p.id !== projectId) return p;
        const exists = p.checkedItems.includes(itemId);
        const nextChecked = exists
          ? p.checkedItems.filter((x) => x !== itemId)
          : [...p.checkedItems, itemId];
        const nextAiReview = p.aiReview
          ? {
              ...p.aiReview,
              itemReviews: Object.fromEntries(
                Object.entries(p.aiReview.itemReviews).filter(([k]) => k !== itemId)
              ),
            }
          : null;
        updatedToSync = {
          ...p,
          checkedItems: nextChecked,
          aiReview: nextAiReview,
        };
        return updatedToSync;
      })
    );
    if (cloudEnabled && updatedToSync) {
      void saveCloudProject(updatedToSync);
    }
  };

  const handleDeleteProject = (projectId: string) => {
    setProjects((prev) => prev.filter((p) => p.id !== projectId));
    if (cloudEnabled) {
      void deleteCloudProject(projectId);
    }
    if (view.type === 'details' && view.projectId === projectId) {
      setView({ type: 'projects' });
    }
  };

  const handleImportProjects = async (incoming: Project[]) => {
    const valid = incoming.filter((p) => p && typeof p.id === 'string' && typeof p.name === 'string');
    if (valid.length === 0) return;

    setProjects((prev) => {
      const map = new Map(prev.map((p) => [p.id, p]));
      for (const p of valid) map.set(p.id, p);
      return Array.from(map.values());
    });

    if (cloudEnabled) {
      await importCloudProjects(valid);
    }
  };

  if (booting) {
    return (
      <div className="login-shell">
        <div className="login-loading">
          <Loader2 size={22} className="spin" />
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
      <header className="navbar">
        <div className="navbar-inner">
          <button
            type="button"
            className="nav-brand"
            onClick={() => setView({ type: 'projects' })}
          >
            <span className="nav-logo">
              <Grid3X3 size={18} />
            </span>
            <span className="nav-brand-name">ميزان The Grid</span>
          </button>

          <nav className="nav-links" aria-label="التنقل الرئيسي">
            <button
              type="button"
              className={`nav-tab ${view.type === 'projects' || view.type === 'details' ? 'active' : ''}`}
              onClick={() => setView({ type: 'projects' })}
            >
              <FolderKanban size={16} />
              <span>المشاريع</span>
              <span className="nav-count">{projects.length}</span>
            </button>

            <button
              type="button"
              className={`nav-tab ${view.type === 'new' ? 'active' : ''}`}
              onClick={() => {
                setView({ type: 'new' });
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            >
              <PlusCircle size={16} />
              <span>مشروع جديد</span>
            </button>

            <button
              type="button"
              className={`nav-tab ${view.type === 'products' ? 'active' : ''}`}
              onClick={() => {
                setView({ type: 'products' });
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            >
              <ShoppingBag size={16} />
              <span>المنتجات</span>
            </button>

            {user && (
              <div className="nav-user-pill" title={user.email}>
                {user.picture && (
                  <img src={user.picture} alt={user.name} className="nav-avatar" referrerPolicy="no-referrer" />
                )}
                <button
                  type="button"
                  className="nav-logout-btn"
                  onClick={handleLogout}
                  title="تسجيل الخروج"
                  aria-label="تسجيل الخروج"
                >
                  <LogOut size={15} />
                </button>
              </div>
            )}
          </nav>
        </div>
      </header>

      <main className="page-container">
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
            onToggleQuickStep={handleToggleItemOnProject}
            onDeleteProject={handleDeleteProject}
            onCreateNew={() => {
              setView({ type: 'new' });
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onImportProjects={(list) => void handleImportProjects(list)}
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
              handleToggleItemOnProject(activeDetailsProject.id, itemId)
            }
            onRunAiReview={() => void triggerAiReviewForProject(activeDetailsProject)}
          />
        )}

        {view.type === 'products' && <ProductsView />}
      </main>
    </div>
  );
};

export default App;
