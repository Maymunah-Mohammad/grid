import { GoogleGenAI } from '@google/genai';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

interface AnalyzeRequestBody {
  projectName: string;
  projectIdea: string;
  stageLabel: string;
  checkedPoints: {
    id: string;
    boxName: string;
    titleAr: string;
    bookTerm: string;
    briefAr: string;
    userReason: string;
  }[];
  uncheckedPoints: {
    id: string;
    titleAr: string;
    bookTerm: string;
  }[];
}

function geminiApiPlugin(serverEnvKey: string): Plugin {
  return {
    name: 'gemini-grid-review-api',
    configureServer(server) {
      // Status check: tells frontend whether server .env already has GEMINI_API_KEY
      server.middlewares.use('/api/ai-status', (_req, res) => {
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ serverKeyConfigured: Boolean(serverEnvKey) }));
      });

      // Analyze project checks + justifications + write tailored story
      server.middlewares.use('/api/analyze-grid', async (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end(JSON.stringify({ error: 'Method Not Allowed' }));
          return;
        }

        const headerKey =
          typeof req.headers['x-gemini-api-key'] === 'string'
            ? req.headers['x-gemini-api-key'].trim()
            : '';
        const apiKey = headerKey || serverEnvKey;

        if (!apiKey) {
          res.statusCode = 400;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(
            JSON.stringify({
              error: 'لم يتم إعداد مفتاح Gemini API بعد. أضيفي المفتاح من زر الذكاء الاصطناعي بالأعلى أو في ملف .env.',
            })
          );
          return;
        }

        try {
          const chunks: Buffer[] = [];
          for await (const chunk of req) {
            chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
          }
          const body = JSON.parse(Buffer.concat(chunks).toString('utf-8')) as AnalyzeRequestBody;

          const ai = new GoogleGenAI({ apiKey });

          const systemInstruction = `أنت مستشار استراتيجية أعمال خبير بكتاب "The Grid" لمات واتكنسون (Matt Watkinson)، وتخاطب رائدة أعمال بلغة عربية واضحة، هادئة، صادقة، ومباشرة بدون حشو أو مجاملة.

مهمتك ثلاثية:
1. مراجعة كل نقطة وضعت عليها المستخدمة Check في مصفوفة The Grid، والحكم على تبريرها المكتوب بموضوعية وصرامة لطيفة:
   - "valid": التبرير حقيقي وملموس ويحقق فعلياً معنى النقطة في كتاب The Grid (مثلاً: دليل سوقي، أرقام، ممارسة فعلية، أو ميزة يصعب تقليدها).
   - "needs_proof": الاتجاه سليم لكنه ما زال افتراضاً عاماً أو لم تكتب المستخدمة دليلاً كافياً بعد.
   - "invalid": التبرير غير صحيح استراتيجياً أو يناقض مفهوم النقطة (مثلاً: كتابة "الكل يحب المنتج" في الأهداف، أو "جودتنا عالية وسعرنا أرخص" في الميزة التنافسية، أو خلط مفهوم النقطة بشيء آخر).
2. كتابة قصة واقعية مترابطة ومختصرة (2 إلى 3 فقرات قصيرة فقط) باسم مشروعها تشرح فيها: وش المتوقع إنه يصير فعلياً في السوق والمالية والاستمرارية بناءً على النقاط الصحيحة اللي غطّتها والنقاط اللي تركتها أو أخطأت في تقييمها.
3. تحديد 3 إلى 4 أشياء واضحة ومباشرة يفترض تتجنبها حالياً في مشروعها بالذات ولماذا.

احرص على الإيجاز وعدم التشتّت: كل تعليق على Check يكون جملة واحدة أو جملتين بحد أقصى.`;

          const checkedListText =
            body.checkedPoints.length === 0
              ? 'لا توجد نقاط محددة بعد.'
              : body.checkedPoints
                  .map(
                    (p) =>
                      `- [${p.id}] ${p.titleAr} (${p.bookTerm} — مربع ${p.boxName}): ${p.briefAr}\n  تبرير المستخدمة: ${p.userReason?.trim() ? `"${p.userReason.trim()}"` : '(لم تكتب تبريراً)'}`
                  )
                  .join('\n');

          const uncheckedListText = body.uncheckedPoints
            .map((p) => `${p.titleAr} (${p.bookTerm})`)
            .join('، ');

          const userPrompt = `اسم المشروع: ${body.projectName}
فكرة المشروع: ${body.projectIdea || 'غير مذكورة'}
المرحلة الحالية: ${body.stageLabel}

النقاط التي وضعت عليها المستخدمة Check مع تبريرها:
${checkedListText}

النقاط التي تركتها بدون Check:
${uncheckedListText || 'لا يوجد'}

قيّمي كل نقطة من النقاط المحددة بدقة (بنفس id بالضبط)، ثم اكتبي القصة المتوقعة وما يجب تجنّبه حالياً.`;

          const responseSchema = {
            type: 'object',
            properties: {
              reviews: {
                type: 'array',
                description: 'Evaluation of every checked Grid item',
                items: {
                  type: 'object',
                  properties: {
                    id: { type: 'string' },
                    verdict: { type: 'string', enum: ['valid', 'needs_proof', 'invalid'] },
                    feedback: {
                      type: 'string',
                      description: 'Short 1-2 sentence Arabic explanation of why this check is valid, needs proof, or invalid',
                    },
                  },
                  required: ['id', 'verdict', 'feedback'],
                },
              },
              storyTitle: {
                type: 'string',
                description: 'Crisp Arabic headline summarizing the expected trajectory of the project',
              },
              storyParagraphs: {
                type: 'array',
                items: { type: 'string' },
                description: '2 to 3 concise, realistic Arabic narrative paragraphs on what is expected to happen',
              },
              avoidList: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    title: { type: 'string' },
                    reason: { type: 'string' },
                  },
                  required: ['title', 'reason'],
                },
                description: '3 to 4 concrete things to avoid right now for this exact project',
              },
            },
            required: ['reviews', 'storyTitle', 'storyParagraphs', 'avoidList'],
          };

          const interaction = await ai.interactions.create({
            model: 'gemini-4-hydrogen',
            system_instruction: systemInstruction,
            input: userPrompt,
            store: false,
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: responseSchema,
            },
          });

          const rawText = interaction.output_text;
          if (!rawText) {
            throw new Error('لم يرجع النموذج نتيجة نصية.');
          }

          const parsed = JSON.parse(rawText);
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify(parsed));
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : 'حدث خطأ أثناء الاتصال بـ Gemini API';
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ error: message }));
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const serverEnvKey = env.GEMINI_API_KEY || env.GOOGLE_API_KEY || '';

  return {
    plugins: [react(), geminiApiPlugin(serverEnvKey)],
    server: {
      port: 5173,
      strictPort: false,
    },
  };
});
