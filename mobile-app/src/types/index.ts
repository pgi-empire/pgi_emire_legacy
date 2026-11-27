export type UserRole = 'student' | 'company';

export interface UserProfile {
  id: string;
  email?: string;
  role: UserRole;
  full_name?: string;
  college?: string;
  company_name?: string;
  mobile_number?: string;
  degree?: string;
  age?: number;
  photo_url?: string;
  resume_url?: string;
  assessment_status?: 'locked' | 'failed' | 'eligible';
  qualified_domain?: string;
  round1_correct?: number;
  round1_total?: number;
  round1_breakdown?: Record<string, { correct: number; total: number }>;
  round2_correct?: number;
  round2_total?: number;
  resume_summary?: string;
  resume_skills?: string;
  resume_experience?: string;
  resume_projects?: string;
  employment_type?: string;
  employment_preference?: string;
  profile_strength?: number;
  experience_years?: number;
  salary_expectation?: string;
  placed?: boolean;
  is_placed?: boolean;
  placed_company_name?: string;
  company_confirmed_hire?: boolean;
  student_confirmed_hire?: boolean;
  free_domain?: string;
  free_test_used?: boolean;
  created_at?: string;
}

export interface Company {
  id: string;
  name: string;
  roles?: string[];
  sort_order?: number;
  has_openings?: boolean;
  logo_url?: string;
  application_fields?: string[];
}

export interface Drive {
  id: string;
  date_label: string;
  title: string;
  sort_order?: number;
  package_range?: string;
  salary_range?: string;
  company_name?: string;
  roles?: string[];
}

export interface Application {
  id: string;
  company_id: string;
  student_id: string;
  role?: string;
  answers?: Record<string, string>;
  created_at?: string;
  company_name?: string;
  logo_url?: string;
  student_name?: string;
  college?: string;
  degree?: string;
  assessment_status?: string;
  qualified_domain?: string;
  round1_correct?: number;
  round1_total?: number;
}

export interface AssessmentAttempt {
  id: string;
  student_id: string;
  domain: string;
  round1_score: number;
  round1_passed: boolean;
  round2_passed: boolean;
  overall_passed: boolean;
  violations: number;
  flagged: boolean;
  round1_correct?: number;
  round1_total?: number;
  round1_breakdown?: Record<string, { correct: number; total: number }>;
  round2_correct?: number;
  round2_total?: number;
  created_at: string;
}

export interface AssessmentAccess {
  allowed: boolean;
  needs_payment: boolean;
  free_test_used: boolean;
  price_paise: number;
  razorpay_key_id?: string;
}

export interface ChatMessage {
  id: string;
  company_id: string;
  student_id: string;
  sender_role: UserRole;
  body: string;
  created_at: string;
  status?: 'sending' | 'sent' | 'failed';
}

export interface Conversation {
  partner_id?: string;
  partner_name?: string;
  company_id?: string;
  company_name?: string;
  student_id?: string;
  student_name?: string;
  subtitle?: string;
  photo_url?: string;
  logo_url?: string;
  last_message?: string;
  last_message_at?: string;
  unread_count?: number;
}

export interface HallOfFameStudent {
  id: string;
  full_name: string;
  college: string;
  placed_company_name?: string;
  company_name?: string;
  qualified_domain?: string;
  degree?: string;
  photo_url?: string;
  placed_at?: string;
  is_placed?: boolean;
  round1_correct?: number;
  round1_total?: number;
  round2_correct?: number;
  round2_total?: number;
  package_lpa?: string;
  salary_expectation?: string;
  rank?: number;
}

export interface CandidateItem {
  id: string;
  full_name: string;
  college: string;
  degree?: string;
  age?: number;
  mobile_number?: string;
  email?: string;
  photo_url?: string;
  resume_url?: string;
  qualified_domain?: string;
  round1_correct?: number;
  round1_total?: number;
  round1_breakdown?: Record<string, { correct: number; total: number }>;
  round2_correct?: number;
  round2_total?: number;
  resume_skills?: string;
  resume_experience?: string;
  resume_projects?: string;
  resume_summary?: string;
  employment_type?: string;
  employment_preference?: string;
  profile_strength?: number;
  experience_years?: number;
  salary_expectation?: string;
  contact_unlocked?: boolean;
  is_shortlisted?: boolean;
  is_selected?: boolean;
  placed?: boolean;
}

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  timestamp: string;
  type: 'assessment' | 'shortlist' | 'message' | 'selection' | 'drive' | 'system';
  read: boolean;
  actionRoute?: string;
  actionParams?: any;
}

