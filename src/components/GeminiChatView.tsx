import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Loader2,
  RotateCcw,
  SendHorizontal,
  Sparkles,
} from 'lucide-react';
import { STAGE_LABELS } from '../data/grid27';
import {
  sendGeminiChatMessage,
  type ChatMessage,
} from '../services/geminiChat';
import type { Project } from '../types/project';

const CHAT_STORAGE_KEY = 'the_grid_chat_threads_v1';
const GENERAL_CONTEXT_ID = '__general__';

interface StoredThread {
  messages: ChatMessage[];
  interactionId: string | null;
}

type ThreadsMap = Record<string, StoredThread>;

function loadThreads(): ThreadsMap {
  try {
    const raw = localStorage.getItem(CHAT_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as ThreadsMap;
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return {};
}

function saveThreads(threads: ThreadsMap) {
  try {
    localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(threads));
  } catch {
    // ignore storage errors
  }
}

/** Render simple bold (**text**) and bullet lines cleanly without raw markdown symbols */
function renderFormattedText(text: string): React.ReactNode {
  const lines = text.split('\n');
  const blocks: React.ReactNode[] = [];
  let listItems: string[] = [];

  const formatInline = (line: string, keyPrefix: string) => {
    const parts = line.split(/(\*\*[^*]+\*\*)/g);
    return parts.map((part, idx) => {
      if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
        return <strong key={`${keyPrefix}-b-${idx}`}>{part.slice(2, -2)}</strong>;
      }
      return <React.Fragment key={`${keyPrefix}-t-${idx}`}>{part}</React.Fragment>;
    });
  };

  const flushList = (keyIdx: number) => {
    if (listItems.length === 0) return;
    blocks.push(
      <ul key={`ul-${keyIdx}`} className="chat-msg-list">
        {listItems.map((item, i) => (
          <li key={`li-${keyIdx}-${i}`}>{formatInline(item, `li-${keyIdx}-${i}`)}</li>
        ))}
      </ul>
    );
    listItems = [];
  };

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim();
    if (!line) {
      flushList(idx);
      return;
    }
    const bulletMatch = line.match(/^(?:[-*•]|\d+[.)])\s+(.+)$/);
    if (bulletMatch) {
      listItems.push(bulletMatch[1]);
    } else {
      flushList(idx);
      const headingMatch = line.match(/^#{1,3}\s+(.+)$/);
      if (headingMatch) {
        blocks.push(
          <p key={`h-${idx}`} className="chat-msg-heading">
            {formatInline(headingMatch[1], `h-${idx}`)}
          </p>
        );
      } else {
        blocks.push(
          <p key={`p-${idx}`} className="chat-msg-p">
            {formatInline(line, `p-${idx}`)}
          </p>
        );
      }
    }
  });
  flushList(lines.length);

  return blocks;
}

interface GeminiChatViewProps {
  projects: Project[];
  initialProjectId?: string;
}

