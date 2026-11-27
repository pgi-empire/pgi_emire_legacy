# PARITY_APP.md — Mobile App Inventory & Technical Audit

> **Audit Type**: READ-ONLY Functional & Architectural Audit  
> **Target**: Placement Portal Mobile Application (`mobile-app/src/`)  
> **Framework**: Expo React Native (TypeScript)  
> **Date**: 2026-11-24  

---

## 1. Authentication & Onboarding

### 1.1 Root Navigation Flow
Screen > Feature | details | endpoint | exact text/value
Root > Loading State | Full-screen spinner while bootstrapping authentication token | None | "Initializing Placement Portal..."
Root > Role-Based Gate | Renders Login if unauthenticated; StudentNavigator if role === 'student'; CompanyNavigator if role === 'company' | None | Auth | StudentApp | CompanyApp

### 1.2 LoginScreen (`src/screens/auth/LoginScreen.tsx`)
Screen > Feature | details | endpoint | exact text/value
Login > Brand Banner | Displays circular PGI logo with online active green dot | None | "Plant Green Inertia"
Login > Subtitle | Static application branding subtitle | None | "Official Campus-to-Corporate Placement Portal"
Login > Cohort Live Pill | Live status badge indicating active campus placement cycle | None | "PLACEMENT COHORT 2025–2026 LIVE"
Login > Role Switcher Tab 1 | Switches login form and context to Student Candidate | None | "Student Candidate"
Login > Role Switcher Tab 2 | Switches login form and context to Corporate Recruiter | None | "Corporate Recruiter"
Login > Form Header Title (Student) | Header label on active login card | None | "Candidate Portal Login"
Login > Form Header Title (Recruiter) | Header label on active login card | None | "Recruiter Portal Login"
Login > Form Header Title (Signup) | Header label when switching to register | None | "Create Student Account"
Login > Form Header Title (Forgot) | Header label when initiating password reset | None | "Reset Your Password"
Login > Form Header Title (Reset) | Header label when submitting 6-digit OTP | None | "Enter Verification Code"
Login > Form Header Title (Request Access) | Header label for enterprise partner intake | None | "Request Recruiter Access"
Login > Card Subtitle (Student Login) | Helper description below card title | None | "Enter registered institutional credentials"
Login > Card Subtitle (Company Login) | Helper description below card title | None | "Enter registered institutional credentials"
Login > Card Subtitle (Signup) | Helper description below card title | None | "Join the campus placement cohort"
Login > Card Subtitle (Forgot) | Helper description below card title | None | "We will send a 6-digit OTP to your email"
Login > Card Subtitle (Reset) | Helper description below card title | None | "Enter code sent to {email}"
Login > Card Subtitle (Request Access) | Helper description below card title | None | "Partner with PGI for campus recruitment"
Login > Email Input (Student) | Text input with '@' icon; auto-capitalization disabled | None | Placeholder: "e.g. rahul.sharma@gmail.com" | Label: "Student Registered Email"
Login > Email Input (Company) | Text input with '@' icon; auto-capitalization disabled | None | Placeholder: "e.g. hr@company.com" | Label: "Official Corporate Email"
Login > Email Helper Text | Institutional email guideline below input | None | "Use your registered student or campus email address"
Login > Password Input | Text input with key icon and toggleable eye show/hide button | None | Placeholder: "Enter account password" | Label: "Password"
Login > Forgot Password Link | Action button navigating to OTP forgot-password form | None | "Forgot? (OTP Recovery)"
Login > Trust Device Checkbox | Checkbox toggle to trust session for 30 days | None | "Trust this campus terminal for 30 days"
Login > Submit Button (Student Login) | Triggers student login API with email and password | POST /api/auth/student/login | "Sign In to Student Portal"
Login > Submit Button (Company Login) | Triggers company login API with email and password | POST /api/auth/company/login | "Sign In to Recruiter Portal"
Login > Switch Mode Link (Student) | Switches view to Student registration form | None | "New Student? Register with College Credentials"
Login > Switch Mode Link (Company) | Switches view to Corporate Partner request access form | None | "New Hiring Partner? Request Recruiter Access"
Login > Full Name Input (Signup) | Text input for candidate registration | None | Placeholder: "e.g. Rahul Sharma" | Label: "Full Legal Name"
Login > College Input (Signup) | Text input for student institution | None | Placeholder: "e.g. PSG College of Technology" | Label: "College / University Name"
Login > Terms Checkbox (Signup) | Mandatory agreement checkbox for Terms & Privacy | None | "I agree to the Terms of Service & Candidate Data Privacy Policy"
Login > View Terms Action | Opens modal alert with official PGI Placement terms | None | "Terms of Service"
Login > View Privacy Action | Opens modal alert with AES-256 data protection policy | None | "Privacy Policy"
Login > Register Submit Button | Registers candidate and automatically authenticates | POST /api/auth/student/signup | "Create Student Account"
Login > Forgot Email Input | Input to enter registered recovery address | None | Placeholder: "e.g. candidate@university.edu" | Label: "Registered Email"
Login > Send OTP Button | Sends 6-digit verification code to email | POST /api/auth/forgot-password | "Send Verification Code"
Login > OTP Input (Reset) | Numeric code input field | None | Placeholder: "6-digit verification code" | Label: "Verification Code (OTP)"
Login > New Password Input (Reset) | Text input with eye toggle for new credentials | None | Placeholder: "Enter new secure password (min 6 chars)" | Label: "New Password"
Login > Reset Submit Button | Validates OTP and updates password on backend | POST /api/auth/reset-password | "Update Password & Log In"
Login > Company Name Input | Corporate intake field | None | Placeholder: "e.g. Novok Technologies Pvt Ltd" | Label: "Company Name"
Login > Website Input | Corporate website domain | None | Placeholder: "e.g. https://company.com" | Label: "Corporate Website / Careers Page"
Login > Contact Number Input | Corporate recruiter phone number | None | Placeholder: "e.g. +91 98765 43210" | Label: "Recruiter Contact Number"
Login > Location Input | Corporate office headquarters | None | Placeholder: "e.g. Bengaluru, Karnataka" | Label: "Office Location / City"
Login > Request Access Submit Button | Submits hiring partnership request to PGI administration | POST /api/auth/request-access | "Submit Partnership Request"
Login > Back to Login Link | Common return link present on all sub-modes | None | "Already have an account? Sign In"

---

## 2. Student Experience

