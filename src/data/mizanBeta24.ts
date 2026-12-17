export type MizanPillarId = 'market' | 'finance' | 'compliance' | 'operations';

export interface MizanElement {
  id: string;
  number: number;
  pillarId: MizanPillarId;
  titleAr: string;
  hintAr: string;
}

export interface MizanPillar {
  id: MizanPillarId;
  titleAr: string;
  subtitleAr: string;
  color: string;
  elementIds: string[];
}

export const MIZAN_PILLAR_ORDER: MizanPillarId[] = [
  'market',
  'finance',
  'compliance',
  'operations',
];

export const MIZAN_PILLARS: Record<MizanPillarId, MizanPillar> = {
  market: {
    id: 'market',
    titleAr: 'السوق والعميل المحلي',
    subtitleAr: 'الطلب الحقيقي وسلوك المستهلك في السعودية والخليج',
    color: '#1e3a5f',
    elementIds: [
      'm_real_pain',
      'm_local_segment',
      'm_willingness_pay',
      'm_acquisition_cac',
      'm_local_diff',
      'm_retention_loop',
    ],
  },
  finance: {
    id: 'finance',
    titleAr: 'الجدوى المالية والتسعير',
    subtitleAr: 'الربحية، نقطة التعادل، وضبط التدفق النقدي',
    color: '#15614a',
    elementIds: [
      'f_revenue_model',
      'f_value_pricing',
      'f_fixed_costs',
      'f_variable_costs',
      'f_break_even',
      'f_cash_runway',
    ],
  },
  compliance: {
    id: 'compliance',
    titleAr: 'الامتثال والبيئة التنظيمية',
    subtitleAr: 'التراخيص المحلية، الزكاة، العقود، والملكية الفكرية',
    color: '#7c5318',
    elementIds: [
      'c_licenses',
      'c_zakat_vat',
      'c_labor_saudization',
      'c_ip_saip',
      'c_contracts',
      'c_gov_support',
    ],
  },
  operations: {
    id: 'operations',
    titleAr: 'الجاهزية التشغيلية والتقنية',
    subtitleAr: 'جودة التنفيذ، التوسّع، والأنظمة الرقمية',
    color: '#5b3e7c',
    elementIds: [
      'o_supply_chain',
      'o_repeatable_cx',
      'o_tech_stack',
      'o_scalability',
      'o_monthly_kpis',
      'o_agility',
    ],
  },
};

