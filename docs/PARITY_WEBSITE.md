# PGI Placement Portal — Website Feature & Parity Inventory

This document is a comprehensive, read-only audit of the Plant Green Inertia (PGI) Placement Portal web application. It specifies navigation structures, UI actions, displayed metadata, backend endpoints, business rules, static content, and access policies to serve as the definitive benchmark for mobile parity.

---

## 1. Role: Shared & Authentication (`login.html`, `index.html`)

Login > Role Switcher | Segmented toggle between Student and Company views | Client-side tab toggle | "Student" / "Company"
Login > Student Login Form | Email, password, remember me, and sign-in button | POST /api/auth/student/login | "Sign in to Student Portal"
Login > Student Form Validation | Requires email and min 6-character password | Client & Server 422 | "Password must be at least 6 characters."
Login > Student Signup Trigger | Opens student registration dialog | Client-side modal open | "Don't have an account? Sign up"
Login > Student Signup Form | Full name, email, college, password fields | POST /api/auth/student/signup | "Create your student account"
Login > Forgot Password Trigger | Opens two-step password recovery modal | Client-side modal open | "Forgot password?"
Login > Forgot Password Step 1 | Sends verification code / OTP to registered email | POST /api/auth/forgot-password | "Reset Password"
Login > Forgot Password Step 2 | Submits email, received verification OTP, and new password | POST /api/auth/reset-password | "Update Password"
Login > Company Login Form | Work email, password, and sign-in button | POST /api/auth/company/login | "Company Portal Login"
Login > Company Request Access | Opens corporate onboarding application form | Client-side modal open | "Request Hiring Access"
Login > Company Access Form | Company name, HR name, work email, phone, website, roles hiring | POST /api/company/request-access | "Submit Access Request"
Login > Terms & Privacy Link | Opens terms of service and data policy modal | Client-side modal open | "Terms of Service" / "Privacy Policy"
Login > Placement Help Desk | Surfaces toast with telephone contact | Client-side toast | "Placement Cell Help Desk: +91 44 2827 9100"
Login > Token Storage | Stores JWT session token and profile in browser session | sessionStorage | key: `grove_token`, `grove_profile`

---

## 2. Role: Student

### A. Main Dashboard (`dashboard.html`)
Dashboard > Sidebar Item 1 | Navigation link to student dashboard view | Internal view switch (`#dashboard`) | "Dashboard"
Dashboard > Sidebar Item 2 | Navigation link to tie-up corporate directory with count badge | Internal view switch (`#companies`) | "Tie-up Companies" (Badge: "49")
Dashboard > Sidebar Item 3 | External navigation link to assessment engine | technical-assessment.html | "Assessment"
Dashboard > Sidebar Item 4 | Navigation link to profile and resume builder with completion badge | Internal view switch (`#profile`) | "Profile & Resume" (Badge: "✓")
Dashboard > Sidebar Item 5 | Navigation link to interview preparation resources | Internal view switch (`#resources`) | "Resources & Tips"
Dashboard > Sidebar Bottom 1 | Help desk modal popup with email and phone guidance | Client-side modal trigger | "Help & Support"
Dashboard > Sidebar Bottom 2 | Clears session token and redirects to login | Client-side session purge | "Sign Out"
Dashboard > Top Bar Header | Student welcome text, current date, application ID pill | GET /api/student/me | "Welcome back, {full_name}!"
Dashboard > Application ID Badge | Read-only unique candidate identifier formatted as `PGI-APP-{ID}` | GET /api/student/me | e.g. "PGI-APP-4CA6ED48"
Dashboard > Notification Bell | Toggle drawer showing application alerts and assessment notifications | Client-side drawer | "Recent Alerts" (Badge count)
Dashboard > Assessment Status Card | Shows eligibility, domain, and scorecard link | GET /api/student/me | "Eligible" / "Verification In Progress" / "Assessment Required"
Dashboard > Assessment Report Button | Opens detailed performance scorecard modal or navigates to report | report.html / modalAssessmentReport | "View Performance Report"
Dashboard > Retest Action Pill | Displayed when student has attempted assessment and requires retest | technical-assessment.html | "Retake (₹49) →"
Dashboard > Hall of Fame Carousel | Card carousel showing students recently placed at partner firms | GET /api/hall-of-fame | "Hall of Fame" / "View All Placements"
Dashboard > Corporate Partners Count | Metric display of tied-up firms and active recruitment drives | GET /api/dashboard/companies | "49 Corporate Partners" / "12 Active Drives"
Dashboard > Applications Tracker | Summarizes active student applications and interview shortlists | GET /api/student/applications | "Active Applications Tracker"
Dashboard > Drive Filter Pills | Categorical filtering of company drives | Client-side filter | "All Partners (49)", "Currently Hiring (40)", "Eligible for My Profile", "Tech & IT"
Dashboard > Company Drive Card | Logo, firm name, role title, location, CTC range, eligibility chip | GET /api/dashboard/companies | "Apply Now" / "View Details"
Dashboard > Company Details Modal | Comprehensive corporate profile, roles, requirements, CTC breakdown | Client-side modal (`modalRealCompany`) | "Corporate Partner Directory"
Dashboard > Apply Drive Button | Submits candidate profile to company opening | POST /api/student/apply | "Confirm Application"
Dashboard > WhatsApp Community Banner | External invitation link to placement announcement channel | https://chat.whatsapp.com/... | "Notify WhatsApp"