### 2.1 Student Navigation Architecture (`src/navigation/StudentNavigator.tsx`)
Screen > Feature | details | endpoint | exact text/value
StudentTabs > Tab 1 | Floating dock icon + label; order 1; navigates to StudentDashboardScreen | None | Label: "Home" | Icon: grid / grid-outline
StudentTabs > Tab 2 | Floating dock icon + label; order 2; navigates to AssessmentScreen | None | Label: "Assessment" | Icon: shield-checkmark / shield-checkmark-outline
StudentTabs > Tab 3 | Floating dock icon + label; order 3; navigates to JobsScreen | None | Label: "Companies" | Icon: business / business-outline
StudentTabs > Tab 4 | Floating dock icon + label; order 4; navigates to HallOfFameScreen | None | Label: "Hall of Fame" | Icon: trophy / trophy-outline
StudentTabs > Tab 5 | Floating dock icon + label; order 5; navigates to ProfileScreen | None | Label: "Profile" | Icon: person / person-outline
StudentStack > Applications Route | Pushed stack screen for viewing placement offers & status | None | Route: "Applications"
StudentStack > Report Route | Pushed stack screen for verified candidate scorecard | None | Route: "Report"
StudentStack > Chat Route | Pushed stack screen for candidate-recruiter messaging | None | Route: "Chat"
StudentStack > Resources Route | Pushed stack screen for interview prep hub | None | Route: "Resources"

### 2.2 Student Dashboard (`src/screens/student/StudentDashboardScreen.tsx`)
Screen > Feature | details | endpoint | exact text/value
StudentDashboard > Header Logo | Fixed header branding image | None | assets/pgi logo.png
StudentDashboard > Header Title | Static brand title | None | "PGI Placement"
StudentDashboard > Header Subtitle | Active screen indicator | None | "Home"
StudentDashboard > Notification Bell | Opens NotificationsModal overlay with unread indicator dot | None | Action: opens NotificationsModal
StudentDashboard > Avatar Button | Header profile photo or initial monogram; navigates to Profile | None | Action: navigate to Profile
StudentDashboard > Greeting Name | Personalized welcome banner with candidate legal name | Data: user.full_name | "Hello, {user.full_name || 'Student Candidate'}"
StudentDashboard > Eligibility Pill | Green/Amber badge indicating proctored exam qualification | Data: user.assessment_status | "Eligible" | "In Progress"
StudentDashboard > Academic Details | Candidate degree and registered college name | Data: user.degree, user.college | "{user.degree} • {user.college}"
StudentDashboard > Metric 1 (Partners) | Stat card showing count of corporate tie-up partners; navigates to Companies | GET /api/dashboard/companies | "Tie-Up Partners" | Value: companies.length || 49
StudentDashboard > Metric 2 (Drives) | Stat card showing upcoming institutional campus drives | GET /api/dashboard/drives | "Campus Drives" | Value: drives.length || 2
StudentDashboard > Metric 3 (Offers) | Stat card showing placement offer qualification; navigates to Applications | Data: user.company_confirmed_hire | "Hiring Status" | Value: "1 Offer" | "Qualified" | "Pending"
StudentDashboard > Profile Strength Ring | Circular progress widget showing profile completeness (0-100%) | util: calculateProfileStrength | "{profileStrength}%"
StudentDashboard > Profile Strength Subtitle | Remaining score badge or completion notice | None | "+{100 - profileStrength}% left" | "100% Complete ✓"
StudentDashboard > Profile Strength Description | ATS advice on completing photo, resume, and skills | None | "Upload verified photo, resume & skills to unlock direct tier-1 recruiter referrals!"
StudentDashboard > Complete Profile Button | Action button displayed if profile < 100%; navigates to Profile | None | "Complete Profile"
StudentDashboard > Assessment Hero Top Pill | Badge above scorecard hero | None | "Qualified for Direct Placement Drives" | "Mandatory Placement Assessment"
StudentDashboard > Assessment Hero Track Label | Domain name uppercase track label | Data: user.qualified_domain | "PGI DOMAIN EVALUATION — {DOMAIN}" | "PGI CANDIDATE EVALUATION"
StudentDashboard > Assessment Hero Title | Main scorecard status title | Data: user.assessment_status | "Verified Assessment Score" | "Assessment Status: Pending"
StudentDashboard > Score Col 1 (Domain) | Displays qualified or chosen assessment track name | Data: user.qualified_domain | Label: "Domain" | Sub: "Qualified Track" | "Not Chosen"
StudentDashboard > Score Col 2 (Score) | Percentage score from Round 1 MCQ proctoring | Data: user.round1_correct, user.round1_total | Label: "Score" | Value: "{pct}%" | "{correct}/{total} Correct"
StudentDashboard > Score Col 3 (Hiring Pool) | Recruiter talent pool standing | Data: user.assessment_status | Label: "Hiring Pool" | Value: "Eligible" | "Locked" | Sub: "#26/850 Tier" | "Take Exam"
StudentDashboard > View Scorecard Action | Navigates to verified PDF scorecard report | None | "View Scorecard"
StudentDashboard > Hall of Fame Action | Navigates to Hall of Fame honor roll | None | "Hall of Fame"
StudentDashboard > Take Assessment Action | Navigates to domain assessment selection | None | "Take Assessment"
StudentDashboard > Drives Section Header | Section title with flash icon and "View All >" link | None | "Live & Upcoming Drives" | "View All >"
StudentDashboard > Drive Card (Upcoming) | Horizontal card with drive date, company avatar, title, and package | Data: drive.title, drive.date_label | "Upcoming Drive" | "Date: {date}" | "₹5.0 – 9.0 LPA"
StudentDashboard > Drive Details Action | Opens read-only modal with recruitment process | None | "Details"
StudentDashboard > Directory Section Header | Section title showing partner count | Data: companies.length | "Hiring Partner Directory" | "{count} Corporate Partners"
StudentDashboard > Partner Grid Card | 2-column card with initials monogram, company name, tag, and CTC range | Data: comp.name, comp.has_openings | Tag: "Actively Hiring" | "Tier-1 Partner" | "₹6.5 – 9.5 LPA"
StudentDashboard > Prep Hub Banner | Bottom callout card for AI mock test prep kits; navigates to Resources | None | "AI Technical Mock & Prep Kits" | "Explore"
StudentDashboard > Company Details Modal | Bottom sheet modal with hiring profiles, recruitment steps, and policy | None | "Hiring Profiles & Roles" | "Campus Recruitment Process"

