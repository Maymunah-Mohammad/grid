import {
  ALL_MIZAN_ELEMENTS,
  MIZAN_ELEMENTS,
  MIZAN_PILLARS,
} from '../data/mizanBeta24';

export type MizanItemVerdict = 'valid' | 'needs_proof' | 'invalid';

export interface MizanItemReview {
  id: string;
  verdict: MizanItemVerdict;
  feedback: string;
}

export interface MizanAiReviewResult {
  reviewedAt: string;
  itemReviews: Record<string, MizanItemReview>;
  executiveTitle: string;
  executiveParagraphs: string[];
  risks: Array<{ title: string; reason: string }>;
  nextActions: string[];
}

export async function runMizanBetaAiReview(params: {
  projectName: string;
  checkedIds: string[];
  notes: Record<string, string>;
}): Promise<MizanAiReviewResult> {
  const { projectName, checkedIds, notes } = params;
  const checkedSet = new Set(checkedIds);

  const checkedPoints = checkedIds
    .map((id) => MIZAN_ELEMENTS[id])
    .filter(Boolean)
    .map((el) => ({
      id: el.id,
      titleAr: el.titleAr,
      hintAr: el.hintAr,
      pillarTitle: MIZAN_PILLARS[el.pillarId].titleAr,
      userNote: notes[el.id] ?? '',
    }));

  const uncheckedPoints = ALL_MIZAN_ELEMENTS.filter((el) => !checkedSet.has(el.id)).map(
    (el) => ({
      titleAr: el.titleAr,
      pillarTitle: MIZAN_PILLARS[el.pillarId].titleAr,
    })
  );

  const res = await fetch('/api/analyze-mizan', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      projectName: projectName.trim() || 'مشروع',
      checkedPoints,
      uncheckedPoints,
    }),
  });

  if (!res.ok) {
    let errMsg = 'تعذر الاتصال بـ Gemini AI حالياً. حاولي مرة أخرى.';
    try {
      const errData = await res.json();
      if (errData?.error) errMsg = errData.error;
    } catch {
      // ignore non-JSON body
    }
    throw new Error(errMsg);
  }

  const parsed = (await res.json()) as {
    reviews: MizanItemReview[];
    executiveTitle: string;
    executiveParagraphs: string[];
    risks: Array<{ title: string; reason: string }>;
    nextActions: string[];
  };

  const itemReviews: Record<string, MizanItemReview> = {};
  for (const r of parsed.reviews || []) {
    if (r?.id && r.id in MIZAN_ELEMENTS) {
      itemReviews[r.id] = r;
    }
  }

  return {
    reviewedAt: new Date().toISOString(),
    itemReviews,
    executiveTitle: parsed.executiveTitle || `التقرير التنفيذي لمشروع ${projectName}`,
    executiveParagraphs: Array.isArray(parsed.executiveParagraphs)
      ? parsed.executiveParagraphs
      : [],
    risks: Array.isArray(parsed.risks) ? parsed.risks : [],
    nextActions: Array.isArray(parsed.nextActions) ? parsed.nextActions : [],
  };
}
