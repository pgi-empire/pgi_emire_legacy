import AsyncStorage from '@react-native-async-storage/async-storage';
import { api, ApiError } from './api';
import { AppConfig, ConfigDomain, ConfigPrices, OptionItem, PricingResponse } from '../types';

const CONFIG_STORAGE_KEY = '@pgi_app_config';

/**
 * ============================================================================
 * MINIMAL OFFLINE FALLBACK CONFIGURATION
 * Single source of truth fallback matching docs/API_CONTRACT.md and docs/PAYMENTS_API.md
 * Used ONLY when device is offline or when the deployed backend does not provide /api/app-config.
 * ============================================================================
 */
export const OFFLINE_FALLBACK_CONFIG: AppConfig = {
  prices: {
    student_domain_unlock_inr: 99,
    student_domain_unlock_paise: 9900,
    student_retest_inr: 49,
    student_retest_paise: 4900,
    company_domain_inr: 1,
    company_domain_paise: 100,
    domain_unlock_price: 99,
    retest_price: 49,
    company_domain_price: 1,
    currency: 'INR',
  },
  limits: {
    company_max_domains: 13,
    student_free_domains: 1,
    assessment_mcq_time_limit_sec: 1500,
    assessment_code_time_limit_sec: 900,
    assessment_scenario_time_limit_sec: 480,
    max_proctoring_violations: 3,
  },
  company_max_domains: 13,
  domains: [
    {
      key: 'solar',
      name: 'Solar Engineering',
      track: 'technical',
      open_for_assessment: true,
      open_for_hiring: true,
      icon: 'SO',
      desc: 'EPC solar PV design, procurement, execution, commissioning, and QA/QC...',
      areas: [
        'PV System Design & Engineering',
        'Procurement & Equipment Selection',
        'EPC Execution & Project Management',
        'Testing, Commissioning & QA/QC',
      ],
    },
    {
      key: 'swe',
      name: 'Software Engineering',
      track: 'technical',
      open_for_assessment: false,
      open_for_hiring: false,
      icon: 'SE',
      desc: 'Full-stack development, algorithms, system architecture, and application design...',
      areas: ['Data Structures', 'Algorithms & Complexity', 'OOP & Design Patterns', 'Web & APIs'],
    },
    {
      key: 'ds',
      name: 'Data Science & AI',
      track: 'technical',
      open_for_assessment: false,
      open_for_hiring: false,
      icon: 'DS',
      desc: 'Machine learning, statistical analysis, Python processing, and neural networks...',
      areas: [
        'Statistics & Probability',
        'Machine Learning Basics',
        'Data Processing with Python',
        'Neural Networks & Deep Learning',
      ],
    },
    {
      key: 'cloud',
      name: 'Cloud Computing',
      track: 'technical',
      open_for_assessment: false,
      open_for_hiring: false,
      icon: 'CC',
      desc: 'AWS/Azure infrastructure, DevOps pipelines, containerization, and networking...',
      areas: ['Cloud Service Models', 'Networking Fundamentals', 'Storage & Databases', 'Cloud Security'],
    },
    {
      key: 'cyber',
      name: 'Cybersecurity',
      track: 'technical',
      open_for_assessment: false,
      open_for_hiring: false,
      icon: 'CY',
      desc: 'Threat detection, network defense, ethical hacking, and secure system design...',
      areas: ['Authentication & Access Control', 'Threats & Attacks', 'Cryptography Basics', 'Application Security'],
    },
    {
      key: 'mobile',
      name: 'Mobile App Development',
      track: 'technical',
      open_for_assessment: false,
      open_for_hiring: false,
      icon: 'MA',
      desc: 'Native and cross-platform apps for Android & iOS, UI performance, and app architecture...',
      areas: ['Android & iOS Fundamentals', 'Mobile UI/UX', 'App Lifecycle & Performance', 'APIs & Local Storage'],
    },
    {
      key: 'hr',
      name: 'HR & Talent Acquisition',
      track: 'non_technical',
      open_for_assessment: true,
      open_for_hiring: true,
      icon: 'HR',
      desc: 'Recruitment, onboarding, employee relations, and talent management fundamentals...',
      areas: [
        'Recruitment & Onboarding',
        'Employee Engagement & Relations',
        'Performance Management',
        'HR Policy & Compliance',
      ],
    },
    {
      key: 'quality_inspection',
      name: 'Quality Inspection',
      track: 'non_technical',
      open_for_assessment: true,
      open_for_hiring: true,
      icon: 'QI',
      desc: 'Quality control, incoming inspection, sampling standards, defect analysis, and QA documentation...',
      areas: ['Inspection Standards', 'Sampling Plans', 'Defect Categorization', 'Quality Documentation'],
    },
    {
      key: 'marketing',
      name: 'Marketing & Brand Management',
      track: 'non_technical',
      open_for_assessment: true,
      open_for_hiring: true,
      icon: 'MK',
      desc: 'Brand strategy, digital marketing, campaigns, and customer engagement...',
      areas: [
        'Marketing Fundamentals',
        'Digital Marketing & SEO',
        'Marketing Metrics & Analytics',
        'Content & Brand Strategy',
      ],
    },
    {
      key: 'sales',
      name: 'Sales & Business Development',
      track: 'non_technical',
      open_for_assessment: true,
      open_for_hiring: true,
      icon: 'SA',
      desc: 'Lead generation, negotiation, client relationships, and closing deals...',
      areas: [
        'Sales Process & Pipeline',
        'Prospecting & Lead Generation',
        'Negotiation & Closing',
        'Sales Metrics & CRM',
      ],
    },
    {
      key: 'finance',
      name: 'Finance & Accounting',
      track: 'non_technical',
      open_for_assessment: true,
      open_for_hiring: true,
      icon: 'FN',
      desc: 'Financial statements, bookkeeping, budgeting, and analysis fundamentals...',
      areas: [
        'Financial Statements',
        'Accounting Principles',
        'Financial Ratios & Analysis',
        'Budgeting & Corporate Finance',
      ],
    },
    {
      key: 'ops',
      name: 'Operations & Supply Chain',
      track: 'non_technical',
      open_for_assessment: true,
      open_for_hiring: true,
      icon: 'OP',
      desc: 'Logistics, process efficiency, inventory management, and vendor coordination...',
      areas: [
        'Inventory & Demand Planning',
        'Process Improvement',
        'Logistics & Distribution',
        'Quality & Supply Chain Metrics',
      ],
    },
    {
      key: 'video',
      name: 'Video Editing',
      track: 'non_technical',
      open_for_assessment: true,
      open_for_hiring: true,
      icon: 'VE',
      desc: 'Cutting, color grading, audio mixing, motion graphics, and delivery workflows for professional video editors...',
      areas: ['Editing Fundamentals & Workflow', 'Software & Tools', 'Color Grading & Audio', 'Motion & Delivery'],
    },
  ],
  salary_expectations: [
    { value: '1-3 LPA', label: '1-3 LPA (Entry Level Trainee)' },
    { value: '3-5 LPA', label: '3-5 LPA (Junior Associate)' },
    { value: '5-8 LPA', label: '5-8 LPA (Core Engineering)' },
    { value: '8+ LPA', label: '8+ LPA (Premium R&D)' },
  ],
  employment_types: [
    { value: 'Fresher', label: 'Fresher' },
    { value: 'Experienced', label: 'Experienced' },
  ],
  employment_preferences: [
    { value: 'Full-Time', label: 'Full-Time' },
    { value: 'Internship', label: 'Internship' },
    { value: 'Apprenticeship', label: 'Apprenticeship' },
  ],
  application_statuses: ['applied', 'reviewed', 'shortlisted', 'selected', 'rejected'],
  assessment_statuses: ['eligible', 'failed', 'null'],
  profile_strength: {
    field_weights: {
      name: 10,
      college: 10,
      degree: 10,
      mobile: 10,
      age: 5,
      salary: 5,
      photo: 10,
      summary: 15,
      skills: 15,
      projects_or_experience: 15,
    },
    minimum_lengths: {
      name: 2,
      college: 3,
      degree: 2,
      mobile: 10,
      age: 18,
      summary: 25,
      skills: 10,
      projects: 15,
      experience: 15,
    },
    formula_rules: {
      projects_experience_rule:
        'projects >= 15 and experience >= 15 awards 15%; either projects >= 15 or experience >= 15 awards 10%',
      photo_rule: 'Non-placeholder, non-SVG URL > 20 chars awards 10%',
    },
  },
  key_id: '',
  razorpay_key_id: '',
};