### B. Profile & Resume (`profile-resume.html` & `#profile`)
Profile > Avatar Uploader | Uploads student photo, resizes to max 512px WebP format | POST /api/student/upload-photo | "Upload Photo"
Profile > Full Name Field | Candidate's legal name (min 2 chars required) | PUT /api/student/profile | id: `pf-input-name`
Profile > Email Field | Registered academic / personal email address (read-only) | GET /api/student/me | id: `pf-input-email`
Profile > Mobile Number Field | 10-digit Indian mobile number validation | PUT /api/student/profile | id: `pf-input-mobile`
Profile > College / University | Affiliated institution name (min 3 chars required) | PUT /api/student/profile | id: `pf-input-college`
Profile > Degree & Branch | Academic program and specialization | PUT /api/student/profile | id: `pf-input-degree`
Profile > Age Field | Candidate age in years (validation: min 18 years) | PUT /api/student/profile | id: `pf-input-age`
Profile > Salary Expectation | Dropdown of compensation tiers | PUT /api/student/profile | "₹3.5 - 6.0 LPA", "₹6.0 - 10.0 LPA", "> ₹10.0 LPA"
Profile > Employment Preference | Job type selector | PUT /api/student/profile | "Full-Time", "Internship", "Apprenticeship"
Profile > Profile Strength Meter | Radial progress ring and score calculated dynamically | Client-side formula | "100% Profile Strength — Excellent!"
Profile > Resume File Uploader | PDF / DOCX file upload to storage | POST /api/student/upload-resume | "Upload Resume (PDF/DOCX)"
Profile > Professional Summary | Textarea for career objective and background (min 25 chars) | PUT /api/student/profile | id: `pf-input-summary`
Profile > Technical Skills Tags | Comma-separated or tag-based skill tokens (min 10 chars) | PUT /api/student/profile | id: `pf-input-skills`
Profile > Work Experience Details | Textarea detailing internships or prior roles | PUT /api/student/profile | id: `pf-input-experience`
Profile > Key Projects Details | Textarea describing academic / open-source projects (min 15 chars) | PUT /api/student/profile | id: `pf-input-projects`
Profile > Save Profile Button | Persists all profile and resume fields to database | PUT /api/student/profile | "Save Profile Changes"

