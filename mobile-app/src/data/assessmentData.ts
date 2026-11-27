import { AssessmentDomain } from '../types';
import { configService } from '../services/configService';

/**
 * Maps a ConfigDomain from /api/app-config into the mobile AssessmentDomain structure.
 */
function mapConfigDomain(cd: any): AssessmentDomain {
  const isCode = cd.track === 'technical' && cd.key !== 'solar';
  return {
    id: cd.key,
    name: cd.name,
    type: isCode ? 'code' : 'scenario',
    icon: cd.icon,
    desc: cd.desc,
    areas: cd.areas || [],
  };
}

/**
 * Dynamic domain getters derived from central configService
 */
export function getAllDomains(): AssessmentDomain[] {
  return configService.getDomains().map(mapConfigDomain);
}

export function getTechDomains(): AssessmentDomain[] {
  return configService
    .getDomains()
    .filter((d) => d.track === 'technical')
    .map(mapConfigDomain);
}

export function getNonTechDomains(): AssessmentDomain[] {
  return configService
    .getDomains()
    .filter((d) => d.track !== 'technical')
    .map(mapConfigDomain);
}

// Initialized exports backed by configService
export const ALL_DOMAINS: AssessmentDomain[] = getAllDomains();
export const TECH_DOMAINS: AssessmentDomain[] = getTechDomains();
export const NONTECH_DOMAINS: AssessmentDomain[] = getNonTechDomains();

export const CATEGORIES = [
  {
    id: 'tech',
    name: 'Technical',
    icon: 'code-slash',
    desc: 'Software engineering, data science, cloud, cybersecurity, mobile, and solar — MCQ round plus hands-on technical challenge.',
    count: TECH_DOMAINS.length,
  },
  {
    id: 'nontech',
    name: 'Non-Technical',
    icon: 'people',
    desc: 'HR, marketing, sales, finance, operations, video editing, and quality inspection — MCQ round plus situational case analysis.',
    count: NONTECH_DOMAINS.length,
  },
];

export function getDomainById(id: string): AssessmentDomain | undefined {
  const all = getAllDomains();
  return all.find((d) => d.id === id);
}