### 2.3 Assessment Screen (`src/screens/student/AssessmentScreen.tsx`)
Screen > Feature | details | endpoint | exact text/value
Assessment > Top Bar | Header with PGI branding and notifications bell | None | Title: "PGI Placement" | Subtitle: "Domain Assessments"
Assessment > Application ID Box | Header candidate tracking card with application ID | Data: user.id | "APPLICATION ID: PGI-APP-{ID}" | "Status: Eligible" | "Status: Pending"
Assessment > Assessment Banner Title | Header notice card explaining laptop assessment requirement | None | "AI-Proctored Placement Assessments"
Assessment > Assessment Banner Body | Rule explanation that tests require a laptop with webcam | None | "Strictly requires a computer or laptop with a working webcam for continuous AI audio/video proctoring."
Assessment > Free Test Status Pill | Status banner indicating whether 1 free test allocation remains | Data: free_domain_available | "1 Free Assessment Available across all domains" | "Free Assessment Utilized"
Assessment > Category Filter Tabs | Horizontal switch: All, Technical Tracks, Non-Technical Tracks | None | "All Tracks ({count})" | "Technical" | "Non-Technical"
Assessment > Domain Card (Solar) | Only active technical domain card accepting candidate tests | None | "Solar Engineering" | Fee: "Free" or "₹99" | Badge: "Technical"
Assessment > Domain Card (Closed Tech) | Closed technical domains (SWE, DS, Cloud, Cyber, Mobile) | None | Status: "Hiring Closed" | Notice: "Recruitment is currently closed for this track."
Assessment > Domain Card (Non-Tech) | Management & operational domains (HR, Quality, Marketing, Sales, Finance, Ops) | None | Status: "Free Available" | "Unlock ₹99" | "Retest • ₹99"
Assessment > Domain Areas Chips | 3 core competency chips per domain card | Data: domain.areas | Examples: "PV System Design", "Inspection Standards", "Digital Marketing"
Assessment > Confirm Free Test Alert | Confirmation dialog when student selects their 1 free assessment domain | POST /api/student/select-free-domain | "Choose {domain}? From login, you are allowed only 1 free assessment across all domains."
Assessment > Desktop Handoff Modal | Modal instructing student to take proctored test on desktop/laptop | None | "Use a laptop or desktop" | Sub: "{domain} assessment requires AI camera proctoring"
Assessment > Copy Assessment Link | Action copying web assessment URL to system clipboard | None | "Copy Assessment Link" | "Assessment Link Copied! ✓"
Assessment > Email Assessment Link | Triggers backend email service to send web test link to candidate email | POST /api/student/send-assessment-link | "Send link to my email" | "Sending Link to Email..."
Assessment > Share Link Action | Native OS share sheet (WhatsApp, Slack, AirDrop) to transfer test link to computer | None | "Share to Laptop via WhatsApp / App"
Assessment > Unlock Domain Modal | Razorpay checkout presentation modal for paid domain unlock (₹99) or retest (₹49) | None | "Unlock Assessment" | "Assessment Retest / Track Fee: ₹99"
Assessment > Razorpay Payment Action | Unified payment trigger calling order creation, native checkout, and signature verify | POST /api/student/assessment/create-order + /verify-payment | "Pay & Unlock ₹99" | "Opening Razorpay..."
Assessment > Security Badge | Razorpay compliance badge inside unlock modal | None | "Secured by Razorpay • Instant Unlock"

### 2.4 Corporate Partner Directory (`src/screens/student/JobsScreen.tsx`)
Screen > Feature | details | endpoint | exact text/value
Jobs > Top Header | Top bar with brand logo, directory title, notifications bell, and profile avatar | None | "Corporate Partner Directory" | "Companies"
Jobs > Institutional Matrix Banner | Header hero banner with live cycle metrics | None | "INSTITUTIONAL DRIVE MATRIX" | "{count} Companies Active This Cycle"
Jobs > Hero Main Title | Directory header description | None | "Verified Corporate Placement Network"
Jobs > Stat Counter 1 | Count of verified campus tie-up companies | Data: companies.length | "Verified Partners"
Jobs > Stat Counter 2 | Count of partners with active hiring status | Data: activelyHiringCount | "Actively Hiring"
Jobs > Stat Counter 3 | Count of drives candidate qualifies for | Data: eligibleCount | "Eligible Drives"
Jobs > WhatsApp Share Button | Opens WhatsApp or OS share sheet with participating recruiter list | None | "Share Recruitment Drive List"
Jobs > Search Input | Text input filtering companies by name, domain, or role | None | Placeholder: "Search by company name, technology, or role..."
Jobs > Filter Pills | Horizontal filter bar: All Companies, Actively Hiring, Open Positions, Tie-Ups, Eligible | None | "All ({count})" | "Actively Hiring ({count})" | "Open Positions" | "Placement Tie-Ups" | "My Eligible ({count})"
Jobs > Domain Picker Toggle | Dropdown picker to filter companies by industry cluster | None | "Filter by Industry Track" | Options: Tech, Core, Embedded, Sales/Finance
Jobs > Company Card Logo | Displays local bundled logo, styled sector icon, remote URL, or color monogram | None | Resolves: Novok, Kalyan, Infosys, Tata Strive, Muthoot, Quess, PGI
Jobs > Company Card Header | Partner legal name, verified badge, headquarters city | Data: c.name, c.location | "Verified Corporate Partner"
Jobs > Hiring Status Pill | Badge showing whether company is actively sourcing | Data: c.has_openings | "Actively Hiring" | "Tie-Up Partner"
Jobs > Roles List | Chips displaying candidate profile roles offered | Data: c.roles | Examples: "Full Stack Engineer", "Solar EPC Trainee", "BDE"
Jobs > Package Range | Annual CTC compensation band | None | "₹6.5 – 9.5 LPA" | "₹5.0 – 8.0 LPA"
Jobs > View Details Button | Opens Company Details modal with campus recruitment policies | None | "View Drive Details"
Jobs > Empty State | Illustrated empty view if search query matches zero records | None | "No Matching Companies Found" | "Reset All Filters"