### C. Technical Assessment Engine (`technical-assessment.html`)
Assessment > Camera Pre-Check | MediaDevices stream check enforcing proctored webcam input | Browser WebRTC | "Camera Access Required" / "Allow Camera"
Assessment > Demo Mode Bypass | Permits local practice without webcam enforcement | Client-side override | "Continue in Demo Mode (Test Without Camera) →"
Assessment > Track Selector | Split view: Technical Specializations vs Business & Operations | Internal screen switch | `screen-category` ("Technical", "Business")
Assessment > Domain Card Grid | Renders 13 assessment domain cards with live access state | GET /api/student/assessment/access | `screen-domains`
Assessment > Free Test Allocation | Highlights first test as free or shows already claimed free domain | GET /api/student/assessment/access | "Free (Choose 1st test)" / "Free Domain"
Assessment > Locked Domain Modal | Dialog requesting ₹99 unlock payment for non-free domains | POST /api/student/assessment/create-order | "Unlock Assessment" / "Pay ₹99 & Unlock"
Assessment > Retest Payment Modal | Dialog requesting ₹49 retest fee to retake an attempted domain | POST /api/student/assessment/create-order | "Retest Fee Required" / "Pay ₹49 & Continue"
Assessment > Test Instructions | Syllabus breakdown, question count, marking rules, proctoring warning | Internal screen switch | `screen-intro` ("Get ready")
Assessment > Fullscreen Lock | Enforces browser fullscreen mode before starting test timer | HTML5 Fullscreen API | "Enter Fullscreen & Begin →"
Assessment > MCQ Test Screen | 50 multiple choice questions, 25-minute countdown timer | GET /api/student/assessment/questions | `screen-mcq`
Assessment > Question Palette | Numbered grid showing Answered, Marked for Review, Unvisited questions | Client-side navigation | 1 through 50
Assessment > Option Selectors | Single-choice radio options for question answers | Client-side state | Options A, B, C, D
Assessment > Mark for Review Button | Tags current question for later review without clearing selection | Client-side flag | "Mark for Review"
Assessment > Clear Choice Button | Unselects currently chosen option | Client-side clear | "Clear Choice"
Assessment > Round 1 Submit Button | Submits MCQ answers, calculates score, and verifies 60% pass threshold | Internal client calculation | "Submit Test"
Assessment > Round 2 Coding Screen | Monospaced coding editor, problem description, 15-minute timer (Tech) | Client-side editor | `screen-code`
Assessment > Run Tests Button | Runs input against sample test cases and outputs stdout/stderr | Client-side / test runner | "▶ Run Tests"
Assessment > Round 2 Scenario Screen | Business problem case study and structured answer form (Non-tech) | Client-side scenario | `screen-code` (8-minute timer)
Assessment > Round 2 Submit Button | Finalizes Round 2 and triggers full assessment submission | POST /api/student/assessment/submit | "Submit Round 2 →"
Assessment > Anti-Cheat Detector | Tab switch, blur, multiple face, no face, mobile phone detection | POST /api/student/assessment/violation | "Integrity Warning" (Max 3)
Assessment > Flagged Screen | Termination view when proctoring violations exceed 3 | Client-side redirect | `screen-flagged` ("Assessment Flagged")
Assessment > LMS Referral Screen | Displayed on fail (<60%); directs student to domain remedial modules | Client-side redirect | `screen-lms` ("Continue to LMS →")
Assessment > Success Screen | Displayed on pass (>=60%); shows qualification and certificate link | Client-side redirect | `screen-success` ("You're through!")
Assessment > Premium Upsell Modal | Option to join premium placement assistance program | POST /api/premium/register | "Register for Premium Membership"

