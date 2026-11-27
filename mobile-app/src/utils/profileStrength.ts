import { UserProfile } from '../types';

/**
 * Calculates candidate profile completeness score (0 - 100%) aligned with
 * the backend /api/app-config profile_strength specification:
 * - name: 10% (>= 2 chars)
 * - college: 10% (>= 3 chars)
 * - degree: 10% (>= 2 chars)
 * - mobile: 10% (>= 10 digits)
 * - age: 5% (>= 18)
 * - salary: 5% (selected)
 * - photo: 10% (valid photo URL, not placeholder/svg, >= 20 chars)
 * - summary: 15% (>= 25 chars)
 * - skills: 15% (>= 10 chars)
 * - projects / experience: 15% (both >= 15 chars: 15%, either >= 15 chars: 10%)
 */
export const calculateProfileStrength = (
  user: UserProfile | null | undefined,
  extraState?: {
    resumeSummary?: string;
    resumeSkills?: string;
    resumeProjects?: string;
    resumeExperience?: string;
    college?: string;
    degree?: string;
    age?: string | number;
    salaryExpectation?: string;
  }
): number => {
  // If the server has already computed profile_strength and no local draft state is provided, use it directly
  if (!extraState && typeof user?.profile_strength === 'number') {
    return Math.min(100, Math.max(0, user.profile_strength));
  }

  if (!user && !extraState) return 0;

  let score = 0;

  // 1. Basic Identity: Full Name (10%, min 2 chars)
  const name = user?.full_name?.trim() || '';
  if (name.length >= 2) {
    score += 10;
  }

  // 2. Academic: College (10%, min 3 chars)
  const college = (extraState?.college ?? user?.college ?? '').trim();
  if (college.length >= 3) {
    score += 10;
  }

  // 3. Academic: Degree (10%, min 2 chars)
  const degree = (extraState?.degree ?? user?.degree ?? '').trim();
  if (degree.length >= 2) {
    score += 10;
  }

  // 4. Contact: Mobile number (10%, min 10 chars)
  const mobile = (user?.mobile_number ?? '').replace(/\D/g, '');
  if (mobile.length >= 10) {
    score += 10;
  }

  // 5. Age (5%, >= 18)
  const rawAge = extraState?.age ?? user?.age;
  const ageNum = typeof rawAge === 'number' ? rawAge : parseInt(String(rawAge || ''), 10);
  if (!isNaN(ageNum) && ageNum >= 18) {
    score += 5;
  }

  // 6. Salary Expectation (5%, selected)
  const salary = (extraState?.salaryExpectation ?? user?.salary_expectation ?? '').trim();
  if (salary.length > 0) {
    score += 5;
  }

  // 7. Photo (10%, non-placeholder, non-svg, >= 20 chars)
  const photo = user?.photo_url?.trim() || '';
  if (photo.length >= 20 && !photo.includes('.svg') && !photo.includes('placeholder')) {
    score += 10;
  }

  // 8. Summary (15%, min 25 chars)
  const summary = (extraState?.resumeSummary ?? user?.resume_summary ?? '').trim();
  if (summary.length >= 25) {
    score += 15;
  }

  // 9. Skills (15%, min 10 chars)
  const skills = (extraState?.resumeSkills ?? user?.resume_skills ?? '').trim();
  if (skills.length >= 10) {
    score += 15;
  }

  // 10. Projects or Experience (15% if both >= 15, 10% if either >= 15)
  const projects = (extraState?.resumeProjects ?? user?.resume_projects ?? '').trim();
  const experience = (extraState?.resumeExperience ?? user?.resume_experience ?? '').trim();
  const hasProjects = projects.length >= 15;
  const hasExp = experience.length >= 15;
  if (hasProjects && hasExp) {
    score += 15;
  } else if (hasProjects || hasExp) {
    score += 10;
  }

  return Math.min(100, Math.max(0, score));
};