### 2.5 Placement Applications & Offers (`src/screens/student/ApplicationsScreen.tsx`)
Screen > Feature | details | endpoint | exact text/value
Applications > Header | Screen app bar with back navigation | None | "Placement Offers & Status"
Applications > Placed Banner | Top trophy announcement card if student has confirmed placement | Data: user.is_placed, user.placed_company_name | "Placed at {company}!" | "Your placement is confirmed. You are featured in the Hall of Fame."
Applications > Application Card | Card displaying company name, applied role, and application timestamp | GET /api/student/applications | Role: "{role}" | Status: "{date} / Active"
Applications > Status Badge | Badge indicating candidate pipeline standing | Data: user.company_confirmed_hire | "Offer Extended" | "Shortlisted"
Applications > Official Offer Card | Callout card displayed when a corporate recruiter extends a verified placement offer | None | "Official Offer Extended!" | "{company} has selected your profile for placement."
Applications > Confirm Placement Action | Confirmation modal & action to formally accept offer and enter Hall of Fame | POST /api/student/confirm-placement | "Confirm Placement Offer" | "Accept & Confirm"
Applications > Empty State | Shown when candidate has no shortlisted records or offers | None | "No Placement Offers Yet" | "View Partner Companies"

### 2.6 Candidate Profile (`src/screens/student/ProfileScreen.tsx`)
Screen > Feature | details | endpoint | exact text/value
Profile > Top Header | Top bar with brand logo, notifications bell, and logout action | None | "Candidate Profile" | "Placement Portal"
Profile > Portrait Upload | Circular photo avatar with camera icon overlay; opens image picker | POST /api/student/upload-photo | "Change Photo" | "Uploading..."
Profile > Full Name Input | Editable legal name field | None | Label: "Full Legal Name" | Placeholder: "Your full name"
Profile > Registered Email | Read-only registered email field with lock badge | None | Label: "Registered Student Email" | Helper: "Institutional email cannot be edited directly"
Profile > Mobile Number Input | Editable 10-digit candidate mobile number | None | Label: "Mobile Number" | Placeholder: "10-digit mobile number"
Profile > College Input | Institutional affiliation field | None | Label: "College / University" | Placeholder: "College or university name"
Profile > Degree Input | Academic degree program | None | Label: "Degree & Specialization" | Placeholder: "e.g. B.Tech Computer Science, MBA"
Profile > Age Input | Numerical age field | None | Label: "Age (Years)" | Placeholder: "e.g. 21"
Profile > Experience Switch | Toggle switch between Fresher (0 yrs) and Experienced | None | "Work Experience Status: Fresher / Experienced"
Profile > Salary Expectation Selector | Modal picker selecting target CTC band | None | Label: "Target CTC Expectation" | Default: "6 - 10 LPA (Dream Placement Drive)"
Profile > Resume Upload Button | Triggers DocumentPicker for application/pdf ATS resume file | POST /api/student/upload-resume | "Upload ATS Resume (PDF)" | "Resume on file: {name}"
Profile > Summary Input | Multi-line text field for candidate professional bio | None | Label: "Professional Profile Summary" | Placeholder: "Summary of technical background..."
Profile > Skills Input | Comma-separated technical and functional skill keywords | None | Label: "Core Skills & Technologies" | Placeholder: "e.g. Python, React, SQL, AWS, EPC Solar"
Profile > Projects Input | Multi-line text field detailing academic or open-source projects | None | Label: "Academic & Capstone Projects" | Placeholder: "Project title, tech stack, and impact..."
Profile > Experience Input | Multi-line text field for internships and prior work history | None | Label: "Work Experience & Internships" | Placeholder: "Company name, role, duration..."
Profile > Save Profile Button | Saves and synchronizes candidate profile to Supabase database | PUT /api/student/profile | "Save Profile Details" | "Saving..."
Profile > Sign Out Action | Confirmation dialog to log out and clear active session | None | "Confirm Sign Out" | "Sign Out"
Profile > Delete Account Action | Opens mailto intent to request permanent GDPR/Play data purge | None | "Request Account & Data Deletion"

### 2.7 Verified Candidate Report (`src/screens/student/ReportScreen.tsx`)
Screen > Feature | details | endpoint | exact text/value
Report > Top Header | Screen header with back navigation and external share button | None | "Assessment Scorecard"
Report > Candidate Card | Displays verified portrait, candidate name, degree, college, and age | None | "{name}" | "{degree} • {college}"
Report > Qualification Badge | Verification stamp confirming candidate passed proctored drive threshold | None | "PASSED & VERIFIED" | "CAMPUS RECRUITMENT QUALIFIED"
Report > Domain Track Pill | Assessed domain track identifier | None | "ASSESSMENT TRACK: {DOMAIN}"
Report > Score Overview | Two-box grid displaying Round 1 MCQ score and Round 2 Practical coding status | GET /api/student/assessment/report | "Round 1 Score: {correct}/{total} ({pct}%)" | "Round 2 Practical: PASSED"
Report > Proctoring Breakdown | Security breakdown: tab switch violations, webcam status, audio flags | None | "Proctoring Integrity: Verified" | "Violations Detected: 0"
Report > View Resume Button | Opens candidate's ATS resume PDF in in-app browser | None | "View ATS Resume PDF"
Report > LMS Access Button | Opens Plant Green Inertia training and LMS portal | None | "Access Placement Training LMS"

---

## 3. Company / Recruiter Experience

### 3.1 Company Navigation Architecture (`src/navigation/CompanyNavigator.tsx`)
Screen > Feature | details | endpoint | exact text/value
CompanyTabs > Tab 1 | Recruiter bottom tab order 1; navigates to CompanyDashboardScreen | None | Label: "Dashboard" | Icon: grid / grid-outline
CompanyTabs > Tab 2 | Recruiter bottom tab order 2; navigates to CandidatesScreen | None | Label: "Candidates" | Icon: people / people-outline
CompanyTabs > Tab 3 | Recruiter bottom tab order 3; navigates to ChatScreen | None | Label: "Message" | Icon: calendar / calendar-outline
CompanyTabs > Tab 4 | Recruiter bottom tab order 4; navigates to ShortlistScreen | None | Label: "Shortlists" | Icon: bookmark / bookmark-outline
CompanyTabs > Tab 5 | Recruiter bottom tab order 5; navigates to CompanyProfileScreen | None | Label: "Profile" | Icon: person / person-outline
CompanyStack > Domain Select Route | Initial route if 0 domains active; or modal stack for adding domains | None | Route: "CompanyDomainSelect"
CompanyStack > Openings Route | Stack screen for managing active roles and hiring toggle | None | Route: "Openings"
CompanyStack > Applications Route | Stack screen for reviewing candidate inquiries | None | Route: "Applications"