### D. Performance Report (`report.html`)
Report > Header Bar | Candidate name, college, domain tag, pass/fail badge, date | GET /api/student/assessment/report | "PGI · PERFORMANCE REPORT"
Report > Status Badge | Visual indication of candidate assessment result | GET /api/student/assessment/report | "PASSED" (Gold/Green) / "NOT CLEARED" (Red)
Report > Congratulatory Banner | Verified eligibility notice and placement visibility confirmation | GET /api/student/assessment/report | "Congratulations! You have successfully cleared..."
Report > Overall Score Card | Mean percentage across completed rounds | GET /api/student/assessment/report | e.g. "82%" ("Average of rounds")
Report > Round 1 MCQ Card | Raw score, total questions, percentage, and round pass status | GET /api/student/assessment/report | e.g. "42/50" ("84% · Passed")
Report > Round 2 Scenario Card | Score, total points, percentage, and scenario pass status | GET /api/student/assessment/report | e.g. "18/20" ("90% · Passed")
Report > Cohort Pass Rate Card | Benchmark metric comparing candidate against all domain test takers | GET /api/student/assessment/report | e.g. "86% of 120 candidates passed"
Report > Score Split Chart | Circular doughnut chart showing score vs gap | Chart.js (`c1`) | "Score Split"
Report > Skill Radar Chart | Radar chart mapping competency across domain sub-areas | Chart.js (`c2`) | "Skill Radar"
Report > Benchmark Comparison | Bar chart comparing candidate score vs cohort average | Chart.js (`c3`) | "You vs Average"
Report > Section Performance | Horizontal bar chart of topic scores (out of 10) | Chart.js (`c4`) | "Section Performance (out of 10)"
Report > Key Insights List | Automated strengths, growth areas, cohort delta, and proctoring clean record | Client-side evaluation | "Strongest area: ...", "Integrity: clean proctoring record."
Report > Attempt Trend Chart | Line chart tracking Round 1 percentage across historical attempts | Chart.js (`c5`) | "Attempt Trend (Round 1 %)"
Report > PDF Download Button | Renders DOM snapshot to PDF document | jsPDF + html2canvas | "⬇ Download PDF"
Report > PNG Download Button | Downloads high-resolution report screenshot image | html2canvas | "Download Image"
Report > Social Share Modal | Share to WhatsApp, LinkedIn, Instagram, or native mobile share sheet | Web Share API | "Share your report"

### E. Hall of Fame & Support Pages
Hall of Fame > Header | Title and subtitle introducing placed students | Static HTML | "Hall of Fame" / "Students placed through this portal"
Hall of Fame > Placed Candidate Card | Candidate photo/initials, full name, college, and placed company badge | GET /api/hall-of-fame | "Placed at {placed_company_name}"
Tie-up Companies > Partner Search | Text search filtering companies by name, role, technology | Client-side search | id: `companySearchInput`
Tie-up Companies > Corporate Grid | 49 verified company profiles with active drive tags and roles | GET /api/dashboard/companies | "Corporate Partner Directory"
Resources & Tips > Navigation Tabs | Aptitude Formulas, Technical MCQs, Coding Patterns, Resume & Interview Guides | Client-side view switch | "Resources & Tips"

---

## 3. Role: Company (`companydb.html`)

