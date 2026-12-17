import {
  MIZAN_ELEMENTS,
  MIZAN_PILLARS,
  MIZAN_PILLAR_ORDER,
  analyzeMizanBeta,
  type MizanElement,
  type MizanPillarId,
} from '../data/mizanBeta24';

export type MizanItemVerdict = 'valid' | 'needs_proof' | 'invalid';

export interface MizanItemReview {
  id: string;
  verdict: MizanItemVerdict;
  feedback: string;
}

export interface MizanAuditResult {
  reviewedAt: string;
  itemReviews: Record<string, MizanItemReview>;
  executiveTitle: string;
  executiveParagraphs: string[];
  risks: Array<{ title: string; reason: string }>;
  nextActions: string[];
}

const GENERIC_ONLY_PATTERN =
  /^(نعم|ايه|أيوه|أكيد|صح|تمام|ممتاز|جيد|جيدة|موجود|موجودة|واضح|واضحة|إن شاء الله|ان شاء الله|قريباً|قريبا|بإذن الله|باذن الله|ok|yes|good|done|\.+|-+)$/i;

const COMPLIANCE_RED_FLAGS: Array<{ pattern: RegExp; reason: string }> = [
  {
    pattern: /(بدون\s*سجل|بلا\s*سجل|ما\s*نحتاج\s*ترخيص|لا\s*نحتاج\s*ترخيص|ما\s*يحتاج\s*ترخيص|بدون\s*ترخيص|بدون\s*رخصة|بلا\s*رخصة|بعدين\s*نرخص|لاحقاً\s*نرخص|مو\s*لازم\s*ترخيص)/i,
    reason:
      'العمل التجاري بدون سجل أو ترخيص نظامي في السوق السعودي يعرّض المشروع لمخالفات فورية أو إيقاف النشاط؛ لا يمكن احتساب هذا العنصر ممتثلاً قبل استيفاء المتطلبات.',
  },
  {
    pattern: /(بدون\s*عقد|بالكلام|ثقة\s*فقط|ما\s*يحتاج\s*عقد|بدون\s*عقود|شفهي|شفهياً)/i,
    reason:
      'الاعتماد على الاتفاقات الشفهية بدون عقود مكتوبة يرفع مخاطر النزاع مع الشركاء أو المورّدين؛ يُستبعد العنصر حتى توثيق العقود الأساسية.',
  },
  {
    pattern: /(ما\s*فيه\s*ضريبة|بدون\s*فاتورة|بدون\s*فوترة|ما\s*نصدر\s*فواتير|نؤجل\s*الزكاة)/i,
    reason:
      'تجاهل متطلبات الفوترة الإلكترونية (فاتورة) أو التزامات الزكاة والضريبة يسبّب غرامات تنظيمية؛ يجب تجهيزها قبل اعتبار العنصر مكتملاً.',
  },
];

const MARKET_PRICING_RED_FLAGS: Array<{ pattern: RegExp; reason: string }> = [
  {
    pattern: /(سعرنا\s*أرخص|أرخص\s*سعر|الأرخص|أرخص\s*من\s*الكل|نكسر\s*السوق|سعر\s*رخيص\s*وجودة\s*عالية|جودة\s*عالية\s*وسعر\s*أرخص)/i,
    reason:
      'الاعتماد على خفض السعر فقط كتميّز تنافسي يضغط الهامش ويفتح حرب أسعار يصعب ربحها؛ التميّز الحقيقي يكون في القيمة أو التجربة أو التخصص.',
  },
  {
    pattern: /(ما\s*فيه\s*منافس|لا\s*يوجد\s*منافس|بدون\s*منافسين|الكل\s*يحب|الكل\s*يحتاج|كل\s*الناس\s*عملائنا|الجميع\s*عميل)/i,
    reason:
      'الافتراض أن «الجميع عملاؤنا» أو «لا يوجد منافسون» مؤشر خطر استراتيجي؛ يجب تحديد شريحة دقيقة ومعرفة البدائل الفعلية التي يستخدمها العميل اليوم.',
  },
];

const FINANCE_RED_FLAGS: Array<{ pattern: RegExp; reason: string }> = [
  {
    pattern: /(ما\s*حسبت|ما\s*حسبنا|لم\s*نحسب|بالبركة|تخمين\s*فقط|بدون\s*احتياطي|صفر\s*احتياطي|لا\s*يوجد\s*احتياطي|ما\s*أدري|لا\s*أعرف)/i,
    reason:
      'الأرقام المالية ونقطة التعادل واحتياطي السيولة لا تُبنى بالتخمين؛ لا يُحتسب العنصر حتى تُكتب أرقام تقديرية واضحة ومبنية على تكاليف حقيقية.',
  },
];