### 3.2 Recruiter Dashboard (`src/screens/company/CompanyDashboardScreen.tsx`)
Screen > Feature | details | endpoint | exact text/value
CompanyDashboard > Top Bar | Corporate brand app bar with PGI logo, title, bell, and profile avatar | None | "Recruiter Workspace" | "Plant Green Inertia"
CompanyDashboard > Organization Banner | Displays company name, corporate email, and logo upload button | POST /api/company/logo | "{company_name}" | "Official Hiring Partner"
CompanyDashboard > Sourcing Status Switch | Live toggle switch enabling/disabling campus hiring openings | PUT /api/company/openings | "Actively Hiring on Student Portal: ON / OFF"
CompanyDashboard > Domain Quota Pill | Card showing subscribed active hiring domains (max 4: 2 free + 2 paid) | GET /api/company/domains | "Active Hiring Domains: {active.length} / 4"
CompanyDashboard > Manage Domains Button | Navigates to domain selection & payment screen | None | "Manage Hiring Domains"
CompanyDashboard > Domain Distribution Bar | Visual bar chart showing candidates across all proctored skill tracks | GET /api/company/test-stats | SWE, DS, Cloud, Cyber, Mobile, Solar, HR, Finance, Marketing, Sales, Ops, Quality
CompanyDashboard > Candidate Search Bar | Text input filtering candidates by name, college, degree, or skill | None | Placeholder: "Search by candidate name, college, degree, or skill..."
CompanyDashboard > Shortlisted Filter Toggle | Checkbox filter restricting candidate feed to starred profiles | None | "Shortlisted Only ({count})"
CompanyDashboard > Experience Filter Tabs | Segmented control: All Candidates, Freshers (0 yrs), Experienced (1+ yrs) | None | "All" | "Fresher" | "Experienced"
CompanyDashboard > Salary Filter Dropdown | Filter candidates by target CTC band | None | "All Ranges" | "₹3–6 LPA" | "₹6–10 LPA" | "₹10–15 LPA" | "₹15+ LPA"
CompanyDashboard > Candidate Card | Card displaying candidate photo/monogram, name, college, degree, score, and CTC | GET /api/company/candidates | "{name}" | "{college}" | "Score: {pct}%" | "₹{salary} LPA"
CompanyDashboard > Star Shortlist Action | Toggles candidate in company shortlist with optimistic UI update | POST /api/company/shortlist + DELETE /:id | Bookmark Icon
CompanyDashboard > Unlock Contact Action | Reveals candidate phone number and email address | POST /api/company/unlock-contact | "Unlock Contact" | "Mobile: {number}"
CompanyDashboard > View Scorecard Action | Navigates to candidate verified scorecard report (company view) | None | "View Report"
CompanyDashboard > Direct Chat Action | Opens direct real-time chat with candidate | None | "Message Candidate"
CompanyDashboard > Confirm Placement Action | Extends official placement offer and marks candidate placed | POST /api/company/select-candidate | "Confirm Hire / Extend Offer"
CompanyDashboard > Pagination Button | Loads next page of 25 candidates | None | "Load More Candidates (+25)"

### 3.3 Candidate Directory (`src/screens/company/CandidatesScreen.tsx`)
Screen > Feature | details | endpoint | exact text/value
Candidates > Top App Bar | Header with candidate search input and active domain filters | None | "Candidate Talent Pool"
Candidates > Domain Filter Bar | Horizontal chip bar showing subscribed company domains | Data: activeDomains | "All Active Domains" | "{domain_name}"
Candidates > Candidate Card Feed | List of pre-screened, proctored candidates within subscribed domains | GET /api/company/candidates | Full profile, score, resume link, contact reveal
Candidates > Batch Export Button | Exports selected candidate resumes and contacts to corporate drive | None | "Export Candidate Roster"

### 3.4 Candidate Sourcing Pipeline (`src/screens/company/CompanyApplicationsScreen.tsx`)
Screen > Feature | details | endpoint | exact text/value
CompanyApplications > Header | Screen app bar | None | "Candidate Pipeline & Sourcing"
CompanyApplications > Inquiry Card | Candidate inquiry card with name, college, matched role, and submission date | GET /api/company/applications | "{student_name}" | "Matched Role: {role}"
CompanyApplications > Candidate Answers Box | Displays candidate responses to custom screening questions | Data: item.answers | "Candidate Answers: Q: {q} A: {a}"
CompanyApplications > Empty State | Illustrated empty state when pipeline has 0 inquiries | None | "No Candidate Inquiries Yet"

### 3.5 Candidate Shortlists (`src/screens/company/ShortlistScreen.tsx`)
Screen > Feature | details | endpoint | exact text/value
Shortlist > Header | App bar showing count of starred candidates | None | "Shortlisted Talent ({count})"
Shortlist > Pipeline Stage Tabs | Filter candidates by stage: All Starred, Technical Round 1, HR Interview, Offer Extended | None | "All ({count})" | "Round 1 Passed" | "HR Round" | "Offer Extended"
Shortlist > Candidate Card | Starred candidate profile card with quick call, email, and scorecard actions | GET /api/company/shortlist | Un-star, Call, Chat, Scorecard
Shortlist > Empty State | Shown when recruiter has starred zero candidates | None | "No Candidates Shortlisted Yet" | "Browse Candidate Talent Pool"

### 3.6 Manage Openings & Roles (`src/screens/company/ManageOpeningsScreen.tsx`)
Screen > Feature | details | endpoint | exact text/value
ManageOpenings > Header | App bar with back navigation | None | "Manage Openings"
ManageOpenings > Hiring Status Toggle | Switch toggling company recruitment status between Open and Closed | GET + PUT /api/company/openings | "Currently Hiring" | "Openings Closed"
ManageOpenings > Add Role Input | Text input to specify a new campus recruitment role | None | Placeholder: "e.g. Graduate Engineer Trainee (Solar EPC)"
ManageOpenings > Add Role Button | Adds role string to active roles array | None | "Add Role"
ManageOpenings > Role Chip | Removable chip displaying active role with delete 'x' button | None | "{role_name}" | Remove 'x'
ManageOpenings > Save Openings Button | Persists status and roles array to Supabase backend | PUT /api/company/openings | "Save Hiring Configuration"