Company > Top Navbar Left | PGI Logo and Corporate Portal title | Static HTML | "Plant Green Inertia" / "COMPANY PORTAL"
Company > Domain Counter Button | Opens modal to subscribe to hiring domains (max 2 active) | Client-side modal open | "Hiring Domains ({count}/2)"
Company > Request Domain Button | Opens dialog to request an unlisted technical/business domain | Client-side modal open | "Request Domain"
Company > Company Avatar Menu | Dropdown menu with company profile actions and sign out | Client-side dropdown | "Manage Openings", "Log out"
Company > Total Candidates Metric | Real-time counter of assessed students in company domains | GET /api/company/candidates | "Total Candidates"
Company > Assessed Candidates Metric| Total students who completed domain assessment | GET /api/company/test-stats | "Assessed Candidates"
Company > Subscribed Domains Metric | Counter of currently active hiring domains | GET /api/company/domains | "Subscribed Domains" (max 2)
Company > Selected Candidates Metric| Number of candidates company has hired / selected | GET /api/company/candidates | "Selected Candidates"
Company > Domain Distribution Chart | Horizontal bar chart showing candidate density per domain | Client-side bar graph | "Candidates by Domain"
Company > Candidate Search Input | Real-time text search filtering candidates by name or college | Client-side filter | "Search by name or college…"
Company > Subscribed Domain Pills | Category filter pills restricted to company's active domains | Client-side filter | "All Subscribed", domain labels
Company > Starred / Shortlist Toggle | Toggle switch displaying only bookmarked candidates | Client-side toggle | "Shortlisted only"
Company > Employment Type Filter | Dropdown: All Types, Full-Time, Internship, Apprenticeship | Client-side filter | id: `filterEmpType`
Company > Salary Expectation Filter | Dropdown: All CTC Ranges, < ₹3 LPA, ₹3-6 LPA, ₹6-10 LPA, > ₹10 LPA | Client-side filter | id: `filterSalary`
Company > Candidate Card Grid | Cards rendering photo, name, college, domain badge, degree, age, CTC | GET /api/company/candidates | "Candidate Card"
Company > Candidate Star Button | Toggles candidate bookmark in company shortlist | POST / DELETE /api/company/shortlist | Star icon toggle
Company > Candidate Details Button | Opens modal displaying full candidate resume, scores, and bio | Client-side modal (`modalBackdrop`) | "View Details"
Company > Candidate Report Button | Opens candidate's verified performance scorecard | GET /api/company/student-report/<id> | "View Performance Report"
Company > Contact Unlock Button | Reveals student phone number and email address (free for subscribed domains) | POST /api/company/unlock-contact | "Unlock Contact" / "Contact"
Company > Message Button | Opens real-time chat drawer to message candidate | GET / POST /api/chat/messages | "Message"
Company > Candidate Select Button | Marks candidate as placed / offered by the company | POST /api/company/select-candidate | "Mark as Selected / Placed"
Company > Manage Openings Modal | Form to update company hiring roles, requirements, and CTC | GET / PUT /api/company/openings | "Manage Openings" / "Save Openings"
Company > Company Logo Upload | Multipart upload to update company branding image | POST /api/company/logo | "Upload Logo"
Company > Domain Picker Modal | Grid of 13 domains with Razorpay subscription trigger (limit 2) | POST /api/company/domains/create-order | "Select your hiring domains"
Company > Domain Request Modal | Custom domain suggestion form (name, description, required roles) | POST /api/company/domain-requests | "Request a new domain"
Company > Chat Thread Modal | Direct messaging thread with message input and Meet link support | GET / POST /api/chat/messages | "Chat with Candidate"

---

## 4. Role: Admin (`admin-dashboard.html`, `admin-add-company.html`)