const CONCRETE_PROOF_PATTERNS: Record<MizanPillarId, RegExp> = {
  market:
    /(\d+|%|ريال|ألف|حجز|حجوزات|عربون|مبيعات|عميل|عميلة|عميلات|استبيان|مقابلة|قائمة\s*انتظار|الرياض|جدة|الدمام|الخبر|مكة|المدينة|الخليج|باقة|باقات|اشتراك|اشتراكات|تجديد|توصية|انستغرام|تيك\s*توك|إعلان|تكلفة\s*استحواذ|منافس)/i,
  finance:
    /(\d+|%|ريال|ألف|شهر|أشهر|إيجار|رواتب|هامش|ربح|تعادل|اشتراك|باقة|تكلفة|عمولة|سيولة|احتياطي|ميزانية|جدول|إكسل|excel|مبيعات|سعر|تسعير)/i,
  compliance:
    /(\d+|سجل|تجاري|بلدي|رخصة|ترخيص|تراخيص|فاتورة|فوترة|زكاة|ضريبة|vat|قوى|تأمينات|نطاقات|توطين|ملكية|فكرية|saip|علامة|عقد|عقود|موثق|محامي|منشآت|بنك\s*التنمية|حاضنة|مسرعة|هيئة|وزارة)/i,
  operations:
    /(\d+|مورد|موردين|بديل|خطة|دليل|إجراء|إجراءات|تشغيل|مدرب|مدربة|مدربات|مدى|ابل\s*باي|apple\s*pay|نظام|تطبيق|حجز|حجوزات|سلة|زد|تاب|ميسر|مؤشر|إشغال|طاقة|مراجعة\s*شهرية|أجهزة|توريد)/i,
};

const PILLAR_PROOF_HINTS: Record<MizanPillarId, string> = {
  market: 'اذكري رقماً أو دليلاً سوقياً (مثل عدد حجوزات، فئة ومدينة محددة، أو ميزة فعلية مجرّبة).',
  finance: 'اذكري أرقاماً واضحة (مثل التكلفة الشهرية، سعر الباقة، عدد الاشتراكات للتعادل، أو أشهر السيولة).',
  compliance: 'اذكري الإجراء النظامي الفعلي (مثل إصدار السجل التجاري، رخصة بلدي، ربط فاتورة، أو توثيق العقود).',
  operations: 'اذكري الأداة أو الإجراء التشغيلي الملموس (مثل نظام الحجز والدفع، وجود مورّد بديل، أو مؤشرات شهرية).',
};

function auditSingleElement(el: MizanElement, rawNote: string): MizanItemReview {
  const note = rawNote.trim();

  if (!note) {
    return {
      id: el.id,
      verdict: 'needs_proof',
      feedback: `لم تكتبي دليلاً بعد — ${PILLAR_PROOF_HINTS[el.pillarId]}`,
    };
  }

  // Check pillar-specific red flags first
  const redFlagGroups = [
    ...(el.pillarId === 'compliance' ? COMPLIANCE_RED_FLAGS : []),
    ...(el.pillarId === 'market' || el.id === 'f_value_pricing' ? MARKET_PRICING_RED_FLAGS : []),
    ...(el.pillarId === 'finance' ? FINANCE_RED_FLAGS : []),
  ];

  for (const rule of redFlagGroups) {
    if (rule.pattern.test(note)) {
      return {
        id: el.id,
        verdict: 'invalid',
        feedback: rule.reason,
      };
    }
  }

  if (GENERIC_ONLY_PATTERN.test(note) || note.length < 10) {
    return {
      id: el.id,
      verdict: 'needs_proof',
      feedback: `الوصف قصير أو عام جداً — ${PILLAR_PROOF_HINTS[el.pillarId]}`,
    };
  }

  const hasConcreteMarker = CONCRETE_PROOF_PATTERNS[el.pillarId].test(note);
  if (hasConcreteMarker && note.length >= 14) {
    return {
      id: el.id,
      verdict: 'valid',
      feedback: 'دليل واضح ومرتبط بواقع التنفيذ في السوق المحلي؛ يُحتسب هذا العنصر ضمن رصيد الاتزان.',
    };
  }

  if (note.length >= 38) {
    return {
      id: el.id,
      verdict: 'valid',
      feedback: 'تبرير مفصّل وعملي؛ يُنصح بتعزيزه بأرقام أو مستندات محددة عند المراجعة الدورية.',
    };
  }

  return {
    id: el.id,
    verdict: 'needs_proof',
    feedback: `التوجّه جيّد لكنه يحتاج تفصيلاً أوضح — ${PILLAR_PROOF_HINTS[el.pillarId]}`,
  };
}

