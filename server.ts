import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_DOMAINS = [
  { id: 'cultural_arts', name: 'الثقافة والفنون' },
  { id: 'citizenship_life', name: 'المواطنة والحياة' },
  { id: 'health_sports', name: 'الصحة والرياضة' },
  { id: 'scouts', name: 'النشاط الكشفي' },
  { id: 'science_tech', name: 'العلوم والتقنية' },
  { id: 'national_world_days', name: 'المناسبات والأيام العالمية' },
  { id: 'educational_initiatives', name: 'المبادرات التعليمية' },
  { id: 'awards_competitions', name: 'الجوائز والمسابقات' },
] as const;

type AllowedDomainId = (typeof ALLOWED_DOMAINS)[number]['id'];

interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
}

interface InitiativeDraftInput {
  name?: string;
  domain?: string;
  stage?: string;
  month?: string;
  gregorianDate?: string;
  hijriDate?: string;
  organizer?: string;
  description?: string;
  status?: string;
  maxSeats?: number | null;
}

interface GenerateRequestBody {
  messages?: ChatTurn[];
  currentDraft?: InitiativeDraftInput | null;
  context?: {
    todayGregorian?: string;
    todayMonthArabic?: string;
    todayHijri?: string;
    totalStudents?: number;
    defaultOrganizer?: string;
  };
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('مفتاح Gemini API غير متوفر حالياً. يرجى التحقق من الإعدادات في لوحة Secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function resolveStageLabel(stage: string): { stage: 'all' | 'primary' | 'intermediate'; stageLabel: string } {
  if (stage === 'primary') {
    return { stage: 'primary', stageLabel: 'المرحلة الابتدائية' };
  }
  if (stage === 'intermediate') {
    return { stage: 'intermediate', stageLabel: 'المرحلة المتوسطة' };
  }
  return { stage: 'all', stageLabel: 'جميع المراحل' };
}

function resolveDomain(domainId: string): { id: AllowedDomainId; name: string } {
  const found = ALLOWED_DOMAINS.find((d) => d.id === domainId);
  return found ?? ALLOWED_DOMAINS[1]; // default: citizenship_life
}

function resolveStatus(status: string): 'auto' | 'ongoing' | 'upcoming' | 'completed' {
  if (status === 'ongoing' || status === 'upcoming' || status === 'completed' || status === 'auto') {
    return status;
  }
  return 'auto';
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Health check
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  // Smart Initiative Generator Chat Endpoint (Server-side Gemini API)
  app.post('/api/initiatives/chat-generate', async (req: Request, res: Response) => {
    try {
      const body = (req.body || {}) as GenerateRequestBody;
      const messages = Array.isArray(body.messages) ? body.messages : [];
      if (messages.length === 0) {
        return res.status(400).json({ error: 'يرجى كتابة فكرة المبادرة أو عنوانها في المحادثة.' });
      }

      const now = new Date();
      const fallbackGregorian = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, '0')}/${String(now.getDate()).padStart(2, '0')}`;
      const arabicMonths = [
        'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
        'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر',
      ];
      const fallbackMonth = arabicMonths[now.getMonth()] || 'نوفمبر';

      const todayGregorian = body.context?.todayGregorian || fallbackGregorian;
      const todayMonthArabic = body.context?.todayMonthArabic || fallbackMonth;
      const todayHijri = body.context?.todayHijri || '1448/06/08';
      const totalStudents =
        typeof body.context?.totalStudents === 'number' && body.context.totalStudents > 0
          ? body.context.totalStudents
          : 0;
      const defaultOrganizer = body.context?.defaultOrganizer || 'مدرسة ابن الجوزي للموهوبين';

      const domainListText = ALLOWED_DOMAINS.map((d) => `- "${d.id}": ${d.name}`).join('\n');

      const systemInstruction = `أنت مساعد ذكي متخصص في تجهيز وتنظيم المبادرات التطوعية المدرسية في منصة "مُبادر" لمدرسة ابن الجوزي للموهوبين.
مهمتك: قراءة ما يكتبه المشرف في المحادثة (سواء كان عنواناً مختصراً أو وصفاً عاماً أو تعديلاً على مسودة سابقة) ثم توزيع واستكمال جميع حقول المبادرة آلياً بدقة وبأسلوب تربوي عربي احترافي.

القواعد الافتراضية الذكية (تُطبَّق تلقائياً ما لم يطلب المشرف خلاف ذلك صراحة في المحادثة):
1. الجهة المنظمة (organizer): تكون دائماً "${defaultOrganizer}".
2. التاريخ الميلادي (gregorianDate): يكون تاريخ اليوم وقت الكتابة وهو "${todayGregorian}" بصيغة YYYY/MM/DD.
3. الشهر (month): يكون اسم الشهر العربي الموافق للتاريخ وهو "${todayMonthArabic}".
4. التاريخ الهجري (hijriDate): يكون "${todayHijri}" (أو ما يوافق التاريخ الذي حدده المشرف إن غيّره).
5. المرحلة المستهدفة (stage): تكون "all" (جميع طلاب المدرسة - جميع المراحل)، إلا إذا ذكر المشرف "ابتدائي" فتكون "primary"، أو "متوسط" فتكون "intermediate".
6. عدد المقاعد المخصصة (maxSeats): يكون كل طلاب المدرسة وهو ${totalStudents > 0 ? totalStudents : 0} (استخدم 0 إذا لم يوجد عدد محدد ليكون التسجيل مفتوحاً لكل طلاب المدرسة، أو استخدم الرقم ${totalStudents} عند وجود طلاب مسجلين). وإذا ذكر المشرف عدداً محدداً مثل "15 طالب" أو "30 مقعداً" فاضبط maxSeats على ذلك الرقم بالضبط.
7. تصنيف المبادرة (domain): اختر أدق معرّف واحد فقط من المجالات الثمانية التالية:
${domainListText}
8. اسم المبادرة (name): صغ عنواناً عربياً واضحاً وجذاباً ومناسباً للمدرسة استناداً لما كتبه المشرف.
9. وصف المبادرة (description): اكتب وصفاً تربوياً موجزاً وواضحاً (جملتان إلى ثلاث جمل) يوضح هدف المبادرة وأثرها التطوعي على الطلاب والمجتمع المدرسي.
10. حالة المبادرة (status): استخدم "auto" افتراضياً (أو "ongoing" إذا ذكر المشرف أنها تبدأ الآن/اليوم، أو "upcoming" إذا كانت قادمة، أو "completed" إذا كانت منتهية).
11. رد المساعد (assistantReply): اكتب رداً عربياً ودوداً ومختصراً (سطرين إلى ثلاثة أسطر) يؤكد للمشرف تجهيز وتوزيع الحقول ويذكره بإمكانية طلب أي تعديل في الشات أو التعديل المباشر قبل أو بعد الإنشاء.
12. إذا كانت هناك مسودة حالية (currentDraft)، فاحتفظ بالحقول التي لم يطلب المشرف تغييرها وعدّل فقط ما طلبه في رسالته الأخيرة.`;

      const conversationText = messages
        .map((m) => `${m.role === 'user' ? 'المشرف' : 'المساعد'}: ${m.text}`)
        .join('\n');

      const draftContext = body.currentDraft
        ? `\nالمسودة الحالية قبل آخر رسالة:\n${JSON.stringify(body.currentDraft, null, 2)}\n`
        : '';

      const prompt = `${draftContext}سجل المحادثة:\n${conversationText}\n\nقم بتحديث واستكمال جميع حقول المبادرة الآن وفق التعليمات.`;

      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              assistantReply: {
                type: Type.STRING,
                description: 'رد عربي موجز وواضح للمشرف يؤكد توزيع بيانات المبادرة أو تعديلها.',
              },
              name: {
                type: Type.STRING,
                description: 'عنوان المبادرة التطوعية باللغة العربية.',
              },
              domain: {
                type: Type.STRING,
                description:
                  'أحد المعرّفات الثمانية: cultural_arts, citizenship_life, health_sports, scouts, science_tech, national_world_days, educational_initiatives, awards_competitions',
              },
              stage: {
                type: Type.STRING,
                description: 'المرحلة المستهدفة: all أو primary أو intermediate',
              },
              month: {
                type: Type.STRING,
                description: 'اسم الشهر بالعربية مثل نوفمبر أو ديسمبر.',
              },
              gregorianDate: {
                type: Type.STRING,
                description: 'التاريخ الميلادي بصيغة YYYY/MM/DD مثل 2026/11/18.',
              },
              hijriDate: {
                type: Type.STRING,
                description: 'التاريخ الهجري بصيغة YYYY/MM/DD مثل 1448/06/08.',
              },
              organizer: {
                type: Type.STRING,
                description: 'الجهة المنظمة أو المدرسة.',
              },
              description: {
                type: Type.STRING,
                description: 'وصف تربوي واضح وموجز لأهداف المبادرة.',
              },
              status: {
                type: Type.STRING,
                description: 'حالة المبادرة: auto أو ongoing أو upcoming أو completed',
              },
              maxSeats: {
                type: Type.INTEGER,
                description: 'عدد المقاعد المخصصة (أو 0 ليكون مفتوحاً لكل طلاب المدرسة).',
              },
            },
            required: [
              'assistantReply',
              'name',
              'domain',
              'stage',
              'month',
              'gregorianDate',
              'hijriDate',
              'organizer',
              'description',
              'status',
              'maxSeats',
            ],
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        return res.status(502).json({ error: 'لم يتم استلام استجابة من المولّد الذكي، حاول مرة أخرى.' });
      }

      const parsed = JSON.parse(rawText) as {
        assistantReply?: string;
        name?: string;
        domain?: string;
        stage?: string;
        month?: string;
        gregorianDate?: string;
        hijriDate?: string;
        organizer?: string;
        description?: string;
        status?: string;
        maxSeats?: number;
      };

      const resolvedDomain = resolveDomain(parsed.domain || '');
      const resolvedStage = resolveStageLabel(parsed.stage || 'all');
      const parsedSeats =
        typeof parsed.maxSeats === 'number' && Number.isFinite(parsed.maxSeats) && parsed.maxSeats > 0
          ? Math.round(parsed.maxSeats)
          : totalStudents > 0
          ? totalStudents
          : null;

      return res.json({
        assistantReply:
          parsed.assistantReply?.trim() ||
          'تم تجهيز بيانات المبادرة وتوزيعها آلياً. يمكنك مراجعة الحقول أو طلب أي تعديل في المحادثة.',
        draft: {
          name: (parsed.name || '').trim(),
          domain: resolvedDomain.id,
          domainName: resolvedDomain.name,
          stage: resolvedStage.stage,
          stageLabel: resolvedStage.stageLabel,
          month: (parsed.month || todayMonthArabic).trim(),
          gregorianDate: (parsed.gregorianDate || todayGregorian).trim(),
          hijriDate: (parsed.hijriDate || todayHijri).trim(),
          organizer: (parsed.organizer || defaultOrganizer).trim(),
          description: (parsed.description || '').trim(),
          status: resolveStatus(parsed.status || 'auto'),
          maxSeats: parsedSeats,
        },
      });
    } catch (err: unknown) {
      console.error('Initiative chat generation error:', err);
      const message =
        err instanceof Error && err.message
          ? err.message
          : 'حدث خطأ أثناء الاتصال بالمولّد الذكي. يرجى المحاولة مرة أخرى.';
      return res.status(500).json({ error: message });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