### 3.7 Organization Profile (`src/screens/company/CompanyProfileScreen.tsx`)
Screen > Feature | details | endpoint | exact text/value
CompanyProfile > Header | Top bar with company branding, notifications bell, and logout action | None | "Corporate Profile" | "Recruiter Workspace"
CompanyProfile > Logo Upload Section | Logo container with camera icon overlay; opens ImagePicker | POST /api/company/logo | "Upload Corporate Logo"
CompanyProfile > Company Name | Legal organization name | Data: user.company_name | "{company_name}"
CompanyProfile > Official Email | Verified corporate recruiter email | Data: user.email | "{email}"
CompanyProfile > Domain Allocation Card | Summary card showing active hiring domain count (out of 4) | GET /api/company/domains | "Active Hiring Domains: {active.length} / 4"
CompanyProfile > Add Domain Action | Navigates to domain selector in 'add' mode | None | "Add Hiring Domain (+)"
CompanyProfile > Notification Preferences | Switches for 90%+ candidate alerts and direct student inquiries | None | "Top-Decile Candidate Alerts: ON" | "Direct Student Inquiries: ON"
CompanyProfile > Sign Out Action | Confirmation dialog to log out of recruiter console | None | "Log Out of Recruiter Console"

### 3.8 Hiring Domain Selection (`src/screens/company/CompanyDomainSelectScreen.tsx`)
Screen > Feature | details | endpoint | exact text/value
DomainSelect > Top Header | App bar with back button, PGI logo, title, and Sign Out button | None | "Select your hiring domains" | "Plant Green Inertia Recruitment"
DomainSelect > Back Button | Prompts to sign out if 0 domains active; navigates back to dashboard if adding | None | Arrow Back Icon
DomainSelect > Sign Out Action | Always-visible header button prompting to log out to login screen | None | "Sign Out"
DomainSelect > Info Banner | Quota banner showing active count and slot allocation rules | GET /api/company/domains | "Active: {count} / 4" | "Rule: 2 Free Domains + 2 Paid Domains (₹499 each)"
DomainSelect > Domain Card (Free) | Domain card when company has < 2 active domains; instant free activation | POST /api/company/domains/select-free | "Activate Free Domain" | Badge: "Free"
DomainSelect > Domain Card (Paid) | Domain card when company has >= 2 active domains; requires ₹499 unlock | POST /api/company/domains/create-order + /verify-payment | "Activate Domain (₹499)" | Badge: "₹499"
DomainSelect > Domain Card (Active) | Subscribed domain card | None | Status: "Subscribed and Active" | Badge: "Active ✓"
DomainSelect > Request New Domain Form | Expandable form for requesting custom or niche assessment tracks | POST /api/company/domain-request | "Request a new domain" | Inputs: Domain Name, Notes | "Submit Request"
DomainSelect > Continue Button | Displayed when at least 1 domain is active; navigates to CompanyMain | None | "Continue to Candidate Workspace"

---

## 4. Admin Role

Screen > Feature | details | endpoint | exact text/value
Admin > Status in Mobile App | The mobile application contains no Admin screens or routes by design | None | "Web-Only by Design"
Admin > Deployed Admin Tools | Administrative dashboard (`admin-dashboard.html`), student database exports, manual payment verifications, and system migrations exist strictly on the web platform | None | Admin URL: `/admin-dashboard.html`

---

## 5. Shared Features & Screens

### 5.1 Real-Time Messaging (`src/screens/shared/ChatScreen.tsx`)
Screen > Feature | details | endpoint | exact text/value
Chat > Header | Screen header displaying partner name, college/company subtitle, and call action | None | "{targetName}" | "{subtitle}"
Chat > Call Action | Phone button opening native tel: dialer if partner contact is unlocked | None | Phone Icon -> `tel:{mobile}`
Chat > Conversations List | Inbox list of active conversations with partner avatars and last message preview | GET /api/chat/conversations | "{partner_name}" | "{last_message}" | "{timestamp}"
Chat > Message Bubble | Speech bubble aligned right (sender) or left (recipient) with timestamp | GET /api/chat/messages?with={id} | "{content}" | "{time}"
Chat > Message Input Bar | Text input with paper-plane send button | POST /api/chat/send | Placeholder: "Type a message..."
Chat > Start New Chat Modal | Modal for recruiters to search candidates and initiate interview outreach | None | "Start New Outreach" | Search candidates input
Chat > Empty State | Shown when candidate or recruiter has zero active chats | None | "No Messages Yet" | "Conversations with interviewers and candidates will appear here."

### 5.2 Hall of Fame (`src/screens/shared/HallOfFameScreen.tsx`)
Screen > Feature | details | endpoint | exact text/value
HallOfFame > Top Header | App bar with trophy icon and search input | None | "Placement Hall of Fame"
HallOfFame > Category Tabs | Filter placed students: All Placed, Tech & AI, Sales/HR/Finance | None | "All Placed ({count})" | "Tech & AI" | "Sales, HR & Finance"
HallOfFame > Candidate Honor Card | Placed student card with photo/monogram, name, college, degree, domain, placed company, and package | GET /api/hall-of-fame | "{name}" | "Placed at {company}" | "CTC: ₹{lpa} LPA"
HallOfFame > Cheer Action | Celebratory thumbs-up / cheer button incrementing interactive cheer counter | None | "Cheer / Celebrate" (Local state counter)
HallOfFame > Share Story Button | Native share sheet to share student success story | None | "Share Placement Story"
HallOfFame > Empty State | Shown if filter matches zero placed records | None | "No Placed Candidates in this Category"

### 5.3 Placement Preparation Hub (`src/screens/shared/ResourcesScreen.tsx`)
Screen > Feature | details | endpoint | exact text/value
Resources > Header | Screen app bar with back navigation | None | "Placement Prep Hub"
Resources > Filter Tabs | Filter kits: All Kits (6), Technical, Aptitude & MCQs, Interview Prep, Resume & Portfolio | None | "All Kits (6)" | "Technical" | "Aptitude" | "Interview" | "Resume"
Resources > Kit Card 1 | Python Full-Stack & Backend Mastery (Data Structures, FastAPI, SQL, Asyncio) | None | Badge: "Core Tech"
Resources > Kit Card 2 | Frontend & React Native Systems (Component lifecycle, navigation, offline cache) | None | Badge: "App Dev"
Resources > Kit Card 3 | Aptitude & Technical MCQ Speed Drill (Probability, deductions, OS, networks) | None | Badge: "PGI Standard"
Resources > Kit Card 4 | HR & Behavioral Interview Playbook (STAR method, negotiation, leadership) | None | Badge: "STAR Method"
Resources > Kit Card 5 | High-Impact Placement Resume Kit (ATS formatting, project metrics, action verbs) | None | Badge: "ATS Approved"
Resources > Kit Card 6 | Coding Round Test-Case Engineering (Edge cases, boundary testing, recursion) | None | Badge: "Live Round"
Resources > Practice Action | Action button on each kit navigating student to domain assessment screen | None | "Practice in Assessment"