const CORE_RISK_RULES: Array<{
  elementId: string;
  title: string;
  reason: string;
}> = [
  {
    elementId: 'c_licenses',
    title: 'بدء التشغيل قبل استيفاء التراخيص والسجل',
    reason: 'إطلاق النشاط الفعلي بدون سجل تجاري ورخصة بلدي/قطاعية يعرّض المشروع للمخالفات وإيقاف النشاط.',
  },
  {
    elementId: 'f_break_even',
    title: 'العمل بدون معرفة واضحة بنقطة التعادل',
    reason: 'عدم معرفة عدد العملاء أو الاشتراكات اللازمة لتغطية المصاريف الثابتة يؤدي لاستنزاف رأس المال بصمت.',
  },
  {
    elementId: 'm_willingness_pay',
    title: 'ضخ رأس المال قبل إثبات استعداد العميل للدفع',
    reason: 'الاعتماد على الإعجاب اللفظي بدل حجوزات أو عربون فعلي يرفع خطر بناء عرض لا يشتريه السوق.',
  },
  {
    elementId: 'f_cash_runway',
    title: 'غياب احتياطي سيولة للأشهر الأولى',
    reason: 'الأشهر الأولى غالباً أبطأ من التوقعات؛ وجود احتياطي لـ ٣–٦ أشهر يحمي القرارات من الاستعجال.',
  },
  {
    elementId: 'f_value_pricing',
    title: 'التنافس بخفض الأسعار بدل القيمة',
    reason: 'التسعير المنخفض لجذب العملاء يضعف الهامش ويجعل رفع السعر لاحقاً صعباً للغاية.',
  },
  {
    elementId: 'c_contracts',
    title: 'الالتزام مع مورّدين أو شركاء دون عقود مكتوبة',
    reason: 'توثيق شروط الإيجار والتوريد والتدريب يحفظ حقوقكِ ويمنع المفاجآت التشغيلية والمالية.',
  },
  {
    elementId: 'o_repeatable_cx',
    title: 'اعتماد جودة التجربة بالكامل على وجودكِ الشخصي',
    reason: 'توثيق إجراءات الخدمة مبكراً يضمن ثبات الجودة ويسمح بالتوسع لاحقاً بدون إرهاق.',
  },
];