Admin > Passkey Gate Screen | Passkey challenge modal before granting access to operations pulse | GET /api/admin/verify | "Unlock Admin Portal"
Admin > Passkey Input Field | Secret key validation against server `DASHBOARD_KEY` | Header: `X-Admin-Key` | "Enter administrator passkey..."
Admin > Sidebar Tab: Overview | High-level metrics, funnel charts, proctoring violations, top colleges | switchTab('ov') | "Overview"
Admin > Sidebar Tab: Companies | Directory of partner accounts, access requests, domain approvals | switchTab('co') | "Companies"
Admin > Sidebar Tab: Outreach | Audit log of company profile views and contact unlocks | switchTab('ou') | "Outreach & Views"
Admin > Sidebar Tab: Payments | Ledger of retest and domain unlock payments, unused credits | switchTab('pay') | "Payments"
Admin > Sidebar Tab: Daily Updates | Operational velocity telemetry: daily active users, tests, revenue | switchTab('dy') | "Daily Updates"
Admin > Sidebar Tab: Database | Paginated tables browser (students, companies, attempts, payments, etc.) | switchTab('db') | "Database"
Admin > Sidebar Tab: Chats | Monitoring console of all active company-candidate message threads | switchTab('ch') | "Chats" (Badge: unread count)
Admin > Sidebar Tab: Premium Regs | Roster of verified paid students enrolled in premium placement program | switchTab('pm') | "Premium Registrations"
Admin > Date Range Filter | Global filter: Today, Last 7 days, Last 30 days, This month, All time | GET /api/admin/dashboard-stats | "Today", "Last 7 days", "All time"
Admin > Global Search Box | Fast search filtering across students, companies, and test results | Client-side filter | "Search students, companies, test results..."
Admin > Total Students KPI | Metric count of all registered candidate profiles | GET /api/admin/dashboard-stats | "Total Students"
Admin > Assessed Students KPI | Metric count of candidates who attempted at least one assessment | GET /api/admin/dashboard-stats | "Assessed"
Admin > Qualified Candidates KPI | Metric count of candidates with `assessment_status = 'eligible'` | GET /api/admin/dashboard-stats | "Qualified"
Admin > Revenue Collected KPI | Total revenue accumulated from Razorpay retests and domain unlocks | GET /api/admin/dashboard-stats | "Revenue Collected"
Admin > Active Companies KPI | Total approved and active corporate recruitment accounts | GET /api/admin/dashboard-stats | "Active Companies"
Admin > Retests Taken KPI | Total retest attempts consumed | GET /api/admin/dashboard-stats | "Retests Taken"
Admin > Proctoring Flags KPI | Total assessments flagged for anti-cheat integrity violations | GET /api/admin/dashboard-stats | "Proctoring Flags"
Admin > Student Drawer | Deep candidate inspection drawer: attempts, violations, payments, chat | GET /api/admin/student/<id> | "Student Profile & Audit"
Admin > Add Company Link | Opens dedicated company account creation page | admin-add-company.html | "+ Add Company"
Admin > Add Company Form | Admin secret, company name, work email, temporary password | POST /api/admin/company/provision | "Add a Company"
Admin > Access Request Approval | Approves pending corporate access request and emails credentials | POST /api/admin/company/access-request/<id>/action | "Approve" / "Reject"
Admin > Domain Request Action | Grants or declines company domain subscription requests | POST /api/admin/company-domain-requests/<id>/action | "Approve Domain" / "Decline"
Admin > Delete Company Action | Permanently revokes corporate account and releases domain slots | DELETE /api/admin/company/<id> | "Delete Account"
Admin > Export Data Modal | Triggers full CSV / JSON export of platform database records | GET /api/admin/export | "Download Report"

---

## 5. Rules, Constants & Algorithms

Rules > Domain Unlock Price | Fee to unlock an additional assessment domain | DOMAIN_UNLOCK_PRICE_INR | ₹99 INR (9900 paise)
Rules > Retest Fee | Fee to retake an assessment in an attempted domain | RETEST_FEE_PAISE | ₹49 INR (4900 paise)
Rules > Company Domain Price | Subscription price per hiring domain for corporate accounts | COMPANY_DOMAIN_PRICE | ₹1 INR (100 paise) default (or ₹149)
Rules > Free Domain Rule | Every student receives exactly ONE free assessment in overall portal | Profiles `free_domain` | Student chooses first domain freely
Rules > Free Retest Constraint | Once free test is submitted in chosen domain, retakes require retest fee | Profiles `free_test_used = True` | ₹49 retest fee enforced
Rules > Company Domain Limit | Maximum number of active hiring domains per company | Enforced server-side | Max 2 domains per company
Rules > Candidate Visibility Rule | Companies can view candidates ONLY in their active subscribed domains | Server-side gate | Candidates outside active domains are blocked (403)
Rules > Free Contact Unlock | Companies with active domain can reveal contact details at no cost | contact_unlocks logging | Audit logged per company/student
Rules > Profile Strength Formula | Score out of 100 based on completed profile and resume fields | calculateProfileStrength() | Name(10)+College(10)+Degree(10)+Mobile(10)+Age(5)+Salary(5)+Photo(10)+Summary(15)+Skills(15)+Projects/Exp(15) = 100%
Rules > MCQ Pass Threshold | Minimum percentage required to clear Round 1 MCQ | MCQ_PASS_PCT | 60% (e.g. 30/50 correct)
Rules > Round 2 Pass Threshold | Minimum percentage required to clear Round 2 Coding / Scenario | ROUND2_PASS_PCT | 60%
Rules > Anti-Cheat Violation Limit | Maximum permitted proctoring warnings before auto-termination | MAX_VIOLATIONS | 3 violations (terminated on 3rd)
Rules > Assessment Time Limits | Allocated countdown timer per assessment round | Client-side timer | MCQ: 25 min (1500s), Coding: 15 min (900s), Scenario: 8 min (480s)
Rules > One-Way Status Upgrade | Assessment eligibility cannot be erased by subsequent domain failure | submit_assessment() | `failed` -> `eligible` is one-way; subsequent fail preserves `eligible`
Rules > Minimum Character Limits | Field length validation rules enforced on student profile | Client & Server | Name >= 2, College >= 3, Degree >= 2, Mobile >= 10, Summary >= 25, Skills >= 10, Projects >= 15
Rules > Password Minimum Length | Authentication requirement for student and company accounts | Auth endpoints | Min 6 characters