export const MIZAN_ELEMENTS: Record<string, MizanElement> = {
  // 1. السوق والعميل المحلي
  m_real_pain: {
    id: 'm_real_pain',
    number: 1,
    pillarId: 'market',
    titleAr: 'مشكلة حقيقية ومؤلمة للعميل',
    hintAr: 'حاجة فعلية يدفع العميل لحلّها، وليست مجرد فكرة لطيفة',
  },
  m_local_segment: {
    id: 'm_local_segment',
    number: 2,
    pillarId: 'market',
    titleAr: 'شريحة واضحة جغرافياً وسلوكياً',
    hintAr: 'تحديد دقيق للفئة والمدينة (مثل الرياض/جدة/الدمام) ونمط شرائها',
  },
  m_willingness_pay: {
    id: 'm_willingness_pay',
    number: 3,
    pillarId: 'market',
    titleAr: 'دليل استعداد حقيقي للدفع',
    hintAr: 'حجوزات مبدئية، عربون، قائمة انتظار، أو مبيعات تجريبية فعلية',
  },
  m_acquisition_cac: {
    id: 'm_acquisition_cac',
    number: 4,
    pillarId: 'market',
    titleAr: 'قنوات وصول وتكلفة استحواذ منطقية',
    hintAr: 'معرفة كيف يصل العميل إليكِ وكم تكلّفكِ كل عميلة جديدة',
  },
  m_local_diff: {
    id: 'm_local_diff',
    number: 5,
    pillarId: 'market',
    titleAr: 'تميّز واضح عن المنافسين المحليين',
    hintAr: 'سبب مقنع يجعل العميل يختاركِ بدلاً من البدائل الموجودة في السوق',
  },
  m_retention_loop: {
    id: 'm_retention_loop',
    number: 6,
    pillarId: 'market',
    titleAr: 'آلية للاحتفاظ وتكرار الشراء',
    hintAr: 'باقات، اشتراكات، أو تجربة تجعل العميلة تعود وتوصي بكِ',
  },

  // 2. الجدوى المالية والتسعير
  f_revenue_model: {
    id: 'f_revenue_model',
    number: 7,
    pillarId: 'finance',
    titleAr: 'نموذج إيراد واضح ومستدام',
    hintAr: 'كيف يدخل المال بشكل منتظم (اشتراكات، جلسات، باقات، أو مبيعات)',
  },
  f_value_pricing: {
    id: 'f_value_pricing',
    number: 8,
    pillarId: 'finance',
    titleAr: 'تسعير يحمي الهامش ويعكس القيمة',
    hintAr: 'سعر مدروس يغطي التكاليف ويحقق ربحاً دون الدخول في حرب أسعار',
  },
  f_fixed_costs: {
    id: 'f_fixed_costs',
    number: 9,
    pillarId: 'finance',
    titleAr: 'حصر دقيق للتكاليف الثابتة الشهرية',
    hintAr: 'الإيجار، الرواتب، الاشتراكات، والالتزامات التي تُدفع كل شهر',
  },
  f_variable_costs: {
    id: 'f_variable_costs',
    number: 10,
    pillarId: 'finance',
    titleAr: 'ضبط التكاليف المتغيرة لكل عميل',
    hintAr: 'تكلفة المواد، الدفع الإلكتروني، التوصيل، أو عمولة المدربين لكل حجز',
  },
  f_break_even: {
    id: 'f_break_even',
    number: 11,
    pillarId: 'finance',
    titleAr: 'معرفة واضحة بنقطة التعادل',
    hintAr: 'كم عميلة أو حجز شهرياً تحتاجين لتغطية مصاريفكِ بالكامل',
  },
  f_cash_runway: {
    id: 'f_cash_runway',
    number: 12,
    pillarId: 'finance',
    titleAr: 'احتياطي سيولة لـ ٣ إلى ٦ أشهر',
    hintAr: 'هامش أمان نقدي يحمي المشروع خلال الأشهر الأولى أو المواسم الهادئة',
  },

  // 3. الامتثال والبيئة التنظيمية
  c_licenses: {
    id: 'c_licenses',
    number: 13,
    pillarId: 'compliance',
    titleAr: 'وضوح التراخيص والسجل التجاري',
    hintAr: 'التأكد من متطلبات السجل التجاري، بلدي، أو التراخيص القطاعية قبل الالتزام',
  },
  c_zakat_vat: {
    id: 'c_zakat_vat',
    number: 14,
    pillarId: 'compliance',
    titleAr: 'مواءمة الزكاة والضريبة والفوترة الإلكترونية',
    hintAr: 'تجهيز نظام الفوترة الإلكترونية (فاتورة) ومعرفة التزامات الزكاة وVAT',
  },
  c_labor_saudization: {
    id: 'c_labor_saudization',
    number: 15,
    pillarId: 'compliance',
    titleAr: 'جاهزية الأنظمة العمالية والتوطين',
    hintAr: 'وضوح التزامات قوى، التأمينات، ونسب التوطين عند التوظيف',
  },
  c_ip_saip: {
    id: 'c_ip_saip',
    number: 16,
    pillarId: 'compliance',
    titleAr: 'حماية الاسم والعلامة التجارية (SAIP)',
    hintAr: 'فحص توفر الاسم التجاري وخطة تسجيل العلامة لدى الهيئة السعودية للملكية الفكرية',
  },
  c_contracts: {
    id: 'c_contracts',
    number: 17,
    pillarId: 'compliance',
    titleAr: 'عقود مكتوبة مع الشركاء والمورّدين',
    hintAr: 'حفظ الحقوق في عقود الإيجار، التوريد، المدربين، أو الشراكات',
  },
  c_gov_support: {
    id: 'c_gov_support',
    number: 18,
    pillarId: 'compliance',
    titleAr: 'الاستفادة من ممكنات وبرامج الدعم المحلية',
    hintAr: 'استكشاف مبادرات منشآت، بنك التنمية، أو حاضنات الأعمال المناسبة',
  },

  // 4. الجاهزية التشغيلية والتقنية
  o_supply_chain: {
    id: 'o_supply_chain',
    number: 19,
    pillarId: 'operations',
    titleAr: 'سلسلة إمداد ومورّدون موثوقون (مع بديل)',
    hintAr: 'توفر الأجهزة أو الخامات محلياً ووجود خطة بديلة عند التأخير',
  },
  o_repeatable_cx: {
    id: 'o_repeatable_cx',
    number: 20,
    pillarId: 'operations',
    titleAr: 'تجربة عميل متّسقة وقابلة للتكرار',
    hintAr: 'إجراءات واضحة تضمن نفس الجودة حتى دون وجودكِ الشخصي كل ساعة',
  },
  o_tech_stack: {
    id: 'o_tech_stack',
    number: 21,
    pillarId: 'operations',
    titleAr: 'أدوات تقنية مناسبة للحجم الحالي',
    hintAr: 'نظام حجز ودفع إلكتروني (مدى/Apple Pay) وإدارة عملاء بدون تعقيد مبكر',
  },
  o_scalability: {
    id: 'o_scalability',
    number: 22,
    pillarId: 'operations',
    titleAr: 'طاقة استيعابية قابلة للتوسّع السليم',
    hintAr: 'معرفة سقف الطاقة التشغيلية وكيف تتوسعين دون هبوط الجودة',
  },
  o_monthly_kpis: {
    id: 'o_monthly_kpis',
    number: 23,
    pillarId: 'operations',
    titleAr: 'مؤشرات أداء شهرية واضحة',
    hintAr: 'متابعة الإشغال، الإيراد، التجديد، والربح الصافي شهرياً بأرقام حقيقية',
  },
  o_agility: {
    id: 'o_agility',
    number: 24,
    pillarId: 'operations',
    titleAr: 'بساطة الهيكل وسرعة التعديل',
    hintAr: 'القدرة على تعديل الباقات أو الأوقات بسرعة بناءً على ملاحظات العملاء',
  },
};