### 5.4 Notifications Modal (`src/components/NotificationsModal.tsx`)
Screen > Feature | details | endpoint | exact text/value
Notifications > Modal Header | Header with bell icon, unread counter badge, and "Mark all as read" button | None | "Placement Notifications" | "{unreadCount} Unread" | "Mark all as read"
Notifications > Filter Tabs | Switch between All notifications and Unread only | None | "All ({count})" | "Unread ({count})"
Notifications > Notification Item | Notification card with categorized icon, title, message, timestamp, and deep link | None | Types: `assessment`, `shortlist`, `message`, `drive`, `selection`, `system`
Notifications > Notification Tap Action | Marks notification read, closes modal, and navigates to target screen | None | Routes: `Report`, `Chat`, `Jobs`, `HallOfFame`, `Candidates`, `Shortlists`

---

## 6. Rules, Constants & Hardcoded Value Flags

### 6.1 Pricing & Financial Constants
Rule / Constant | Mobile App Implementation | Backend Parity / Endpoint | Flag / Hardcoded?
Student Domain Unlock Fee | Defaults to ₹99 (or `fee` returned from server) | POST `/api/student/assessment/create-order` (`DOMAIN_UNLOCK_FEE_PAISE = 9900`) | Dynamic from API with fallback to 99
Student Retest Fee | ₹49 for re-attempting an already-assessed domain | POST `/api/student/assessment/create-order` with `type: 'retest'` (`RETEST_FEE_PAISE = 4900`) | Dynamic from API with fallback to 49
Company Domain Subscription Fee | ₹499 per domain for 3rd and 4th domains | POST `/api/company/domains/create-order` (`amount_paise = 49900`) | Dynamic from API with fallback to 499

### 6.2 Free Quota & Domain Limits
Rule / Constant | Mobile App Implementation | Backend Parity / Endpoint | Flag / Hardcoded?
Student 1-Free-Test Rule | Every student is permitted exactly 1 free assessment domain across the entire portal | Enforced via `accessData.free_domain` and `accessData.free_domain_available` | Verified server-side via `select-free-domain`
Technical Domain Closed Hiring Rule | Only Solar Engineering (`solar`) is open for assessments; SWE, DS, Cloud, Cyber, Mobile are locked with recruitment closed | Enforced in `AssessmentScreen.tsx` (`isTechClosed = category === 'tech' && d.id !== 'solar'`) and `backend/app.py` | Hardcoded closed set matches backend `CLOSED_TECH_DOMAINS`
Company 2-Free-Domain Rule | Companies are allocated their first 2 hiring domains completely free of charge | Enforced via `activeDomains.length < 2` calling `activateFreeDomain()` | Verified server-side via `_local_company_domains`
Company 4-Domain Maximum Cap | Companies can activate a maximum of 4 domains total (2 free + 2 paid) | Enforced via `canAddMore = activeDomains.length < maxDomains` (default 4) | Verified server-side in `create_company_domain_order`

### 6.3 Profile Strength Formula (`src/utils/profileStrength.ts`)
The mobile profile completeness score evaluates exactly 5 sections (20% each, maximum 100%):
1. **Basic Identity (20%)**: `full_name.trim().length > 1 && (mobile_number.length > 3 || email.length > 3)`
2. **Academic Credentials (20%)**: `college.trim().length > 2 && degree.trim().length > 1`
3. **Professional ATS Summary & Skills (20%)**: `resume_summary.trim().length > 10 || resume_skills.trim().length > 5`
4. **Experience & Projects (20%)**: `resume_projects.trim().length > 5 || resume_experience.trim().length > 5`
5. **Official Verification Media (20%)**: `Boolean(photo_url || resume_url)`

### 6.4 Assessment Domain Catalog
Domain ID | Display Name | Track Category | Icon | Hiring Status in App
`swe` | Software Engineering | Technical | SE | Closed (Recruitment Paused)
`ds` | Data Science & AI | Technical | DS | Closed (Recruitment Paused)
`cloud` | Cloud Computing | Technical | CC | Closed (Recruitment Paused)
`cyber` | Cybersecurity | Technical | CY | Closed (Recruitment Paused)
`mobile` | Mobile App Development | Technical | MA | Closed (Recruitment Paused)
`solar` | Solar Engineering | Technical | SO | **Active & Hiring** (Free or ₹99)
`hr` | HR & Talent Acquisition | Non-Technical | HR | **Active & Hiring** (Free or ₹99)
`quality_inspection` | Quality Inspection | Non-Technical | QI | **Active & Hiring** (Free or ₹99)
`marketing` | Marketing & Brand Management | Non-Technical | MK | **Active & Hiring** (Free or ₹99)
`sales` | Sales & Business Development | Non-Technical | SA | **Active & Hiring** (Free or ₹99)
`finance` | Finance & Accounting | Non-Technical | FN | **Active & Hiring** (Free or ₹99)
`ops` | Operations & Supply Chain | Non-Technical | OP | **Active & Hiring** (Free or ₹99)

---

## 7. States, Messages & Notices Inventory (Exact Strings)

### 7.1 Empty States
Screen | Exact Title | Exact Description | Exact Action Text
JobsScreen | "No Matching Companies Found" | "No corporate partners match your active search and filter criteria. Try adjusting your search keywords or resetting filters." | "Reset All Filters"
ApplicationsScreen (Student) | "No Placement Offers Yet" | "Corporate recruiters review student profiles and verified assessment scores directly. When a partner company shortlists your profile or extends an offer, it will appear here." | "View Partner Companies"
CompanyApplicationsScreen | "No Candidate Inquiries Yet" | "When qualified students are shortlisted or matched to your open placement roles, their profiles appear here." | None
ShortlistScreen | "No Candidates Shortlisted Yet" | "You have not shortlisted any student candidates yet. Browse the talent pool and tap the star icon on candidate cards to curate your interview shortlist." | "Browse Candidate Talent Pool"
ChatScreen | "No Messages Yet" | "You have no active message threads. When corporate recruiters initiate contact or candidates reply, conversations will appear here." | None
HallOfFameScreen | "No Placed Candidates" | "No candidates found matching this category filter." | None