export interface TestStats {
  total_registered?: number;
  total_users?: number;
  attended_test?: number;
  passed_test?: number;
  placed_candidates?: number;
}

export interface MCQQuestion {
  q: string;
  options: string[];
  correct: number;
  area?: string;
}

export interface CodeProblem {
  title: string;
  difficulty: string;
  description: string;
  starterCode: string;
  testCases: { input: string; output: string }[];
}

export type DomainAccessStatus = 'free_available' | 'free_used' | 'unlocked' | 'locked' | 'hiring_closed';

export interface DomainAccessInfo {
  id: string;
  name: string;
  category: 'tech' | 'nontech';
  status: DomainAccessStatus;
  fee?: number;
  icon?: string;
  desc?: string;
  areas?: string[];
  hiring_active?: boolean;
  is_free_domain?: boolean;
}

export interface AssessmentAccessResponse {
  allowed?: boolean;
  free?: boolean;
  free_domain?: string | null;
  free_domain_available?: boolean;
  free_test_used?: boolean;
  fee: number;
  razorpay_key?: string;
  application_id?: string;
  domains: DomainAccessInfo[];
  domain_status?: Record<string, DomainAccessStatus>;
}

export interface AssessmentDomain {
  id: string;
  type: 'code' | 'scenario';
  name: string;
  icon: string;
  areas: string[];
  desc: string;
  mcqSets?: {
    loyalty: MCQQuestion[];
    practice?: MCQQuestion[];
  }[];
  codingChallenge?: CodeProblem;
  scenarioChallenge?: {
    title: string;
    description: string;
    prompt: string;
  };
}

export interface CompanyDomainsResponse {
  active_domains?: string[];
  domains?: string[] | { id: string; name?: string; active?: boolean }[];
  max_domains?: number;
  free_domains_limit?: number;
  price?: number;
  price_paise?: number;
  fee?: number;
  razorpay_key?: string;
  message?: string;
}

export interface CompanyDomainOrderResponse {
  order_id: string;
  amount: number;
  key?: string;
  currency?: string;
}

export interface DomainRequestPayload {
  name: string;
  note?: string;
  description?: string;
  roles?: string;
  roles_hiring?: string;
  requested_domain_name?: string;
}

export interface ConfigDomain {
  key: string;
  name: string;
  track: 'technical' | 'non_technical' | string;
  open_for_assessment: boolean;
  open_for_hiring: boolean;
  icon: string;
  desc: string;
  areas: string[];
}

export interface ConfigPrices {
  student_domain_unlock_inr: number;
  student_domain_unlock_paise: number;
  student_retest_inr: number;
  student_retest_paise: number;
  company_domain_inr: number;
  company_domain_paise: number;
  domain_unlock_price: number;
  retest_price: number;
  company_domain_price: number;
  currency: string;
}

export interface ConfigLimits {
  company_max_domains: number;
  student_free_domains: number;
  assessment_mcq_time_limit_sec: number;
  assessment_code_time_limit_sec: number;
  assessment_scenario_time_limit_sec: number;
  max_proctoring_violations: number;
}

export interface OptionItem {
  value: string;
  label: string;
  id?: string;
}

export interface AppConfig {
  prices: ConfigPrices;
  limits: ConfigLimits;
  company_max_domains: number;
  domains: ConfigDomain[];
  salary_expectations: OptionItem[];
  employment_types: OptionItem[];
  employment_preferences?: OptionItem[];
  application_statuses: string[];
  assessment_statuses: string[];
  profile_strength: {
    field_weights: Record<string, number>;
    minimum_lengths: Record<string, number>;
    formula_rules: Record<string, string>;
  };
  key_id?: string;
  razorpay_key_id?: string;
}

export interface PricingResponse {
  student_domain_unlock_inr: number;
  student_retest_inr: number;
  company_domain_inr: number;
  domain_unlock_price: number;
  domain_unlock_fee_paise: number;
  retest_price: number;
  retest_fee_paise: number;
  company_domain_price: number;
  company_domain_fee_paise: number;
  currency: string;
  key_id?: string;
  razorpay_key_id?: string;
}


