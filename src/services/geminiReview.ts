import { ALL_GRID_ITEMS, GRID_BOXES, GRID_ITEMS, STAGE_LABELS } from '../data/grid27';
import type { AiItemReview, AiProjectReview, GridItemId, Project } from '../types/project';

export async function checkServerAiStatus(): Promise<boolean> {
  try {
    const res = await fetch('/api/ai-status');
    if (!res.ok) return false;
    const data = (await res.json()) as { serverKeyConfigured?: boolean };
    return Boolean(data.serverKeyConfigured);
  } catch {
    return false;
  }
}

interface RawAiResponse {
  reviews: { id: string; verdict: 'valid' | 'needs_proof' | 'invalid'; feedback: string }[];
  storyTitle: string;
  storyParagraphs: string[];
  avoidList: { title: string; reason: string }[];
  error?: string;
}

export async function runGeminiReview(project: Project): Promise<AiProjectReview> {
  const checkedSet = new Set(project.checkedItems);

  const payload = {
    projectName: project.name,
    projectIdea: project.idea,
    stageLabel: STAGE_LABELS[project.stage].title,
    checkedPoints: project.checkedItems.map((id) => {
      const item = GRID_ITEMS[id];
      return {
        id,
        boxName: GRID_BOXES[item.boxId].titleAr,
        titleAr: item.titleAr,
        bookTerm: item.bookTerm,
        briefAr: item.briefAr,
        userReason: project.reasons?.[id] ?? '',
      };
    }),
    uncheckedPoints: ALL_GRID_ITEMS.filter((id) => !checkedSet.has(id)).map((id) => ({
      id,
      titleAr: GRID_ITEMS[id].titleAr,
      bookTerm: GRID_ITEMS[id].bookTerm,
    })),
  };

  const res = await fetch('/api/analyze-grid', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const data = (await res.json()) as RawAiResponse;
  if (!res.ok || data.error) {
    throw new Error(data.error || 'تعذر إتمام التحليل بالذكاء الاصطناعي.');
  }

  const itemReviews: Partial<Record<GridItemId, AiItemReview>> = {};
  for (const r of data.reviews ?? []) {
    if (r.id in GRID_ITEMS) {
      itemReviews[r.id as GridItemId] = {
        verdict: r.verdict,
        feedback: r.feedback,
      };
    }
  }

  return {
    evaluatedAt: new Date().toISOString(),
    itemReviews,
    storyTitle: data.storyTitle,
    storyParagraphs: data.storyParagraphs ?? [],
    avoidList: (data.avoidList ?? []).map((a, idx) => ({
      id: `ai_avoid_${idx}`,
      title: a.title,
      reason: a.reason,
    })),
  };
}
