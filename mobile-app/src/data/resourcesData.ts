export interface ResourceKit {
  id: string;
  category: 'tech' | 'assessment' | 'interview' | 'resume';
  title: string;
  badge: string;
  description: string;
  topics: string[];
  tips: string[];
  externalUrl?: string;
}

export const RESOURCE_KITS: ResourceKit[] = [
  {
    id: '1',
    category: 'tech',
    title: 'Python Full-Stack & Backend Mastery',
    badge: 'Core Tech',
    description:
      'Comprehensive guide to Python OOP principles, pytest suites, RESTful API design with Flask/FastAPI, and database integration.',
    topics: ['Data Structures & Complexity', 'FastAPI & Flask APIs', 'SQL & Supabase ORM', 'Asyncio & Concurrency'],
    tips: [
      'Write modular code with clear function signatures.',
      'Explain your time and space complexity before coding.',
      'Always test edge cases: null values, empty lists, and negative numbers.',
    ],
  },
  {
    id: '2',
    category: 'tech',
    title: 'Frontend & React Native Systems',
    badge: 'App Dev',
    description:
      'Master modern mobile development: Component lifecycle, state management, safe-area ergonomics, and cross-platform navigation.',
    topics: ['React Native Hooks & Memo', 'Navigation & Deep Linking', 'Offline Cache & Secure Store', 'Performance Optimization'],
    tips: [
      'Ensure 44px touch targets on all interactive elements.',
      'Use proper key extractors and flatlists for long lists.',
      'Implement loading states and optimistic updates for smooth UX.',
    ],
  },
  {
    id: '3',
    category: 'assessment',
    title: 'Aptitude & Technical MCQ Speed Drill',
    badge: 'PGI Standard',
    description:
      'High-yield question patterns for campus recruitment tests: quantitative analysis, logical reasoning, and core CS fundamentals.',
    topics: ['Probability & Permutations', 'Logical Deductions', 'Operating Systems & Networks', 'Database Normalization'],
    tips: [
      'Eliminate two incorrect options first to increase your probability.',
      'Spend at most 60 seconds per MCQ question during the exam.',
      'Keep scratch calculations clean to avoid arithmetic blunders.',
    ],
  },
  {
    id: '4',
    category: 'interview',
    title: 'HR & Behavioral Interview Playbook',
    badge: 'STAR Method',
    description:
      'Formulaic answers for leadership, conflict resolution, work ethic, and cultural fit questions asked by corporate interviewers.',
    topics: ['Situation, Task, Action, Result', 'Salary Negotiation', 'Strengths & Weaknesses', 'Company Research Prep'],
    tips: [
      'Quantify your impact: mention % efficiency increase or hours saved.',
      'Prepare 2 thoughtful questions to ask the interviewer at the end.',
      'Demonstrate enthusiasm for the company’s product mission.',
    ],
  },
  {
    id: '5',
    category: 'resume',
    title: 'High-Impact Placement Resume Kit',
    badge: 'ATS Approved',
    description:
      'Structure your academic credentials, technical projects, and internships to clear corporate Applicant Tracking Systems (ATS).',
    topics: ['Action Verb Phrasing', 'Project Metrics & Tech Stack', 'Single-Page Layout', 'GitHub & Portfolio Links'],
    tips: [
      'Use a clean single-column PDF layout.',
      'Begin bullet points with strong verbs (Architected, Deployed, Engineered).',
      'Keep contact details clear and professional.',
    ],
  },
  {
    id: '6',
    category: 'assessment',
    title: 'Coding Round Test-Case Engineering',
    badge: 'Live Round',
    description:
      'Strategies for passing all visible and hidden test cases during the live proctored coding challenge.',
    topics: ['Edge Case Identification', 'Boundary Value Testing', 'Recursion Depth Limits', 'String Manipulation Tricks'],
    tips: [
      'Read problem constraints carefully to pick O(N) over O(N^2).',
      'Handle zero, empty string, and maximum integer extremes.',
      'Keep code clean and structured with helpful variable names.',
    ],
  },
];
