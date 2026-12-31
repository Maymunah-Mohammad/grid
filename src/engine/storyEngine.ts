import { GRID_BOXES, GRID_BOX_ORDER, GRID_ITEMS } from '../data/grid27';
import type {
  AvoidItem,
  GridBoxId,
  GridItemId,
  NextStepItem,
  Project,
  ProjectAnalysis,
  ProjectStage,
} from '../types/project';

interface StageSpec {
  essential: GridItemId[];
  helpful: GridItemId[];
  premature: GridItemId[];
}

const STAGE_SPECS: Record<ProjectStage, StageSpec> = {
  idea: {
    essential: [
      'demand_validation',
      'mvp_pilot',
      'feasibility_breakeven',
      'goals',
      'barriers',
      'proposition_product',
      'revenue_model',
      'fixed_costs',
      'agility_low_complexity',
    ],
    helpful: [
      'values_beliefs',
      'category',
      'territory',
      'substitutes',
      'price',
      'competitive_advantage',
      'cash_reserves',
      'tech_automation',
    ],
    premature: [
      'brand_appeal',
      'volume',
      'capital_expenditure',
      'awareness',
      'legal_protection',
      'lag_complexity',
      'scalability',
      'team_execution',
    ],
  },
  below_be: {
    essential: [
      'goals',
      'barriers',
      'proposition_product',
      'customer_experience',
      'revenue_model',
      'price',
      'fixed_costs',
      'variable_costs',
      'acquisition',
      'retention',
      'cash_reserves',
      'agility_low_complexity',
      'metrics_kpis',
      'feasibility_breakeven',
    ],
    helpful: [
      'values_beliefs',
      'category',
      'territory',
      'substitutes',
      'volume',
      'bp_customers',
      'competitive_advantage',
      'tech_automation',
      'demand_validation',
      'mvp_pilot',
    ],
    premature: ['capital_expenditure', 'legal_protection', 'lag_complexity', 'scalability'],
  },
  above_be: {
    essential: [
      'goals',
      'proposition_product',
      'customer_experience',
      'revenue_model',
      'price',
      'fixed_costs',
      'variable_costs',
      'bp_regulators',
      'acquisition',
      'retention',
      'competitive_advantage',
      'cash_reserves',
      'tech_automation',
      'metrics_kpis',
    ],
    helpful: [
      'values_beliefs',
      'barriers',
      'category',
      'territory',
      'brand_appeal',
      'volume',
      'bp_customers',
      'bp_suppliers',
      'awareness',
      'legal_protection',
      'scalability',
      'agility_low_complexity',
      'team_execution',
      'feasibility_breakeven',
    ],
    premature: [],
  },
  scale: {
    essential: [
      'goals',
      'territory',
      'proposition_product',
      'brand_appeal',
      'customer_experience',
      'revenue_model',
      'price',
      'volume',
      'variable_costs',
      'bp_regulators',
      'awareness',
      'acquisition',
      'retention',
      'legal_protection',
      'competitive_advantage',
      'cash_reserves',
      'scalability',
      'team_execution',
      'tech_automation',
      'metrics_kpis',
    ],
    helpful: [
      'values_beliefs',
      'barriers',
      'category',
      'bp_customers',
      'bp_suppliers',
      'fixed_costs',
      'lag_complexity',
      'agility_low_complexity',
    ],
    premature: [],
  },
};

