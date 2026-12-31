export type ProjectStage = 'idea' | 'below_be' | 'above_be' | 'scale';

export type GridRow = 'desirability' | 'profitability' | 'longevity';
export type GridCol = 'customer' | 'market' | 'organisation';

export type GridBoxId =
  | 'wants_needs'
  | 'rivalry'
  | 'offerings'
  | 'revenues'
  | 'bargaining_power'
  | 'costs'
  | 'customer_base'
  | 'imitability'
  | 'adaptability'
  | 'readiness'
  | 'validation';

export type GridItemId =
  // 1. Wants & Needs
  | 'values_beliefs'
  | 'goals'
  | 'barriers'
  // 2. Rivalry
  | 'category'
  | 'territory'
  | 'substitutes'
  // 3. Offerings
  | 'proposition_product'
  | 'brand_appeal'
  | 'customer_experience'
  // 4. Revenues
  | 'revenue_model'
  | 'price'
  | 'volume'
  // 5. Bargaining Power
  | 'bp_customers'
  | 'bp_suppliers'
  | 'bp_regulators'
  // 6. Costs
  | 'fixed_costs'
  | 'variable_costs'
  | 'capital_expenditure'
  // 7. Customer Base
  | 'awareness'
  | 'acquisition'
  | 'retention'
  // 8. Imitability
  | 'legal_protection'
  | 'competitive_advantage'
  | 'lag_complexity'
  // 9. Adaptability
  | 'cash_reserves'
  | 'scalability'
  | 'agility_low_complexity'
  // 10. Operations & Metrics (New Mizan Pillar)
  | 'team_execution'
  | 'tech_automation'
  | 'metrics_kpis'
  // 11. Validation & Feasibility Before Spending
  | 'demand_validation'
  | 'mvp_pilot'
  | 'feasibility_breakeven';

export interface GridItemDef {
  id: GridItemId;
  number: number; // 1..33
  boxId: GridBoxId;
  titleAr: string;
  bookTerm: string;
  briefAr: string;
}

export interface GridBoxDef {
  id: GridBoxId;
  number: number; // 1..11
  row: GridRow;
  col: GridCol;
  titleAr: string;
  shortAr: string;
  bookName: string;
  itemIds: [GridItemId, GridItemId, GridItemId];
}

export type CheckVerdict = 'valid' | 'needs_proof' | 'invalid';

export interface AiItemReview {
  verdict: CheckVerdict;
  feedback: string;
  suggestions?: string[];
}

export interface AiProjectReview {
  evaluatedAt: string;
  itemReviews: Partial<Record<GridItemId, AiItemReview>>;
  storyTitle: string;
  storyParagraphs: string[];
  avoidList: AvoidItem[];
}

export interface ToolFeedback {
  rating: 'positive' | 'negative';
  comment: string;
  submittedAt: string;
}

export interface Project {
  id: string;
  name: string;
  idea: string;
  stage: ProjectStage;
  checkedItems: GridItemId[];
  /** User's written justification for why they checked each point */
  reasons?: Partial<Record<GridItemId, string>>;
  /** Latest Gemini AI verification & tailored story */
  aiReview?: AiProjectReview | null;
  /** User's feedback on the Mizan tool after Gemini evaluation */
  toolFeedback?: ToolFeedback | null;
  createdAt: string;
}

export interface NextStepItem {
  itemId: GridItemId;
  label: string;
  whyShort: string;
}

export interface AvoidItem {
  id: string;
  title: string;
  reason: string;
}

export interface ProjectAnalysis {
  score: number; // 0..100
  verdict: 'balanced' | 'good' | 'medium' | 'weak' | 'risk';
  verdictLabel: string;
  boxScores: Record<GridBoxId, number>; // 0, 33, 67, 100
  idealBoxScores: Record<GridBoxId, number>;
  /** Coherent narrative story about what is expected to happen next */
  storyTitle: string;
  storyParagraphs: string[];
  /** What should be avoided right now based on current choices */
  avoidList: AvoidItem[];
  /** Quick next checks (3-4 most important right next steps) */
  nextSteps: NextStepItem[];
}