---

## 6. Master Lists & Content

Lists > Tech Assessment Domains | Technical specialization domain tracks | DOMAINS_METADATA (Tech) | `solar` (Solar Engineering), `swe` (Software Engineering), `ds` (Data Science & AI), `cloud` (Cloud Computing), `cyber` (Cybersecurity), `mobile` (Mobile App Development)
Lists > Non-Tech Assessment Domains| Business, creative, and operations domain tracks | DOMAINS_METADATA (Non-Tech) | `hr` (HR & Talent Acquisition), `quality_inspection` (Quality Inspection), `marketing` (Marketing & Brand Management), `sales` (Sales & Business Development), `finance` (Finance & Accounting), `ops` (Operations & Supply Chain), `video` (Video Editing)
Lists > Partner Companies (Sample) | Sample of 49 tied-up corporate hiring partners | /api/dashboard/companies | Novok, Manvian Business Solutions, Brain Breakers, Plant Green Inertia Pvt Ltd, SB Global, RK Elite Constructions, Kalyan Jewellers India Limited, URL-Factory
Lists > Employment Type Options | Permitted job employment type values | Profiles schema | "Full-Time", "Internship", "Apprenticeship"
Lists > Salary Expectation Options | Standard compensation tiers selectable by candidate | Profiles schema | "< ₹3.0 LPA", "₹3.5 - 6.0 LPA", "₹6.0 - 10.0 LPA", "> ₹10.0 LPA", "As per company standards"
Lists > Application Statuses | Student job application pipeline states | Applications schema | `applied`, `reviewed`, `shortlisted`, `selected`, `rejected`
Lists > Order Payment Statuses | Lifecycle statuses for Razorpay payment orders | Payments schema | `created`, `paid`, `consumed`, `failed`
Lists > Assessment Statuses | Candidate placement qualification status | Profiles schema | `eligible` (Passed & visible), `failed` (Not cleared), `null` (Not attempted)
Lists > Resources & Tips Modules | Structured career preparation content tracks | resources-tips.html | Aptitude Formula Sheets, Technical Interview Cheatsheets, Coding Data Structures, Resume Writing Guide, Group Discussion Protocols, HR Behavioral Questions

---

## 7. States and Exact Text Messages