const QUICK_WHY: Partial<Record<GridItemId, string>> = {
  goals: 'لتثبيت المشكلة الحقيقية التي يدفع العميل لحلها',
  barriers: 'لإزالة العقبات التي تعطل إتمام الشراء',
  values_beliefs: 'لربط العرض بهوية العميل والخروج من مقارنة السعر',
  category: 'لتوضيح موقعك أمام المنافسين في ذهن العميل',
  territory: 'لتركيز الموارد على ساحة منافسة محددة',
  substitutes: 'لإثبات تفوّقك على الحلول اليدوية والبدائل',
  proposition_product: 'لضمان منتج أساسي يفي بوعده بجودة متسقة',
  brand_appeal: 'لبناء ثقة بصرية وسمعة ترفع قيمة العلامة',
  customer_experience: 'لمنع التسرّب وتحويل العملاء لسفراء للعلامة',
  revenue_model: 'لتثبيت طريقة واضحة ومستمرة لجني المال',
  price: 'لحماية هامش الربح والابتعاد عن حرق الأسعار',
  volume: 'لرفع عدد المبيعات لتغطية الالتزامات والنمو',
  bp_customers: 'لمنع تحكّم عميل واحد وضبط شروط التحصيل',
  bp_suppliers: 'لتأمين بدائل للموردين وقنوات البيع',
  bp_regulators: 'لتفادي أي مخاطر نظامية أو تعثّر في التراخيص',
  fixed_costs: 'لخفض نقطة التعادل وحماية السيولة الشهرية',
  variable_costs: 'للتأكد أن كل بيعة جديدة تضيف ربحاً حقيقياً',
  awareness: 'لملء قمع المبيعات بعملاء جدد باستمرار',
  acquisition: 'لتحويل الاهتمام إلى مبيعات متكررة بتكلفة منطقية',
  retention: 'لإغلاق الدلو المثقوب ومضاعفة قيمة العميل',
  legal_protection: 'لحماية العلامة والملكية الفكرية مع التوسّع',
  competitive_advantage: 'لبناء حصن يمنع المقلّدين من أكل أرباحك',
  lag_complexity: 'لخلق فارق زمني يبقي المنافسين خلفك',
  cash_reserves: 'لحماية المشروع من أي تذبذب نقدي مفاجئ',
  scalability: 'لتجهيز الأنظمة لمضاعفة الطلب دون انهيار الجودة',
  agility_low_complexity: 'للحفاظ على سرعة التعديل والتعلّم',
  team_execution: 'لتوزيع الأدوار وتوثيق التشغيل دون اعتماد كامل على شخص واحد',
  tech_automation: 'لتسهيل الحجز والدفع الإلكتروني وإدارة الطلبات بسلاسة',
  metrics_kpis: 'لمتابعة الإيراد والإشغال ونقطة التعادل بأرقام حقيقية شهرياً',
  demand_validation: 'للتأكد من استعداد العميل للدفع قبل الالتزام بمصاريف كبيرة',
  mvp_pilot: 'لاختبار المنتج أو الخدمة بتجربة محدودة منخفضة التكلفة واكتشاف الأخطاء مبكراً',
  feasibility_breakeven: 'لمعرفة رأس المال المطلوب وعدد المبيعات اللازم لتغطية التكاليف قبل التنفيذ',
};

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function analyzeProject(project: Project): ProjectAnalysis {
  // Exclude items explicitly marked "invalid" by Gemini AI from inflating the Star Plot & Balance Gauge!
  const aiReviews = project.aiReview?.itemReviews ?? {};
  const effectiveCheckedItems = project.checkedItems.filter(
    (id) => aiReviews[id]?.verdict !== 'invalid'
  );
  const checked = new Set<GridItemId>(effectiveCheckedItems);
  const spec = STAGE_SPECS[project.stage];
  const idealSet = new Set<GridItemId>([...spec.essential, ...spec.helpful]);

  // 1. Box scores (0..100)
  const boxScores = {} as Record<GridBoxId, number>;
  const idealBoxScores = {} as Record<GridBoxId, number>;

  for (const boxId of GRID_BOX_ORDER) {
    const ids = GRID_BOXES[boxId].itemIds;
    const count = ids.filter((id) => checked.has(id)).length;
    const idealCount = ids.filter((id) => idealSet.has(id)).length;
    boxScores[boxId] = Math.round((count / 3) * 100);
    idealBoxScores[boxId] = Math.round((idealCount / 3) * 100);
  }

  // Pillar averages (Desirability / Profitability / Longevity)
  const desirabilityAvg = Math.round(
    (boxScores.wants_needs + boxScores.rivalry + boxScores.offerings + boxScores.validation) / 4
  );
  const profitabilityAvg = Math.round(
    (boxScores.revenues + boxScores.bargaining_power + boxScores.costs) / 3
  );
  const longevityAvg = Math.round(
    (boxScores.customer_base + boxScores.imitability + boxScores.adaptability + boxScores.readiness) / 4
  );

  // 2. Balance Score (0..100)
  const essentialCovered = spec.essential.filter((id) => checked.has(id)).length;
  const essentialMissing = spec.essential.length - essentialCovered;
  const helpfulCovered = spec.helpful.filter((id) => checked.has(id)).length;
  const prematureChecked = spec.premature.filter((id) => checked.has(id));

  const essentialRatio = spec.essential.length > 0 ? essentialCovered / spec.essential.length : 1;
  const helpfulRatio = spec.helpful.length > 0 ? helpfulCovered / spec.helpful.length : 1;
  const disciplineRatio =
    spec.premature.length > 0
      ? (spec.premature.length - prematureChecked.length) / spec.premature.length
      : 1;

  // Smooth balance spread penalty (proportional, never a sudden cliff)
  const minPillar = Math.min(desirabilityAvg, profitabilityAvg, longevityAvg);
  const maxPillar = Math.max(desirabilityAvg, profitabilityAvg, longevityAvg);
  const spread = Math.max(0, maxPillar - minPillar - 35);
  const skewPenalty = project.stage !== 'idea' ? Math.min(8, Math.round(spread * 0.12)) : 0;

  let rawScore = Math.round(
    essentialRatio * 62 + disciplineRatio * 20 + helpfulRatio * 18 - skewPenalty
  );

  if (essentialMissing >= 5) rawScore = Math.min(rawScore, 42);
  else if (essentialMissing >= 3) rawScore = Math.min(rawScore, 64);

  const score = checked.size === 0 ? 0 : clamp(rawScore, 8, 100);

  let verdict: ProjectAnalysis['verdict'];
  let verdictLabel: string;
  if (checked.size === 0) {
    verdict = 'risk';
    verdictLabel = 'لم يبدأ التقييم';
  } else if (score >= 80 && prematureChecked.length === 0) {
    verdict = 'balanced';
    verdictLabel = 'متوازن وقوي';
  } else if (score >= 65) {
    verdict = 'good';
    verdictLabel = 'جيد';
  } else if (score >= 48) {
    verdict = 'medium';
    verdictLabel = 'وسط — يحتاج ضبط';
  } else if (score >= 30) {
    verdict = 'weak';
    verdictLabel = 'هشّ وغير متوازن';
  } else {
    verdict = 'risk';
    verdictLabel = 'خطر وتشتّت واضح';
  }

  // 3. Narrative Story ("وش المتوقع إنه يصير بناءً على اختياراتك؟")
  const name = project.name.trim() || 'مشروعك';
  const storyParagraphs: string[] = [];
  let storyTitle = `السيناريو المتوقع لمشروع «${name}»`;

  if (checked.size === 0) {
    storyTitle = `لم تختر أياً من الـ 33 نقطة بعد`;
    storyParagraphs.push(
      `اختر النقاط المتحققة حالياً في مشروع «${name}» لقياس توازنه وكتابة القصة المتوقعة لمسار المشروع وما يجب تجنّبه الآن.`
    );
  } else {
    // Paragraph 1: Desirability & Market Traction
    const hasCoreDemand = checked.has('goals') && checked.has('proposition_product');
    const hasMarketing = checked.has('awareness') || checked.has('acquisition');
    const missingDemandBasics = !checked.has('goals') || !checked.has('barriers');

    if (hasCoreDemand && hasMarketing) {
      storyParagraphs.push(
        `في البداية، من المتوقع أن يحقق مشروع «${name}» إقبالاً ومبيعات واضحة؛ لأنك انطلقت من هدف حقيقي لدى العميل وقدّمت منتجاً يلبّيه مع وجود حركة تسويق واستحواذ تجلب المهتمين.`
      );
    } else if (hasCoreDemand && !hasMarketing) {
      storyParagraphs.push(
        `يمتلك مشروع «${name}» أساساً قوياً في المنتج وفهم هدف العميل، لكن المتوقع في الفترة القادمة أن يظل النمو أبطأ من إمكانياته؛ لأن العملاء المحتملين لم يسمعوا بك بعد أو لم يتثبّت مسار استحواذ واضح يحوّلهم لمشترين.`
      );
    } else if (!hasCoreDemand && (checked.has('brand_appeal') || hasMarketing)) {
      storyParagraphs.push(
        `المشهد المتوقع في مشروع «${name}» هو حماس بصري أو زيارات أولية عبر التسويق، لكن سرعان ما ستلاحظ بطئاً في التحويل للشراء؛ لأن جوهر العرض أو أهداف العميل وعوائقه لم تُحسم بعمق كافٍ قبل الدفع بالتسويق.`
      );
    } else if (missingDemandBasics) {
      storyParagraphs.push(
        `في الوضع الحالي لمشروع «${name}»، التحدي الأول الذي سيواجهك هو صعوبة إقناع العميل بالشراء السريع؛ لأن فهم أهداف العميل أو إزالة عوائق الشراء ما زالا غير مكتملين.`
      );
    } else {
      storyParagraphs.push(
        `بدأ مشروع «${name}» بملامح مرغوبية جيدة لدى العميل، ومع استكمال تفاصيل التجربة والتموضع سيصبح قرار الشراء أسهل وأسرع.`
      );
    }

    // Paragraph 2: Profitability & Cashflow Ripple
    const hasPricingAndCosts =
      checked.has('price') && checked.has('fixed_costs') && checked.has('variable_costs');
    const weakProfit = profitabilityAvg < 40;

    if (desirabilityAvg >= 50 && weakProfit) {
      storyTitle = `إقبال جيد على «${name}»… لكنه مهدّد بنزيف مالي صامت`;
      storyParagraphs.push(
        `النقطة الحاسمة التي ستحدث مع زيادة الطلب هي «فخ المبيعات بلا ربح»: قد ترى طلبات تتزايد يومياً بينما يتآكل الكاش في الحساب البنكي؛ لأن معادلة التسعير وضبط التكاليف الثابتة والمتغيرة لم تُغلق بعد، ما يجعل كل توسّع يضاعف الضغط المالي بدل الأرباح.`
      );
    } else if (hasPricingAndCosts && checked.has('revenue_model')) {
      storyParagraphs.push(
        `على الجانب المالي، ضبطك لنموذج الإيراد والتسعير والتكاليف الثابتة والمتغيرة يمنح «${name}» هامش ربح صحياً ومحمياً، بحيث تترجم كل بيعة إضافية إلى أثر حقيقي في السيولة بدل تآكلها في المصاريف.`
      );
    } else if (!checked.has('fixed_costs') || !checked.has('cash_reserves')) {
      storyParagraphs.push(
        `مالياً، غياب ضبط التكاليف الثابتة أو الاحتياطي النقدي يجعل «${name}» حساساً لأي شهر مبيعات أبطأ من المعتاد؛ فأي التزام ثابت إضافي قد يضيّق مساحة المناورة بسرعة.`
      );
    }

    // Paragraph 3: Longevity, Retention, Imitability & Premature Spend
    if (checked.has('acquisition') && !checked.has('retention')) {
      storyParagraphs.push(
        `ومع مرور الأشهر، سيظهر أثر «الدلو المثقوب»: ستنفق جهداً ومالاً مستمراً لجلب عملاء جدد، لكن كثيراً منهم سيشترون مرة واحدة ثم يختفون لعدم وجود نظام احتفاظ وتجربة ما بعد البيع تعيدهم إليك.`
      );
    } else if (
      (project.stage === 'above_be' || project.stage === 'scale') &&
      !checked.has('competitive_advantage')
    ) {
      storyParagraphs.push(
        `على المدى المتوسط، نجاح «${name}» سيلفت أنظار المنافسين؛ وبغياب ميزة تنافسية يصعب تقليدها، قد يضغط الداخلون الجدد على أسعارك ويجبرونك على الدفاع عن حصتك السوقية بتكلفة أعلى.`
      );
    } else if (prematureChecked.length >= 2) {
      const names = prematureChecked
        .slice(0, 3)
        .map((id) => `«${GRID_ITEMS[id].titleAr}»`)
        .join(' و');
      storyTitle = `«${name}» ينفق طاقته مبكراً في نقاط بدري عليها`;
      storyParagraphs.push(
        `كما يظهر من اختياراتك أنك تنشغل مبكراً بنقاط مثل ${names} قبل أن تكتمل الأساسيات الأكثر إلحاحاً لمرحلتك؛ والنتيجة المتوقعة هي تشتّت الوقت والسيولة وتباطؤ الوصول للاستقرار.`
      );
    } else if (score >= 78) {
      storyTitle = `«${name}» يسير بتوازن ناضج وقابل للاستمرار`;
      storyParagraphs.push(
        `بالمجمل، الترابط المتوازن بين ما يريده العميل، وكيف يربح المشروع، وكيف يصمد مع الزمن يجعل «${name}» في مسار صحي يسمح لك بالخطوة التالية بثقة ومن دون هزّات مفاجئة.`
      );
    }
  }

  // 4. What to Avoid Right Now ("وش اللي يفترض أتجنبه حالياً؟")
  const avoidList: AvoidItem[] = [];

  if (!checked.has('retention') || !checked.has('customer_experience')) {
    avoidList.push({
      id: 'avoid_heavy_ads',
      title: 'تجنّب مضاعفة ميزانية الإعلانات المدفوعة الآن',
      reason: 'لأن تجربة العميل والاحتفاظ غير مكتملين بعد، فالإعلانات ستجلب عملاء يتسربون بسرعة وتحرق السيولة.',
    });
  }

  if (!checked.has('fixed_costs') || !checked.has('cash_reserves') || project.stage === 'below_be') {
    avoidList.push({
      id: 'avoid_fixed_commitments',
      title: 'تجنّب التوظيف الدائم أو التزامات إيجار وفروع ثابتة',
      reason: 'أي زيادة في المصاريف الثابتة الآن سترفع نقطة التعادل وتضيّق هامش الأمان النقدي؛ اعتمد على المرونة والمتعاونين عند الحاجة.',
    });
  }

  if (!checked.has('price') || !checked.has('variable_costs')) {
    avoidList.push({
      id: 'avoid_discounts',
      title: 'تجنّب الدخول في خصومات وعروض سعرية عشوائية',
      reason: 'الخصم قبل ضبط التسعير والتكلفة المتغيرة يعني زيادة الخسارة مع كل طلب وتدريب العميل على انتظار التخفيض.',
    });
  }

  if (project.stage === 'idea' || project.stage === 'below_be') {
    avoidList.push({
      id: 'avoid_premature_capex',
      title: 'تجنّب الإنفاق الرأسمالي الثقيل أو التوسّع لمنتجات وفروع إضافية',
      reason: 'تشتيت المشروع قبل تثبيت المنتج الأول وتجاوز نقطة التعادل يستنزف الوقت والكاش بلا عائد مضمون.',
    });
  }

  if (!checked.has('competitive_advantage') && (checked.has('category') || project.stage !== 'idea')) {
    avoidList.push({
      id: 'avoid_price_war_rivals',
      title: 'تجنّب تقليد المنافسين أو خوض منافسة على السعر فقط',
      reason: 'بدون ميزة تنافسية واضحة، المنافس الأكبر سيسبقك في كسر السعر؛ ركّز على زاوية اختلاف واضحة.',
    });
  }

  if (!checked.has('bp_customers') && !checked.has('bp_suppliers') && (project.stage === 'above_be' || project.stage === 'scale')) {
    avoidList.push({
      id: 'avoid_single_channel',
      title: 'تجنّب الاعتماد على قناة بيع واحدة أو عميل/مورد وحيد',
      reason: 'تغيّر خوارزمية إعلانية واحدة أو انسحاب عميل ضخم قد يهز إيراداتك فجأة.',
    });
  }

  if (avoidList.length < 2) {
    avoidList.push({
      id: 'avoid_bloat',
      title: 'تجنّب التعقيد وإضافة ميزات لا تخدم هدف العميل الأساسي',
      reason: 'الحفاظ على البساطة والمرونة يبقي مشروعك أسرع وأعلى ربحية مع النمو.',
    });
  }

  // 5. Quick Next Checks (Top 4 most impactful unchecked items — always prioritizing weakest pillar first!)
  const pillarScoreForItem = (id: GridItemId): number => {
    const row = GRID_BOXES[GRID_ITEMS[id].boxId].row;
    if (row === 'desirability') return desirabilityAvg;
    if (row === 'profitability') return profitabilityAvg;
    return longevityAvg;
  };

  const missingEssential = spec.essential
    .filter((id) => !checked.has(id))
    .sort((a, b) => pillarScoreForItem(a) - pillarScoreForItem(b));
  const missingHelpful = spec.helpful
    .filter((id) => !checked.has(id))
    .sort((a, b) => pillarScoreForItem(a) - pillarScoreForItem(b));
  const prioritized = [...missingEssential, ...missingHelpful].slice(0, 4);

  const nextSteps: NextStepItem[] = prioritized.map((itemId) => ({
    itemId,
    label: GRID_ITEMS[itemId].titleAr,
    whyShort: QUICK_WHY[itemId] ?? GRID_ITEMS[itemId].briefAr,
  }));

  return {
    score,
    verdict,
    verdictLabel,
    boxScores,
    idealBoxScores,
    storyTitle: project.aiReview?.storyTitle || storyTitle,
    storyParagraphs:
      project.aiReview && project.aiReview.storyParagraphs.length > 0
        ? project.aiReview.storyParagraphs
        : storyParagraphs,
    avoidList:
      project.aiReview && project.aiReview.avoidList.length > 0
        ? project.aiReview.avoidList
        : avoidList.slice(0, 4),
    nextSteps,
  };
}