export function runLocalMizanAudit(params: {
  projectName: string;
  checkedIds: string[];
  notes: Record<string, string>;
}): MizanAuditResult {
  const name = params.projectName.trim() || 'مشروعكِ';
  const itemReviews: Record<string, MizanItemReview> = {};
  const invalidIds: string[] = [];
  let validCount = 0;
  let needsProofCount = 0;

  for (const id of params.checkedIds) {
    const el = MIZAN_ELEMENTS[id];
    if (!el) continue;
    const rev = auditSingleElement(el, params.notes[id] ?? '');
    itemReviews[id] = rev;
    if (rev.verdict === 'invalid') invalidIds.push(id);
    else if (rev.verdict === 'valid') validCount += 1;
    else needsProofCount += 1;
  }

  const verifiedAnalysis = analyzeMizanBeta(name, params.checkedIds, invalidIds);
  const effectiveSet = new Set(params.checkedIds.filter((id) => !invalidIds.includes(id)));

  // Executive Title
  let executiveTitle = `التقرير التشخيصي لمشروع «${name}»`;
  if (invalidIds.length > 0) {
    executiveTitle = `تنبيه اتزان لمشروع «${name}»: ${invalidIds.length} عنصر يحتاج تصحيحاً قبل الاعتماد`;
  } else if (verifiedAnalysis.score >= 72) {
    executiveTitle = `جاهزية قوية ومتوازنة لمشروع «${name}» (${verifiedAnalysis.score}/100)`;
  } else if (verifiedAnalysis.weakestPillar) {
    executiveTitle = `تشخيص «${name}»: فجوة أولوية في ${verifiedAnalysis.weakestPillar.titleAr}`;
  }

  // Executive Paragraphs
  const executiveParagraphs: string[] = [];
  executiveParagraphs.push(
    `بناءً على الفحص المحلي لـ ${params.checkedIds.length} عنصراً محدداً في مشروع «${name}»، تم التحقّق من ${validCount} عنصر بأدلة ملموسة، بينما يحتاج ${needsProofCount} عنصر إلى توثيق أو أرقام أوضح${
      invalidIds.length > 0
        ? `، وتم استبعاد ${invalidIds.length} عنصر لوجود مؤشرات خطر أو تبرير غير دقيق في بيئة الأعمال المحلية`
        : ''
    }. درجة الاتزان الفعلية بعد التدقيق هي ${verifiedAnalysis.score} من 100 (${verifiedAnalysis.label}).`
  );

  if (verifiedAnalysis.strongestPillar && verifiedAnalysis.weakestPillar) {
    const strongPct = verifiedAnalysis.pillarScores[verifiedAnalysis.strongestPillar.id].pct;
    const weakPct = verifiedAnalysis.pillarScores[verifiedAnalysis.weakestPillar.id].pct;
    if (strongPct - weakPct >= 20) {
      executiveParagraphs.push(
        `نقطة القوة الأوضح حالياً في محور «${verifiedAnalysis.strongestPillar.titleAr}» بنسبة ${strongPct}%، في مقابل فجوة ملموسة في محور «${verifiedAnalysis.weakestPillar.titleAr}» (${weakPct}%). سدّ هذه الفجوة قبل رفع المصاريف الثابتة أو التوسع التسويقي يحمي توازن المشروع.`
      );
    } else {
      executiveParagraphs.push(
        `التوزيع بين المحاور الأربعة متقارب نسبياً، وهو مؤشر صحي على عدم إهمال جانب واحد بالكامل؛ الخطوة الأهم الآن هي تحويل العناصر التي «تحتاج إثباتاً» إلى أرقام ومستندات فعلية.`
      );
    }
  }

  // Risks (prioritize any invalid items first, then uncovered core risks)
  const risks: Array<{ title: string; reason: string }> = [];
  for (const invId of invalidIds) {
    const el = MIZAN_ELEMENTS[invId];
    const rev = itemReviews[invId];
    if (el && rev) {
      risks.push({
        title: `خلل في «${el.titleAr}»`,
        reason: rev.feedback,
      });
    }
    if (risks.length >= 3) break;
  }

  for (const rule of CORE_RISK_RULES) {
    if (risks.length >= 3) break;
    if (!effectiveSet.has(rule.elementId) && !invalidIds.includes(rule.elementId)) {
      risks.push({ title: rule.title, reason: rule.reason });
    }
  }

  // Next 3 prioritized practical actions
  const nextActions: string[] = [];
  if (invalidIds.length > 0) {
    const firstInv = MIZAN_ELEMENTS[invalidIds[0]];
    if (firstInv) {
      nextActions.push(
        `معالجة أو إلغاء تحديد «${firstInv.titleAr}» حتى يتم استيفاء متطلبه الحقيقي بشكل نظامي ومثبت.`
      );
    }
  }

  const firstNeedsProofId = params.checkedIds.find(
    (id) => itemReviews[id]?.verdict === 'needs_proof'
  );
  if (firstNeedsProofId && nextActions.length < 3) {
    const el = MIZAN_ELEMENTS[firstNeedsProofId];
    if (el) {
      nextActions.push(
        `توثيق دليل رقمي أو مستندي لعنصر «${el.titleAr}» (${PILLAR_PROOF_HINTS[el.pillarId]})`
      );
    }
  }

  // Fill remaining actions from weakest pillars' unchecked items
  const sortedPillars = [...MIZAN_PILLAR_ORDER].sort(
    (a, b) => verifiedAnalysis.pillarScores[a].pct - verifiedAnalysis.pillarScores[b].pct
  );
  for (const pid of sortedPillars) {
    for (const eid of MIZAN_PILLARS[pid].elementIds) {
      if (nextActions.length >= 3) break;
      if (!effectiveSet.has(eid) && !invalidIds.includes(eid)) {
        const el = MIZAN_ELEMENTS[eid];
        nextActions.push(
          `إغلاق عنصر «${el.titleAr}» في محور ${MIZAN_PILLARS[pid].titleAr}: ${el.hintAr}.`
        );
      }
    }
    if (nextActions.length >= 3) break;
  }

  return {
    reviewedAt: new Date().toISOString(),
    itemReviews,
    executiveTitle,
    executiveParagraphs,
    risks,
    nextActions,
  };
}