// In-memory session cache
let _cachedConfig: AppConfig = OFFLINE_FALLBACK_CONFIG;
let _hasFetched = false;

export const configService = {
  /**
   * Initializes or refreshes application configuration from /api/app-config.
   * Caches for the entire app session and persists to AsyncStorage.
   */
  async fetchConfig(forceRefresh = false): Promise<AppConfig> {
    if (_hasFetched && !forceRefresh) {
      return _cachedConfig;
    }

    // 1. Try reading from AsyncStorage cold cache first
    try {
      const stored = await AsyncStorage.getItem(CONFIG_STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed && Array.isArray(parsed.domains)) {
          _cachedConfig = { ...OFFLINE_FALLBACK_CONFIG, ...parsed };
        }
      }
    } catch (e) {
      // Ignore cache parse error
    }

    // 2. Fetch live config from server
    try {
      const serverConfig = await api.get<AppConfig>('/api/app-config');
      if (serverConfig && Array.isArray(serverConfig.domains)) {
        _cachedConfig = {
          ...OFFLINE_FALLBACK_CONFIG,
          ...serverConfig,
          prices: { ...OFFLINE_FALLBACK_CONFIG.prices, ...(serverConfig.prices || {}) },
          limits: { ...OFFLINE_FALLBACK_CONFIG.limits, ...(serverConfig.limits || {}) },
        };
        _hasFetched = true;
        await AsyncStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(_cachedConfig));
        return _cachedConfig;
      }
    } catch (err: any) {
      // If /api/app-config 404s, also try fetching /api/pricing
      try {
        const pricing = await api.get<PricingResponse>('/api/pricing');
        if (pricing) {
          _cachedConfig.prices = {
            ..._cachedConfig.prices,
            student_domain_unlock_inr: pricing.domain_unlock_price ?? pricing.student_domain_unlock_inr ?? 99,
            student_retest_inr: pricing.retest_price ?? pricing.student_retest_inr ?? 49,
            company_domain_inr: pricing.company_domain_price ?? pricing.company_domain_inr ?? 1,
            domain_unlock_price: pricing.domain_unlock_price ?? 99,
            retest_price: pricing.retest_price ?? 49,
            company_domain_price: pricing.company_domain_price ?? 1,
            currency: pricing.currency || 'INR',
          };
          if (pricing.key_id || pricing.razorpay_key_id) {
            _cachedConfig.key_id = pricing.key_id || pricing.razorpay_key_id;
            _cachedConfig.razorpay_key_id = _cachedConfig.key_id;
          }
        }
      } catch {
        // Fall back to offline configuration
      }
    }

    _hasFetched = true;
    return _cachedConfig;
  },

  /**
   * Synchronous getter for currently cached config (guaranteed non-null)
   */
  getConfig(): AppConfig {
    return _cachedConfig;
  },

  /**
   * Returns list of all domains from config (technical and non-technical)
   */
  getDomains(): ConfigDomain[] {
    return _cachedConfig.domains && _cachedConfig.domains.length > 0
      ? _cachedConfig.domains
      : OFFLINE_FALLBACK_CONFIG.domains;
  },

  /**
   * Returns active system pricing
   */
  getPrices(): ConfigPrices {
    return _cachedConfig.prices || OFFLINE_FALLBACK_CONFIG.prices;
  },

  /**
   * Returns maximum allowed active domains for companies (allows all available domains, up to 13)
   */
  getCompanyMaxDomains(): number {
    return (
      _cachedConfig.domains?.length ||
      _cachedConfig.company_max_domains ||
      13
    );
  },

  /**
   * Returns number of free domains for students (strictly 1)
   */
  getStudentFreeDomains(): number {
    return _cachedConfig.limits?.student_free_domains || 1;
  },

  /**
   * Returns shared salary expectation options
   */
  getSalaryOptions(): OptionItem[] {
    return _cachedConfig.salary_expectations || OFFLINE_FALLBACK_CONFIG.salary_expectations;
  },

  /**
   * Returns employment types (Fresher, Experienced)
   */
  getEmploymentTypes(): OptionItem[] {
    return _cachedConfig.employment_types || OFFLINE_FALLBACK_CONFIG.employment_types;
  },

  /**
   * Returns employment preferences (Full-Time, Internship, Apprenticeship)
   */
  getEmploymentPreferences(): OptionItem[] {
    return _cachedConfig.employment_preferences || OFFLINE_FALLBACK_CONFIG.employment_preferences!;
  },

  /**
   * Returns minimum validation lengths for candidate profile
   */
  getProfileMinimumLengths(): Record<string, number> {
    return (
      _cachedConfig.profile_strength?.minimum_lengths ||
      OFFLINE_FALLBACK_CONFIG.profile_strength.minimum_lengths
    );
  },

  /**
   * Checks whether a domain is open for assessment.
   * Technical track domains are closed for assessment and hiring on the backend except Solar Engineering ('solar').
   */
  isDomainOpenForAssessment(domainKey: string): boolean {
    const d = this.getDomains().find((item) => item.key === domainKey);
    if (d && d.track === 'technical' && d.key !== 'solar') {
      return false;
    }
    return d ? d.open_for_assessment !== false : true;
  },

  /**
   * Checks whether a domain is open for hiring.
   * Technical track domains are closed for assessment and hiring on the backend except Solar Engineering ('solar').
   */
  isDomainOpenForHiring(domainKey: string): boolean {
    const d = this.getDomains().find((item) => item.key === domainKey);
    if (d && d.track === 'technical' && d.key !== 'solar') {
      return false;
    }
    return d ? d.open_for_hiring !== false : true;
  },
};
