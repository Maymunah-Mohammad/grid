import React, { useEffect, useState } from 'react';
import { FolderKanban, Grid3X3, PlusCircle } from 'lucide-react';
import { NewProjectWizard } from './components/NewProjectWizard';
import { ProjectDetailsView } from './components/ProjectDetailsView';
import { ProjectsListView } from './components/ProjectsListView';
import { INITIAL_SAMPLE_PROJECTS } from './data/grid27';
import { checkServerAiStatus, runGeminiReview } from './services/geminiReview';
import type { GridItemId, Project } from './types/project';

const STORAGE_KEY = 'the_grid_projects_v4';

type ViewMode =
  | { type: 'projects' }
  | { type: 'new'; editingId?: string }
  | { type: 'details'; projectId: string };

function loadProjects(): Project[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Project[];
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return INITIAL_SAMPLE_PROJECTS;
}

export const App: React.FC = () => {
  const [projects, setProjects] = useState<Project[]>(loadProjects);
  const [view, setView] = useState<ViewMode>({ type: 'projects' });

  const [aiReady, setAiReady] = useState(false);
  const [aiLoadingId, setAiLoadingId] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  useEffect(() => {
    document.documentElement.lang = 'ar';
    document.documentElement.dir = 'rtl';
    checkServerAiStatus().then(setAiReady);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(projects));
    } catch {
      // ignore
    }
  }, [projects]);

  const triggerAiReviewForProject = async (targetProject: Project) => {
    setAiLoadingId(targetProject.id);
    setAiError(null);
    try {
      const review = await runGeminiReview(targetProject);
      setProjects((prev) =>
        prev.map((p) => (p.id === targetProject.id ? { ...p, aiReview: review } : p))
      );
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
    setAiError(null);
    setView({ type: 'details', projectId: project.id });
    window.scrollTo({ top: 0, behavior: 'smooth' });

    if (shouldTriggerAi) {
      void triggerAiReviewForProject(project);
    }
  };

  const handleToggleItemOnProject = (projectId: string, itemId: GridItemId) => {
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
        return {
          ...p,
          checkedItems: nextChecked,
          aiReview: nextAiReview,
        };
      })
    );
  };

  const handleDeleteProject = (projectId: string) => {
    setProjects((prev) => prev.filter((p) => p.id !== projectId));
    if (view.type === 'details' && view.projectId === projectId) {
      setView({ type: 'projects' });
    }
  };

  const activeDetailsProject =
    view.type === 'details' ? projects.find((p) => p.id === view.projectId) ?? null : null;

  const editingProject =
    view.type === 'new' && view.editingId
      ? projects.find((p) => p.id === view.editingId) ?? null
      : null;

  return (
    <div className="app-shell">
      {/* Minimal 2-Item Top Navigation Bar */}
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
          </nav>
        </div>
      </header>

      <main className="page-container">
        {view.type === 'projects' && (
          <ProjectsListView
            projects={projects}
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
      </main>
    </div>
  );
};

export default App;