export const GeminiChatView: React.FC<GeminiChatViewProps> = ({
  projects,
  initialProjectId,
}) => {
  const defaultContextId = useMemo(() => {
    if (initialProjectId && projects.some((p) => p.id === initialProjectId)) {
      return initialProjectId;
    }
    const pilates = projects.find(
      (p) => p.id === 'proj_pilates_studio' || p.name.includes('بيلاتس')
    );
    if (pilates) return pilates.id;
    return projects[0]?.id ?? GENERAL_CONTEXT_ID;
  }, [initialProjectId, projects]);

  const [contextId, setContextId] = useState<string>(defaultContextId);
  const [threads, setThreads] = useState<ThreadsMap>(() => loadThreads());
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastFailedPrompt, setLastFailedPrompt] = useState<string | null>(null);

  const feedEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (initialProjectId && projects.some((p) => p.id === initialProjectId)) {
      setContextId(initialProjectId);
    }
  }, [initialProjectId, projects]);

  const activeProject = useMemo(
    () => (contextId === GENERAL_CONTEXT_ID ? null : projects.find((p) => p.id === contextId) ?? null),
    [contextId, projects]
  );

  const currentThread: StoredThread = threads[contextId] ?? {
    messages: [],
    interactionId: null,
  };

  useEffect(() => {
    saveThreads(threads);
  }, [threads]);

  useEffect(() => {
    feedEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [currentThread.messages.length, sending]);

  const starterPrompts = useMemo(() => {
    if (activeProject) {
      return [
        `وش أهم 5 نقاط في The Grid المفروض أبدأ بها في «${activeProject.name}»؟`,
        `وش أكبر فخ أو خطأ استراتيجي ممكن أقع فيه حالياً في «${activeProject.name}»؟`,
        `هل الأفضل أبدأ بأسعار مخفّضة لجذب العملاء أم بسعر يعكس القيمة؟`,
        `كيف أبني ميزة يصعب على المنافسين تقليدها في «${activeProject.name}»؟`,
      ];
    }
    return [
      'اشرح لي ببساطة كيف أوازن بين التسعير والهامش وحجم المبيعات في The Grid؟',
      'متى يكون التوسع أو التوظيف خطراً على المشروع حسب كتاب The Grid؟',
      'كيف أميّز بين الميزة التنافسية الحقيقية وبين مجرد تحسين عام؟',
    ];
  }, [activeProject]);

  const sendMessage = async (rawText: string, options?: { isRetry?: boolean }) => {
    const text = rawText.trim();
    if (!text || sending) return;

    setError(null);
    setLastFailedPrompt(null);
    setInput('');

    const isRetry = Boolean(options?.isRetry);
    const prevMessages = currentThread.messages;
    const prevInteractionId = currentThread.interactionId;
    const targetContext = contextId;

    const historyForApi = isRetry
      ? prevMessages.slice(0, Math.max(0, prevMessages.length - 1))
      : prevMessages;

    if (!isRetry) {
      const userMsg: ChatMessage = {
        id: `u_${Date.now()}`,
        role: 'user',
        text,
        createdAt: new Date().toISOString(),
      };
      setThreads((prev) => ({
        ...prev,
        [targetContext]: {
          messages: [...prevMessages, userMsg],
          interactionId: prevInteractionId,
        },
      }));
    }
    setSending(true);

    try {
      const res = await sendGeminiChatMessage({
        message: text,
        previousInteractionId: prevInteractionId,
        history: historyForApi,
        project: activeProject,
      });

      const assistantMsg: ChatMessage = {
        id: `a_${Date.now()}`,
        role: 'assistant',
        text: res.reply,
        createdAt: new Date().toISOString(),
      };

      setThreads((prev) => {
        const latest = prev[targetContext] ?? { messages: prevMessages, interactionId: null };
        return {
          ...prev,
          [targetContext]: {
            messages: [...latest.messages, assistantMsg],
            interactionId: res.interactionId,
          },
        };
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'تعذر الاتصال بـ Gemini حالياً.'
      );
      setLastFailedPrompt(text);
    } finally {
      setSending(false);
      textareaRef.current?.focus();
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void sendMessage(input);
    }
  };

  const handleResetThread = () => {
    setError(null);
    setLastFailedPrompt(null);
    setThreads((prev) => ({
      ...prev,
      [contextId]: { messages: [], interactionId: null },
    }));
    textareaRef.current?.focus();
  };

  return (
    <section className="chat-page" aria-labelledby="chat-page-title">
      <div className="chat-header-bar">
        <div>
          <div className="chat-title-row">
            <span className="chat-spark-badge" aria-hidden="true">
              <Sparkles size={16} />
            </span>
            <h1 id="chat-page-title" className="page-title">
              محادثة مع Gemini
            </h1>
          </div>
          <p className="page-sub">
            اسألي Gemini عن مشروعكِ أو أي قرار استراتيجي بناءً على مصفوفة The Grid.
          </p>
        </div>

        <div className="chat-controls">
          <div className="chat-context-picker">
            <label htmlFor="chat-project-select" className="chat-context-label">
              سياق المحادثة:
            </label>
            <select
              id="chat-project-select"
              className="chat-select"
              value={contextId}
              onChange={(e) => {
                setError(null);
                setContextId(e.target.value);
              }}
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.checkedItems.length}/27 · {STAGE_LABELS[p.stage].title})
                </option>
              ))}
              <option value={GENERAL_CONTEXT_ID}>محادثة عامة عن The Grid</option>
            </select>
          </div>

          {currentThread.messages.length > 0 && (
            <button
              type="button"
              className="btn-outline btn-sm"
              onClick={handleResetThread}
              disabled={sending}
            >
              <RotateCcw size={14} aria-hidden="true" />
              محادثة جديدة
            </button>
          )}
        </div>
      </div>

      <div className="chat-card">
        <div
          className="chat-messages"
          role="log"
          aria-live="polite"
          aria-label="سجل المحادثة مع Gemini"
        >
          {currentThread.messages.length === 0 ? (
            <div className="chat-empty">
              <p className="chat-empty-title">
                {activeProject
                  ? `أهلاً بكِ! أنا جاهز لمناقشة استراتيجية «${activeProject.name}».`
                  : 'أهلاً بكِ! اسأليني أي سؤال عن استراتيجية الأعمال ومصفوفة The Grid.'}
              </p>
              <p className="chat-empty-sub">
                اختاري سؤالاً سريعاً للبدء أو اكتبي سؤالكِ في الأسفل:
              </p>
              <div className="chat-starters">
                {starterPrompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    className="chat-starter-chip"
                    disabled={sending}
                    onClick={() => void sendMessage(prompt)}
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            currentThread.messages.map((msg) => (
              <div
                key={msg.id}
                className={`chat-row ${msg.role === 'user' ? 'is-user' : 'is-assistant'}`}
              >
                <div className="chat-bubble">
                  <div className="chat-bubble-meta">
                    {msg.role === 'assistant' ? (
                      <>
                        <Sparkles size={13} aria-hidden="true" />
                        <span>Gemini</span>
                      </>
                    ) : (
                      <span>أنتِ</span>
                    )}
                  </div>
                  <div className="chat-bubble-body">
                    {msg.role === 'assistant'
                      ? renderFormattedText(msg.text)
                      : msg.text.split('\n').map((line, i) => (
                          <p key={i} className="chat-msg-p">
                            {line}
                          </p>
                        ))}
                  </div>
                </div>
              </div>
            ))
          )}

          {sending && (
            <div className="chat-row is-assistant" role="status" aria-live="polite">
              <div className="chat-bubble chat-bubble-loading">
                <Loader2 size={15} className="spin" aria-hidden="true" />
                <span>يفكّر Gemini ويكتب الرد...</span>
              </div>
            </div>
          )}

          {error && !sending && (
            <div className="chat-error-banner" role="alert">
              <AlertCircle size={16} aria-hidden="true" />
              <span>{error}</span>
              {lastFailedPrompt && (
                <button
                  type="button"
                  className="link-inline-btn"
                  onClick={() => void sendMessage(lastFailedPrompt, { isRetry: true })}
                >
                  إعادة المحاولة
                </button>
              )}
            </div>
          )}

          <div ref={feedEndRef} />
        </div>

        <form className="chat-composer" onSubmit={handleSubmit}>
          <label htmlFor="gemini-chat-input" className="sr-only">
            اكتبي رسالتكِ إلى Gemini
          </label>
          <textarea
            ref={textareaRef}
            id="gemini-chat-input"
            className="chat-textarea"
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={sending}
            placeholder={
              activeProject
                ? `اسألي Gemini عن «${activeProject.name}»... (Enter للإرسال)`
                : 'اكتبي سؤالكِ هنا... (Enter للإرسال)'
            }
          />
          <button
            type="submit"
            className="btn-primary chat-send-btn"
            disabled={sending || !input.trim()}
            aria-label="إرسال الرسالة إلى Gemini"
          >
            {sending ? (
              <Loader2 size={16} className="spin" aria-hidden="true" />
            ) : (
              <SendHorizontal size={16} aria-hidden="true" />
            )}
            <span>إرسال</span>
          </button>
        </form>
      </div>
    </section>
  );
};
