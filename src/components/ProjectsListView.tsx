import React, { useRef } from 'react';
import { ArrowLeft, Check, CloudUpload, Download, Plus, Trash2, Upload } from 'lucide-react';
import { STAGE_LABELS } from '../data/grid27';
import { analyzeProject } from '../engine/storyEngine';
import type { GridItemId, Project } from '../types/project';
import { BalanceGauge } from './BalanceGauge';
import { StarPlot } from './StarPlot';

interface ProjectsListViewProps {
  projects: Project[];
  showTransferToCloud?: boolean;
  onTransferToCloud?: () => void;
  onOpenDetails: (projectId: string) => void;
  onToggleQuickStep: (projectId: string, itemId: GridItemId) => void;
  onDeleteProject: (projectId: string) => void;
  onCreateNew: () => void;
  onImportProjects: (imported: Project[]) => void;
}

export const ProjectsListView: React.FC<ProjectsListViewProps> = ({
  projects,
  showTransferToCloud,
  onTransferToCloud,
  onOpenDetails,
  onToggleQuickStep,
  onDeleteProject,
  onCreateNew,
  onImportProjects,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handleExportBackup = () => {
    const blob = new Blob([JSON.stringify(projects, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'my-grid-projects.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Project[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        onImportProjects(parsed);
      }
    } catch {
      // ignore invalid file
    } finally {
      e.target.value = '';
    }
  };

  if (projects.length === 0) {
    return (
      <div className="empty-state-card">
        <h2>لا توجد مشاريع بعد</h2>
        <p>ابدئي بإنشاء أول مشروع وحدّدي نقاط The Grid الـ 27 لترَي المخطط النجمي والميزان والقصة المتوقعة.</p>
        <div className="empty-actions">
          <button type="button" className="btn-primary" onClick={onCreateNew}>
            <Plus size={16} />
            إنشاء مشروع جديد
          </button>
          <button type="button" className="btn-outline" onClick={() => fileRef.current?.click()}>
            <Upload size={15} />
            استيراد مشاريع سابقة
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            style={{ display: 'none' }}
            onChange={handleFileChange}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="projects-page">
      <div className="page-intro">
        <div>
          <h2 className="page-title">مشاريعي</h2>
          <p className="page-sub">نظرة سريعة على توازن كل مشروع وخطواته التالية الصح.</p>
        </div>
        <div className="page-intro-actions">
          {showTransferToCloud && onTransferToCloud && (
            <button
              type="button"
              className="btn-outline"
              onClick={onTransferToCloud}
            >
              <CloudUpload size={15} />
              نقل مشاريعي للموقع الأونلاين
            </button>
          )}
          <button
            type="button"
            className="btn-icon-subtle"
            onClick={handleExportBackup}
            title="تصدير نسخة احتياطية لمشاريعي"
            aria-label="تصدير نسخة احتياطية"
          >
            <Download size={15} />
          </button>
          <button
            type="button"
            className="btn-icon-subtle"
            onClick={() => fileRef.current?.click()}
            title="استيراد مشاريع من نسخة احتياطية"
            aria-label="استيراد مشاريع"
          >
            <Upload size={15} />
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            style={{ display: 'none' }}
            onChange={handleFileChange}
          />
          <button type="button" className="btn-primary" onClick={onCreateNew}>
            <Plus size={16} />
            مشروع جديد
          </button>
        </div>
      </div>

      <div className="projects-stack">
        {projects.map((project) => {
          const analysis = analyzeProject(project);
          return (
            <article key={project.id} className="project-row-card">
              {/* Zone 1: Name, Idea & Stage */}
              <div className="proj-zone-info">
                <div className="proj-meta-top">
                  <span className="stage-pill">{STAGE_LABELS[project.stage].title}</span>
                  <span className="checked-count-tag" dir="ltr">
                    {project.checkedItems.length}/27
                  </span>
                </div>
                <h3 className="proj-name">{project.name}</h3>
                {project.idea && <p className="proj-idea">{project.idea}</p>}
              </div>

              {/* Zone 2: Mini Star Plot */}
              <div className="proj-zone-star">
                <StarPlot analysis={analysis} size="compact" />
              </div>

              {/* Zone 3: Mini Balance Gauge */}
              <div className="proj-zone-gauge">
                <BalanceGauge analysis={analysis} size="compact" />
              </div>

              {/* Zone 4: Quick Checks for Right Next Steps */}
              <div className="proj-zone-steps">
                <div className="quick-steps-title">الخطوات التالية الصح</div>
                {analysis.nextSteps.length === 0 ? (
                  <p className="all-done-note">كل النقاط الأساسية لمرحلتكِ مكتملة!</p>
                ) : (
                  <div className="quick-steps-list">
                    {analysis.nextSteps.slice(0, 3).map((step) => (
                      <label key={step.itemId} className="quick-step-check">
                        <input
                          type="checkbox"
                          checked={false}
                          onChange={() => onToggleQuickStep(project.id, step.itemId)}
                        />
                        <span className="mini-box">
                          <Check size={11} strokeWidth={3} />
                        </span>
                        <span className="quick-step-text">{step.label}</span>
                      </label>
                    ))}
                  </div>
                )}

                <div className="proj-actions-row">
                  <button
                    type="button"
                    className="btn-details"
                    onClick={() => onOpenDetails(project.id)}
                  >
                    عرض التفاصيل
                    <ArrowLeft size={15} />
                  </button>
                  <button
                    type="button"
                    className="btn-icon-subtle"
                    onClick={() => onDeleteProject(project.id)}
                    title="حذف المشروع"
                    aria-label="حذف المشروع"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