### 7.2 Alerts & Confirmation Dialogs
Screen | Alert Title | Exact Alert Message Body
AssessmentScreen | "Hiring Closed" | "Recruitment is currently closed for {domain}.\n\nIn the Technical Track, Solar Engineering is the only domain currently accepting candidate assessments."
AssessmentScreen | "Choose {domain}?" | "From login, you are allowed only 1 free assessment across all domains.\n\nSelecting {domain} will assign this domain as your 1 free test, and all other domains will require an unlock fee of ₹{fee}.\n\nDo you want to confirm {domain}?"
AssessmentScreen | "Link Sent to Your Email" | "We have sent the desktop assessment link for {domain} to {email}.\n\nOpen it on your laptop to start testing."
AssessmentScreen | "Link Copied" | "Assessment link for {domain} copied to clipboard.\n\nOpen Google Chrome or Microsoft Edge on your computer to begin."
CompanyDomainSelectScreen | "Domain Limit Reached" | "You can select up to {maxDomains} domains (2 free + 2 paid)."
CompanyDomainSelectScreen | "Unlock {domain}?" | "You have already selected your 2 free domains. Activating {domain} requires a subscription fee of ₹{price}.\n\nDo you want to proceed to payment?"
CompanyDomainSelectScreen | "Free Domain Activated" | "{domain} is now active for your company account. You have {rem} more free domain available."
CompanyDomainSelectScreen | "Sign Out" | "Do you want to sign out and return to the login screen?"
usePayment Hook | "Native Payments Unavailable" | "Razorpay native module is not linked in standard Expo Go. Please run this build as an EAS development build or standalone build (APK/AAB)."
usePayment Hook | "Payment received? Refresh status" | "We could not reach the server to confirm verification immediately due to a network interruption. If your account was charged, our server webhook may have already processed and unlocked your domain."
usePayment Hook | "Payment Incomplete" | "Your payment was not completed. Please try again."

---

## 8. Access & Authorization Rules Matrix

Capability / Resource | Student Candidate | Corporate Recruiter | System Admin (Web)
Login & Registration | Allowed (`/api/auth/student/*`) | Allowed (`/api/auth/company/*`) | Allowed (`/api/admin/login`)
Take Proctored Assessment | Allowed (via Desktop Handoff link) | Blocked (Recruiters cannot test) | Blocked
Choose 1 Free Assessment Track | Allowed (1 free track per student) | N/A | Full bypass
View Assessment Scorecard & Violations | Allowed (Own scorecard only) | Allowed (For pre-screened candidates) | Full database access
View Partner Companies Directory | Allowed | Allowed | Full management
Upload Profile Portrait & PDF Resume | Allowed (`/api/student/upload-*`) | N/A | Full storage access
Browse Candidate Pool | Blocked | Allowed (Filtered by subscribed domains) | Full database access
Star / Shortlist Candidates | Blocked | Allowed (`/api/company/shortlist`) | Full database access
Unlock Candidate Phone / Email | N/A (Own contact visible) | Allowed (`/api/company/unlock-contact`) | Full unmasked view
Direct Chat Messaging | Allowed (With recruiters who outreach) | Allowed (With any candidate in domain) | Audit / Monitor logs
Toggle Recruitment Openings | Blocked | Allowed (`/api/company/openings`) | Full override
Subscribe to 3rd & 4th Hiring Domain | Blocked | Allowed (₹499 via Razorpay) | Unlimited domains

---

## 9. Payment Flows & Gateway Contracts

Flow | Purpose | Amount | Order Endpoint | Verification Endpoint | Unlock Action
Student Domain Unlock | Unlocks an assessment track after free domain used | ₹99 (`9900 paise`) | POST `/api/student/assessment/create-order` (`type: 'domain_unlock'`) | POST `/api/student/assessment/verify-payment` | Sets domain status to `unlocked` in student access map
Student Assessment Retest | Re-attempt an already completed assessment track | ₹49 (`4900 paise`) | POST `/api/student/assessment/create-order` (`type: 'retest'`) | POST `/api/student/assessment/verify-payment` | Resets assessment attempts and generates fresh test token
Company 3rd Domain | Activates 3rd hiring domain beyond 2 free domains | ₹499 (`49900 paise`) | POST `/api/company/domains/create-order` | POST `/api/company/domains/verify-payment` | Adds domain ID to company active domains list
Company 4th Domain | Activates 4th hiring domain beyond 2 free domains | ₹499 (`49900 paise`) | POST `/api/company/domains/create-order` | POST `/api/company/domains/verify-payment` | Adds domain ID to company active domains list

---

## 10. App-Only by Design

Features implemented exclusively in the mobile application to optimize touch ergonomics, hardware capabilities, and mobile workflows:

1. **Laptop Assessment Handoff Workflow**:
   - Assessments strictly require AI webcam proctoring, audio monitoring, full-screen lock, and keyboard coding which cannot be executed reliably within a mobile webview or Expo Go.
   - The mobile app implements a dedicated **Desktop Handoff Modal** providing one-tap **"Copy Assessment Link"**, **"Send link to my email"**, and native **"Share to Laptop via WhatsApp / App"**.
2. **Floating Pill Navigation Dock**:
   - A custom floating pill tab bar (`CustomTabBar` in `StudentNavigator.tsx`) with a soft blur, drop shadow, and 44px touch targets.
   - Automatically hides when the soft keyboard is displayed (`Keyboard.addListener`) to maximize form viewport height.
3. **Native Push Notification Channel**:
   - Android-specific notification channel (`PGI Placement Alerts`) registered via `expo-notifications` with MAX importance, custom vibration patterns, and `#006c49` LED color.
   - Pushes token to `/api/notifications/register-token` during session bootstrap.
4. **Direct Telephony Integration**:
   - Candidate cards and chat headers feature direct one-tap calling (`Linking.openURL('tel:{phone}')`) once recruiter unlocks contact details.
5. **Local Bundled Corporate Brand Logos**:
   - Local asset resolver (`LOCAL_COMPANY_LOGOS`) instantly renders high-resolution logos for partner firms (Novok, Kalyan Jewellers, Infosys BPM, Tata Strive, Muthoot Finance, Quess Corp, PGI) without incurring network egress from Supabase Storage.
6. **Optimistic Shortlist & Cheer Updates**:
   - Star/un-star candidate toggles and Hall of Fame cheer counters update optimistically in the UI with automatic rollback on network failure.
