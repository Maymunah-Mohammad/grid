import { ALL_GRID_ITEMS, GRID_BOXES, GRID_ITEMS, STAGE_LABELS } from '../data/grid27';
import { analyzeProject } from '../engine/storyEngine';
import type { Project } from '../types/project';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  createdAt: string;
}

export interface ChatResponse {
  reply: string;
  interactionId: string | null;
}

export async function sendGeminiChatMessage(params: {
  message: string;
  previousInteractionId?: string | null;
  history: ChatMessage[];
  project: Project | null;
}): Promise<ChatResponse> {
  const { message, previousInteractionId, history, project } = params;

  let projectContext = null;
  if (project) {
    const analysis = analyzeProject(project);
    const checkedSet = new Set(project.checkedItems);
    const checkedPoints = project.checkedItems.map((id) => {
      const item = GRID_ITEMS[id];
      return {
        titleAr: item.titleAr,
        bookTerm: item.bookTerm,
        boxName: GRID_BOXES[item.boxId].titleAr,
        userReason: project.reasons?.[id] ?? '',
      };
    });
    const uncheckedPoints = ALL_GRID_ITEMS.filter((id) => !checkedSet.has(id)).map(
      (id) => GRID_ITEMS[id].titleAr
    );

    projectContext = {
      name: project.name,
      idea: project.idea,
      stageLabel: STAGE_LABELS[project.stage].title,
      score: analysis.score,
      checkedPoints,
      uncheckedPoints,
    };
  }

  const res = await fetch('/api/chat', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message,
      previousInteractionId: previousInteractionId || null,
      history: history.slice(-12).map((m) => ({ role: m.role, text: m.text })),
      projectContext,
    }),
  });

  if (!res.ok) {
    let errText = 'تعذر الاتصال بـ Gemini حالياً. تأكدي من الاتصال وحاولي مرة أخرى.';
    try {
      const data = await res.json();
      if (data?.error) errText = data.error;
    } catch {
      // ignore non-json error
    }
    throw new Error(errText);
  }

  return (await res.json()) as ChatResponse;
}