Messages > Free Domain Notice (Unused)| Prompt on domain selection grid when free test is available | technical-assessment.html | "You can attend ONE test free across our entire portal. Choose your domain to begin."
Messages > Free Domain Notice (Used) | Banner explaining free test allocation and subsequent fees | technical-assessment.html | "Your 1 free test was allocated for {domain}. Retakes require ₹49; unlocking other domains requires ₹99."
Messages > Unlock Modal Text | Confirmation prompt to pay domain unlock fee | technical-assessment.html | "Your free test is used. Unlock {name} for ₹{price}?"
Messages > Retest Required Error | Error message returned when attempting retest without payment | app.py (402) | "Your 1 free test was used for '{domain}'. Retest fee of Rs 49 required to retake."
Messages > Locked Domain Error | Error message returned when attempting locked domain without unlock | app.py (402) | "Your 1 free test was allocated for '{free_domain}'. Payment of Rs 99 required to unlock '{domain}'."
Messages > Assessment Cleared Banner | Success notice on student dashboard and scorecard | report.html | "Congratulations! You have successfully cleared the {domain} assessment with an overall score of {score}%."
Messages > Assessment Failed Banner | Remedial notice on scorecard when threshold not met | report.html | "Keep going. You did not clear the {domain} assessment this time. Use the insights below to improve and try again."
Messages > Assessment Flagged Banner | Integrity flag notice on scorecard | report.html | "You did not clear the {domain} assessment this time (attempt flagged by anti-cheat)."
Messages > Empty Report State | Notice displayed when student views report without taking test | report.html | "No Assessment Record Found: You have not completed an assessment yet. Complete your domain assessment to generate your verified scorecard and hiring certificate."
Messages > Empty Hall of Fame State | Notice when no candidates have been placed | hall-of-fame.html | "No placements yet — check back soon!"
Messages > Empty Candidates State | Notice when company has no candidates in active domain | companydb.html | "No candidates available for this domain yet. New qualified students appear as they complete assessments."
Messages > Company Domain Limit Reached| Notice when company attempts to subscribe to >2 domains | companydb.html | "You have reached the maximum limit of 2 domains. Active: 2/2"
Messages > Contact Unlock Forbidden | Error when company attempts to unlock student outside active domain | app.py (403) | "Access to candidate outside subscribed domains is forbidden."
Messages > Invalid Admin Passkey | Error when entering wrong admin secret | admin-dashboard.html | "Invalid passkey. Access denied."

---

## 8. Access & Authorization Matrix

Access > Public / Anonymous | Can view landing page, login forms, request access, and Hall of Fame | GET /api/hall-of-fame, /api/pricing, /api/health | Login & Registration
Access > Student Role | Can access student dashboard, profile, assessment engine, and reports | Auth: `Bearer <token>` (`role == 'student'`) | Dashboard, Assessment, Profile
Access > Company Role | Can access candidate database, candidate reports, openings, and chat | Auth: `Bearer <token>` (`role == 'company'`) | Restricted to subscribed domains (max 2)
Access > Admin Role | Full platform telemetry, database inspection, approvals, payments ledger | Auth: `X-Admin-Key` (`DASHBOARD_KEY`) | Full admin console
Access > Cross-Role Boundary | Students cannot access company candidate lists; companies cannot access admin console | Enforced via `_require_student()`, `_require_company()` | Returns HTTP 403 Forbidden

---

## 9. Payment Flows

Payment > Student Domain Unlock | Starts on domain grid when student clicks a non-free domain | POST /api/student/assessment/create-order | Unlocks assessment access for target domain (₹99)
Payment > Student Retest Credit | Starts on domain card or retest modal when student retakes domain | POST /api/student/assessment/create-order | Credits 1 retest attempt in attempted domain (₹49)
Payment > Company Domain Subscription| Starts in company domain picker when subscribing to a hiring domain | POST /api/company/domains/create-order | Activates company candidate access for domain (₹1/₹149)
Payment > Razorpay Webhook Handler | Direct asynchronous server-to-server callback from Razorpay | POST /api/razorpay/webhook | Idempotently verifies signature and unlocks target item

---

## 10. Website-Only by Design

Website-Only > Anti-Cheat Proctoring Harness | HTML5 Fullscreen enforcement, multi-face WebRTC canvas AI models, tab-switch blur listeners | technical-assessment.html | Desktop browser webcam & fullscreen required; mobile app uses native app state & OS camera permissions
Website-Only > Split-Screen Coding IDE | In-browser monospaced code editor with multi-language test runner | technical-assessment.html (`screen-code`) | Desktop keyboard and wide layout optimized
Website-Only > High-Density Admin Operations Pulse | Multi-pane management console, financial charts, raw database table paginator, CSV exports | admin-dashboard.html | Desktop admin portal restricted to administrator passkey holders
Website-Only > PDF / Image Report Generator | Client-side HTML DOM rasterizer using `html2canvas` and `jsPDF` | report.html | Desktop canvas rendering; mobile app will render native vector scorecards
Website-Only > Corporate Access Provisioning | Manual company account provisioning interface | admin-add-company.html | Desktop admin workflow for corporate sales operations