export const ALL_MIZAN_ELEMENTS: MizanElement[] = MIZAN_PILLAR_ORDER.flatMap((pid) =>
  MIZAN_PILLARS[pid].elementIds.map((id) => MIZAN_ELEMENTS[id])
);

export interface MizanBetaAnalysis {
  score: number;
  label: string;
  tone: 'balanced' | 'caution' | 'fragile' | 'empty';
  pillarScores: Record<MizanPillarId, { checked: number; total: number; pct: number }>;
  weakestPillar: MizanPillar | null;
  strongestPillar: MizanPillar | null;
  nextPriorityItems: MizanElement[];
  summaryText: string;
}

export function analyzeMizanBeta(
  projectName: string,
  checkedIds: string[],
  invalidIds: string[] = []
): MizanBetaAnalysis {
  const invalidSet = new Set(invalidIds);
  const effectiveIds = checkedIds.filter((id) => !invalidSet.has(id));
  const checkedSet = new Set(effectiveIds);
  const pillarScores = {} as Record<MizanPillarId, { checked: number; total: number; pct: number }>;

  let sumPct = 0;
  let minPct = 101;
  let maxPct = -1;
  let weakestId: MizanPillarId | null = null;
  let strongestId: MizanPillarId | null = null;

  for (const pid of MIZAN_PILLAR_ORDER) {
    const ids = MIZAN_PILLARS[pid].elementIds;
    const checked = ids.filter((id) => checkedSet.has(id)).length;
    const pct = Math.round((checked / ids.length) * 100);
    pillarScores[pid] = { checked, total: ids.length, pct };
    sumPct += pct;
    if (pct < minPct) {
      minPct = pct;
      weakestId = pid;
    }
    if (pct > maxPct) {
      maxPct = pct;
      strongestId = pid;
    }
  }

  if (effectiveIds.length === 0) {
    const allRejected = checkedIds.length > 0 && invalidSet.size > 0;
    return {
      score: 0,
      label: allRejected ? 'أدلة غير كافية' : 'لم يبدأ التقييم',
      tone: allRejected ? 'fragile' : 'empty',
      pillarScores,
      weakestPillar: null,
      strongestPillar: null,
      nextPriorityItems: [
        MIZAN_ELEMENTS.m_real_pain,
        MIZAN_ELEMENTS.f_break_even,
        MIZAN_ELEMENTS.c_licenses,
      ],
      summaryText: allRejected
        ? `تم استبعاد العناصر التي رصد المدقّق المحلي أن أدلتها غير دقيقة أو غير كافية في «${projectName || 'مشروعكِ'}». راجعي الملاحظات وعدّلي الأدلة أو ألغِ تحديد العناصر غير الجاهزة بعد.`
        : `ابدئي باختيار العناصر المتوفرة فعلياً في «${projectName || 'مشروعكِ'}» من المحاور الأربعة واكتبي دليلكِ المختصر، ثم اضغطي «فحص الأدلة وإصدار التقرير (مجاني · 0 Tokens)».`,
    };
  }

  const avgPct = sumPct / MIZAN_PILLAR_ORDER.length;
  const spreadPenalty = Math.max(0, maxPct - minPct - 35) * 0.25;
  const score = Math.max(0, Math.min(100, Math.round(avgPct - spreadPenalty)));

  let label = 'متوازن وجاهز للنمو';
  let tone: MizanBetaAnalysis['tone'] = 'balanced';
  if (score < 45) {
    label = 'هشّ ويحتاج تأسيساً';
    tone = 'fragile';
  } else if (score < 72) {
    label = 'متوسط وفيه فجوة';
    tone = 'caution';
  }

  const weakestPillar = weakestId ? MIZAN_PILLARS[weakestId] : null;
  const strongestPillar = strongestId ? MIZAN_PILLARS[strongestId] : null;

  // Suggest next 3 unchecked items starting from the weakest pillar
  const sortedPillars = [...MIZAN_PILLAR_ORDER].sort(
    (a, b) => pillarScores[a].pct - pillarScores[b].pct
  );
  const nextPriorityItems: MizanElement[] = [];
  for (const pid of sortedPillars) {
    for (const eid of MIZAN_PILLARS[pid].elementIds) {
      if (!checkedSet.has(eid)) {
        nextPriorityItems.push(MIZAN_ELEMENTS[eid]);
        if (nextPriorityItems.length >= 3) break;
      }
    }
    if (nextPriorityItems.length >= 3) break;
  }

  const name = projectName.trim() || 'مشروعكِ';
  let summaryText = '';
  if (weakestPillar && strongestPillar && maxPct - minPct >= 30) {
    summaryText = `مشروع «${name}» يظهر تقدّماً جيداً في محور «${strongestPillar.titleAr}» (${pillarScores[strongestPillar.id].pct}%)، لكن هناك فجوة واضحة في «${weakestPillar.titleAr}» (${pillarScores[weakestPillar.id].pct}%). معالجة هذه الفجوة قبل التوسع تحمي المشروع من المفاجآت.`;
  } else if (score >= 72) {
    summaryText = `توازن مشروع «${name}» قوي ومتماسك عبر المحاور الأربعة (${effectiveIds.length}/24 عنصراً موثّقاً). المرحلة القادمة هي تثبيت الأرقام الشهرية والاستعداد للتوسع المنضبط.`;
  } else {
    summaryText = `مشروع «${name}» غطّى ${effectiveIds.length} من 24 عنصراً في مصفوفة ميزان. الأولوية الحالية هي إغلاق العناصر التأسيسية في السوق والجدوى والامتثال قبل رفع التكاليف الثابتة.`;
  }

  return {
    score,
    label,
    tone,
    pillarScores,
    weakestPillar,
    strongestPillar,
    nextPriorityItems,
    summaryText,
  };
}

export interface PricingTier {
  id: string;
  nameAr: string;
  badgeAr?: string;
  priceAr: string;
  cadenceAr: string;
  audienceAr: string;
  features: string[];
  highlighted?: boolean;
}

export const MIZAN_PRICING_TIERS: PricingTier[] = [
  {
    id: 'free',
    nameAr: 'الباقة المجانية',
    priceAr: '0 ر.س',
    cadenceAr: 'تجربة مفتوحة',
    audienceAr: 'لرواد الأعمال في مرحلة استكشاف الفكرة',
    features: [
      'إنشاء مشروع واحد داخل مصفوفة ميزان',
      'تقييم ذاتي لـ 12 عنصراً أساسياً مع ميزان التوازن',
      'ملخص أولويات مبدئي بدون تقرير ذكاء اصطناعي',
    ],
  },
  {
    id: 'per_project',
    nameAr: 'تقييم مشروع كامل',
    badgeAr: 'الأكثر ملاءمة للبداية',
    priceAr: '99 – 149 ر.س',
    cadenceAr: 'دفع لمرة واحدة لكل مشروع',
    audienceAr: 'لصاحبة المشروع قبل الإطلاق أو قبل استثمار رأس المال',
    highlighted: true,
    features: [
      'الوصول الكامل لـ 24 عنصراً مخصّصة للسوق السعودي والخليجي',
      'مراجعة تبرير كل Check بالذكاء الاصطناعي (صحيح / يحتاج إثبات / غير دقيق)',
      'توليد القصة المتوقعة وخارطة المخاطر والخطوات التالية',
      'تصدير تقرير PDF احترافي جاهز للشركاء أو المستثمرين',
    ],
  },
  {
    id: 'pro_consultant',
    nameAr: 'باقة المستشارين والحاضنات',
    badgeAr: 'الأعلى ربحية',
    priceAr: '299 – 499 ر.س',
    cadenceAr: 'شهرياً (أو خصم سنوي)',
    audienceAr: 'لمستشاري الأعمال، الحاضنات، المسرّعات، والمستثمرين الملائكيين',
    features: [
      'مشاريع وتقييمات غير محدودة للعملاء',
      'تقارير PDF مخصّصة بشعار المستشار أو الحاضنة (White-label)',
      'لوحة تحكم لمتابعة ومقارنة توازن عدة مشاريع في مكان واحد',
      'أولوية في التحديثات والمقارنات القطاعية المحلية',
    ],
  },
];
