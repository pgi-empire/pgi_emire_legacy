# PGI Job Portal - Mobile Application API Contract

This document serves as the single source of truth for the Mobile Application (Android/iOS) and Web Client integration with the PGI Job Portal backend. All business rules, validation constraints, pricing, and access permissions are enforced server-side.

---

## 1. System Configuration & Constants

### `GET /api/app-config`
Public, cacheable discovery endpoint providing all system constants, pricing rules, limits, supported domain catalog, dropdown options, and profile strength weights.

- **Method:** `GET`
- **Authentication:** None (Public)
- **Headers:** `Cache-Control: public, max-age=300` (5 minutes)
- **Response `200 OK`:**
  ```json
  {
    "prices": {
      "student_domain_unlock_inr": 99,
      "student_domain_unlock_paise": 9900,
      "student_retest_inr": 49,
      "student_retest_paise": 4900,
      "company_domain_inr": 1,
      "company_domain_paise": 100,
      "domain_unlock_price": 99,
      "retest_price": 49,
      "company_domain_price": 1,
      "currency": "INR"
    },
    "limits": {
      "company_max_domains": 2,
      "student_free_domains": 1,
      "assessment_mcq_time_limit_sec": 1500,
      "assessment_code_time_limit_sec": 900,
      "assessment_scenario_time_limit_sec": 480,
      "max_proctoring_violations": 3
    },
    "company_max_domains": 2,
    "domains": [
      {
        "key": "solar",
        "name": "Solar Engineering",
        "track": "technical",
        "open_for_assessment": true,
        "open_for_hiring": true,
        "icon": "SO",
        "desc": "EPC solar PV design, procurement, execution, commissioning, and QA/QC...",
        "areas": ["PV System Design & Engineering", "Procurement & Equipment Selection", "EPC Execution & Project Management", "Testing, Commissioning & QA/QC"]
      },
      {
        "key": "swe",
        "name": "Software Engineering",
        "track": "technical",
        "open_for_assessment": true,
        "open_for_hiring": true,
        "icon": "SE",
        "desc": "Full-stack development, algorithms, system architecture, and application design...",
        "areas": ["Data Structures", "Algorithms & Complexity", "OOP & Design Patterns", "Web & APIs"]
      },
      {
        "key": "ds",
        "name": "Data Science & AI",
        "track": "technical",
        "open_for_assessment": true,
        "open_for_hiring": true,
        "icon": "DS",
        "desc": "Machine learning, statistical analysis, Python processing, and neural networks...",
        "areas": ["Statistics & Probability", "Machine Learning Basics", "Data Processing with Python", "Neural Networks & Deep Learning"]
      },
      {
        "key": "cloud",
        "name": "Cloud Computing",
        "track": "technical",
        "open_for_assessment": true,
        "open_for_hiring": true,
        "icon": "CC",
        "desc": "AWS/Azure infrastructure, DevOps pipelines, containerization, and networking...",
        "areas": ["Cloud Service Models", "Networking Fundamentals", "Storage & Databases", "Cloud Security"]
      },
      {
        "key": "cyber",
        "name": "Cybersecurity",
        "track": "technical",
        "open_for_assessment": true,
        "open_for_hiring": true,
        "icon": "CY",
        "desc": "Threat detection, network defense, ethical hacking, and secure system design...",
        "areas": ["Authentication & Access Control", "Threats & Attacks", "Cryptography Basics", "Application Security"]
      },
      {
        "key": "mobile",
        "name": "Mobile App Development",
        "track": "technical",
        "open_for_assessment": true,
        "open_for_hiring": true,
        "icon": "MA",
        "desc": "Native and cross-platform apps for Android & iOS, UI performance, and app architecture...",
        "areas": ["Android & iOS Fundamentals", "Mobile UI/UX", "App Lifecycle & Performance", "APIs & Local Storage"]
      },
      {
        "key": "hr",
        "name": "HR & Talent Acquisition",
        "track": "non_technical",
        "open_for_assessment": true,
        "open_for_hiring": true,
        "icon": "HR",
        "desc": "Recruitment, onboarding, employee relations, and talent management fundamentals...",
        "areas": ["Recruitment & Onboarding", "Employee Engagement & Relations", "Performance Management", "HR Policy & Compliance"]
      },
      {
        "key": "quality_inspection",
        "name": "Quality Inspection",
        "track": "non_technical",
        "open_for_assessment": true,
        "open_for_hiring": true,
        "icon": "QI",
        "desc": "Quality control, incoming inspection, sampling standards, defect analysis, and QA documentation...",
        "areas": ["Inspection Standards", "Sampling Plans", "Defect Categorization", "Quality Documentation"]
      },
      {
        "key": "marketing",
        "name": "Marketing & Brand Management",
        "track": "non_technical",
        "open_for_assessment": true,
        "open_for_hiring": true,
        "icon": "MK",
        "desc": "Brand strategy, digital marketing, campaigns, and customer engagement...",
        "areas": ["Marketing Fundamentals", "Digital Marketing & SEO", "Marketing Metrics & Analytics", "Content & Brand Strategy"]
      },
      {
        "key": "sales",
        "name": "Sales & Business Development",
        "track": "non_technical",
        "open_for_assessment": true,
        "open_for_hiring": true,
        "icon": "SA",
        "desc": "Lead generation, negotiation, client relationships, and closing deals...",
        "areas": ["Sales Process & Pipeline", "Prospecting & Lead Generation", "Negotiation & Closing", "Sales Metrics & CRM"]
      },
      {
        "key": "finance",
        "name": "Finance & Accounting",
        "track": "non_technical",
        "open_for_assessment": true,
        "open_for_hiring": true,
        "icon": "FN",
        "desc": "Financial statements, bookkeeping, budgeting, and analysis fundamentals...",
        "areas": ["Financial Statements", "Accounting Principles", "Financial Ratios & Analysis", "Budgeting & Corporate Finance"]
      },
      {
        "key": "ops",
        "name": "Operations & Supply Chain",
        "track": "non_technical",
        "open_for_assessment": true,
        "open_for_hiring": true,
        "icon": "OP",
        "desc": "Logistics, process efficiency, inventory management, and vendor coordination...",
        "areas": ["Inventory & Demand Planning", "Process Improvement", "Logistics & Distribution", "Quality & Supply Chain Metrics"]
      },
      {
        "key": "video",
        "name": "Video Editing",
        "track": "non_technical",
        "open_for_assessment": true,
        "open_for_hiring": true,
        "icon": "VE",
        "desc": "Cutting, color grading, audio mixing, motion graphics, and delivery workflows for professional video editors...",
        "areas": ["Editing Fundamentals & Workflow", "Software & Tools", "Color Grading & Audio", "Motion & Delivery"]
      }
    ],
    "salary_expectations": [
      {"value": "1-3 LPA", "label": "1-3 LPA (Entry Level Trainee)"},
      {"value": "3-5 LPA", "label": "3-5 LPA (Junior Associate)"},
      {"value": "5-8 LPA", "label": "5-8 LPA (Core Engineering)"},
      {"value": "8+ LPA", "label": "8+ LPA (Premium R&D)"}
    ],
    "employment_types": [
      {"value": "Fresher", "label": "Fresher"},
      {"value": "Experienced", "label": "Experienced"}
    ],
    "application_statuses": [
      "applied",
      "reviewed",
      "shortlisted",
      "selected",
      "rejected"
    ],
    "assessment_statuses": [
      "eligible",
      "failed",
      "null"
    ],
    "profile_strength": {
      "field_weights": {
        "name": 10,
        "college": 10,
        "degree": 10,
        "mobile": 10,
        "age": 5,
        "salary": 5,
        "photo": 10,
        "summary": 15,
        "skills": 15,
        "projects_or_experience": 15
      },
      "minimum_lengths": {
        "name": 2,
        "college": 3,
        "degree": 2,
        "mobile": 10,
        "age": 18,
        "summary": 25,
        "skills": 10,
        "projects": 15,
        "experience": 15
      },
      "formula_rules": {
        "projects_experience_rule": "projects >= 15 and experience >= 15 awards 15%; either projects >= 15 or experience >= 15 awards 10%",
        "photo_rule": "Non-placeholder, non-SVG URL > 20 chars awards 10%"
      }
    },
    "key_id": "rzp_live_xxxxxxxxxxxxxx",
    "razorpay_key_id": "rzp_live_xxxxxxxxxxxxxx"
  }
  ```

---

### `GET /api/pricing`
Returns live payment pricing and the active Razorpay key ID.

- **Method:** `GET`
- **Authentication:** None (Public)
- **Response `200 OK`:**
  ```json
  {
    "student_domain_unlock_inr": 99,
    "student_retest_inr": 49,
    "company_domain_inr": 1,
    "domain_unlock_price": 99,
    "domain_unlock_fee_paise": 9900,
    "retest_price": 49,
    "retest_fee_paise": 4900,
    "company_domain_price": 1,
    "company_domain_fee_paise": 100,
    "currency": "INR",
    "key_id": "rzp_live_xxxxxxxxxxxxxx",
    "razorpay_key_id": "rzp_live_xxxxxxxxxxxxxx"
  }
  ```

---

## 2. Authentication & Access Requests

### `POST /api/auth/student/signup`
Creates a student account in Supabase Auth and seeds a candidate profile.

- **Method:** `POST`
- **Authentication:** None (Public)
- **Request Body:**
  ```json
  {
    "full_name": "Arun Kumar",
    "email": "arun@student.com",
    "password": "Password123",
    "mobile_number": "9876543210",
    "college": "PGI Engineering College",
    "degree": "B.Tech Computer Science",
    "age": 22
  }
  ```
- **Response `200 OK`:**
  ```json
  {
    "user_id": "4ca6ed48-c318-4caf-b863-2fa16642df6c",
    "email": "arun@student.com",
    "full_name": "Arun Kumar",
    "message": "Account created. Please verify your email or sign in."
  }
  ```
- **Error Codes:**
  - `422 Unprocessable Entity`: Missing fields or password under 6 characters.
  - `400 Bad Request`: Email already registered.

---

### `POST /api/auth/student/login`
Authenticates a student and returns Supabase session JWT tokens.

- **Method:** `POST`
- **Authentication:** None (Public)
- **Request Body:**
  ```json
  {
    "email": "arun@student.com",
    "password": "Password123"
  }
  ```
- **Response `200 OK`:**
  ```json
  {
    "access_token": "eyJhbGciOi...",
    "refresh_token": "def5020...",
    "token_type": "bearer",
    "expires_in": 3600,
    "role": "student",
    "user": {
      "id": "4ca6ed48-c318-4caf-b863-2fa16642df6c",
      "email": "arun@student.com"
    }
  }
  ```
- **Error Codes:**
  - `401 Unauthorized`: Invalid credentials.

---

### `POST /api/auth/forgot-password`
Sends password reset email link to student.

- **Method:** `POST`
- **Request Body:** `{"email": "student@example.com"}`
- **Response `200 OK`:** `{"message": "If that email exists in our system, a password reset link has been sent."}`

---

### `POST /api/auth/reset-password`
Updates password using reset session.

- **Method:** `POST`
- **Request Body:** `{"access_token": "...", "password": "NewPassword123"}`
- **Response `200 OK`:** `{"message": "Password updated successfully."}`

---

### `POST /api/auth/company/login`
Authenticates a corporate recruiter.

- **Method:** `POST`
- **Request Body:** `{"email": "recruiter@partner.com", "password": "Password123"}`
- **Response `200 OK`:**
  ```json
  {
    "access_token": "eyJhbGciOi...",
    "refresh_token": "...",
    "role": "company",
    "company_id": "b18274d8-...",
    "company_name": "Acme Technologies",
    "user": {"id": "...", "email": "recruiter@partner.com"}
  }
  ```

---

### `POST /api/company/request-access` *(Alias: `POST /api/auth/request-access`)*
Public access request submitted by new hiring companies.
> *Note on Alias: Added `POST /api/auth/request-access` as an alias to `POST /api/company/request-access` for mobile app parity.*

- **Method:** `POST`
- **Paths:** `/api/company/request-access` or `/api/auth/request-access`
- **Request Body:**
  ```json
  {
    "company_name": "TCS Innovations",
    "email": "hr@tcs.com",
    "website": "https://tcs.com",
    "contact_number": "9840123456",
    "location": "Chennai, India"
  }
  ```
- **Response `200 OK`:** `{"message": "Request submitted."}`
- **Error Codes:** `422 Unprocessable Entity` (missing required fields).

---

## 3. Student Profile & Profile Strength

### `GET /api/student/me`
Retrieves student profile with real-time computed profile strength.

- **Method:** `GET`
- **Authentication:** `Bearer <JWT_TOKEN>`
- **Response `200 OK`:**
  ```json
  {
    "profile": {
      "id": "4ca6ed48-c318-4caf-b863-2fa16642df6c",
      "full_name": "Arun Kumar",
      "email": "arun@student.com",
      "mobile_number": "9876543210",
      "college": "PGI Engineering College",
      "degree": "B.Tech Computer Science",
      "age": 22,
      "employment_type": "Fresher",
      "salary_expectation": "5-8 LPA",
      "resume_summary": "Full stack engineer with deep backend expertise in Python and distributed systems.",
      "resume_skills": "Python, TypeScript, SQL, Docker, FastAPI",
      "resume_experience": "6-month internship building scalable APIs.",
      "resume_projects": "Built real-time WebRTC proctoring engine with AI defect detection.",
      "photo_url": "https://storage.googleapis.com/.../photo.webp",
      "resume_url": "https://storage.googleapis.com/.../resume.pdf",
      "assessment_status": "eligible",
      "free_domain": "swe",
      "free_test_used": true,
      "is_placed": false,
      "profile_strength": 100
    },
    "profile_strength": {
      "score": 100,
      "percentage": 100,
      "is_complete": true,
      "breakdown": {
        "name": 10,
        "college": 10,
        "degree": 10,
        "mobile": 10,
        "age": 5,
        "salary": 5,
        "photo": 10,
        "summary": 15,
        "skills": 15,
        "projects_experience": 15
      },
      "missing_fields": []
    }
  }
  ```

---

### `GET /api/student/profile-strength`
Dedicated calculation endpoint for mobile profile strength meter.

- **Method:** `GET`
- **Authentication:** `Bearer <JWT_TOKEN>`
- **Response `200 OK`:** Same `profile_strength` object as above.

---

### `PUT /api/student/profile`
Updates profile information.

- **Method:** `PUT`
- **Authentication:** `Bearer <JWT_TOKEN>`
- **Request Body:**
  ```json
  {
    "full_name": "Arun Kumar",
    "mobile_number": "9876543210",
    "college": "PGI Engineering College",
    "degree": "B.Tech Computer Science",
    "age": 22,
    "salary_expectation": "5-8 LPA",
    "employment_type": "Fresher",
    "resume_summary": "Full stack engineer...",
    "resume_skills": "Python, TypeScript...",
    "resume_experience": "...",
    "resume_projects": "..."
  }
  ```
- **Response `200 OK`:** `{"message": "Profile updated.", "profile": {...}}`

---

### File Upload Endpoints
- **Upload Photo:** `POST /api/student/upload-photo` (Multipart field `photo` | Auto-converted to WebP, max 512px) -> `{"photo_url": "...", "message": "Photo uploaded."}`
- **Upload Resume:** `POST /api/student/upload-resume` (Multipart field `resume` | PDF/DOCX) -> `{"resume_url": "...", "message": "Resume uploaded."}`
- **Upload Company Logo:** `POST /api/company/logo` (Multipart field `logo`) -> `{"logo_url": "...", "message": "Logo uploaded."}`

---

## 4. Student Assessment & Placements

### `GET /api/student/assessment/access` *(Alias: `GET /api/student/assessment-access`)*
Returns eligibility and unlock status across all 13 assessment domains.

- **Method:** `GET`
- **Authentication:** `Bearer <JWT_TOKEN>`
- **Query Parameter (optional):** `domain=swe`
- **Response `200 OK`:**
  ```json
  {
    "free_domain": "swe",
    "domains": [
      {
        "id": "swe",
        "name": "Software Engineering",
        "category": "tech",
        "status": "unlocked",
        "price": 0
      },
      {
        "id": "ds",
        "name": "Data Science & AI",
        "category": "tech",
        "status": "locked",
        "price": 99
      }
    ],
    "domain_status": {
      "swe": "unlocked",
      "ds": "locked"
    },
    "allowed": true,
    "free": false,
    "fee": 0
  }
  ```

---

### `POST /api/student/select-free-domain`
Explicitly locks in the student's 1 free assessment domain across the portal.
> *Note: New endpoint added to support mobile choice before opening assessment.*

- **Method:** `POST`
- **Authentication:** `Bearer <JWT_TOKEN>`
- **Request Body:** `{"domain": "swe"}`
- **Response `200 OK`:**
  ```json
  {
    "message": "Free domain 'swe' selected successfully.",
    "free_domain": "swe",
    "success": true
  }
  ```
- **Error Codes:**
  - `400 Bad Request`: When student attempts to select a different domain after already choosing one (`"You have already selected 'swe' as your free domain. Only one free domain is permitted across our entire portal."`).
  - `422 Unprocessable Entity`: Missing `domain` parameter.

---

### `POST /api/student/send-assessment-link`
Dispatches desktop web assessment link with webcam proctoring to student's email and notification inbox.

- **Method:** `POST`
- **Authentication:** `Bearer <JWT_TOKEN>`
- **Request Body:** `{"domain": "swe"}`
- **Response `200 OK`:**
  ```json
  {
    "message": "Assessment link for Software Engineering has been sent to your registered email (arun@student.com).",
    "email": "arun@student.com",
    "domain": "swe",
    "assessment_url": "https://jobportal.plantgreeninertia.com/technical-assessment.html?domain=swe&email=arun%40student.com"
  }
  ```

---

### `POST /api/student/confirm-placement`
Student accepts verified placement offer from recruiter.

- **Method:** `POST`
- **Authentication:** `Bearer <JWT_TOKEN>`
- **Request Body:** `{"company_id": "b18274d8-..."}`
- **Response `200 OK`:**
  ```json
  {
    "success": true,
    "message": "Placement successfully confirmed! Congratulations on your new role."
  }
  ```

---

## 5. Dashboard & Public Portals

### `GET /api/dashboard/companies`
Approved corporate hiring partners.

- **Method:** `GET`
- **Authentication:** None (Public, cached 60s)
- **Response `200 OK`:**
  ```json
  {
    "companies": [
      {
        "id": "1",
        "name": "Tata Consultancy Services",
        "logo_url": "/assets/logos/tcs.png",
        "industry": "Information Technology",
        "location": "Pan India",
        "is_hiring": true
      }
    ]
  }
  ```

---

### `GET /api/dashboard/drives`
Upcoming campus recruitment drives.

- **Method:** `GET`
- **Authentication:** None (Public, cached 60s)
- **Response `200 OK`:**
  ```json
  {
    "drives": [
      {
        "id": "drv_1",
        "company_name": "Cognizant",
        "role": "Programmer Analyst Trainee",
        "batch": "2026",
        "salary_package": "4.5 - 6.5 LPA",
        "date": "2026-12-01",
        "domains": ["Software Engineering", "Cloud Computing"]
      }
    ]
  }
  ```

---

### `GET /api/hall-of-fame`
Placed students showcase.

- **Method:** `GET`
- **Authentication:** None (Public, cached 60s)
- **Response `200 OK`:**
  ```json
  {
    "hall_of_fame": [
      {
        "student_name": "Priya R",
        "college": "PSG College of Technology",
        "company_name": "Amazon",
        "package": "14.5 LPA",
        "domain": "Software Engineering",
        "batch": "2026"
      }
    ]
  }
  ```

---

### `GET /api/student/applications`
Submitted corporate applications for logged-in student.

- **Method:** `GET`
- **Authentication:** `Bearer <JWT_TOKEN>`
- **Response `200 OK`:**
  ```json
  {
    "applications": [
      {
        "id": "app_1",
        "company_id": "comp_1",
        "company_name": "Zoho Corporation",
        "logo_url": "/assets/logos/zoho.png",
        "role": "Software Developer",
        "created_at": "2026-11-20T10:30:00Z"
      }
    ]
  }
  ```

---

## 6. Corporate Recruiter Portal

### Company Domains & Limits
- **Max Domains:** Strictly 2 active hiring domains allowed per company.
- **Pricing:** No free domains for companies. Every domain requires paid subscription via Razorpay (`COMPANY_DOMAIN_PRICE`, default ₹1 or configured INR).
- **Domain Subscription Endpoints:**
  - `GET /api/company/domains`: Returns active domains, remaining slots (max 2), and price.
  - `POST /api/company/domains/create-order`: Creates Razorpay order for domain subscription (`amount: 100` paise).
  - `POST /api/company/domains/verify-payment`: Verifies HMAC SHA256 payment signature and activates domain.
  - `POST /api/company/domains/remove`: Removes active domain to free up a slot.
  - `POST /api/company/domain-requests`: Submits request for new domain not in catalog (`requested_domain_name`, `note`).

---

### Candidates & Recruiter Actions
- `GET /api/company/candidates`: Paginated verified candidate profiles filtered to subscribed domains.
  - Query parameters: `domain`, `limit` (default 25, max 100), `offset`, `search`, `emp_type`, `salary`.
  - Response: `{"candidates": [...], "total": 120, "has_more": true}`
- `GET /api/company/applications`: Candidates who expressed direct interest.
- `GET /api/company/shortlist`: Returns array of shortlisted student IDs.
- `POST /api/company/shortlist`: Body: `{"student_id": "..."}` -> Adds candidate to shortlist.
- `DELETE /api/company/shortlist/<student_id>`: Removes candidate from shortlist.
- `POST /api/company/unlock-contact`: Body: `{"student_id": "..."}` -> Reveals candidate phone number and email (only allowed for candidates within subscribed domains).
- `POST /api/company/select-candidate`: Body: `{"student_id": "..."}` -> Issues formal placement selection offer.
- `GET /api/company/openings`: `{"openings_enabled": true}`.
- `PUT /api/company/openings`: Body: `{"is_hiring": true}`.

---

## 7. Real-Time Chat & Notifications

### `GET /api/chat/conversations`
List conversation threads for logged-in user (student or company recruiter).

- **Method:** `GET`
- **Authentication:** `Bearer <JWT_TOKEN>`
- **Response `200 OK`:**
  ```json
  {
    "conversations": [
      {
        "partner_id": "comp_123",
        "partner_name": "Zoho Recruiter",
        "subtitle": "Software Engineering",
        "last_message": "We would like to schedule a technical round.",
        "last_message_at": "2026-11-24T08:00:00Z",
        "logo_url": "/assets/logos/zoho.png"
      }
    ]
  }
  ```

---

### `GET /api/chat/messages`
Retrieves chat message history with specific partner.

- **Method:** `GET`
- **Authentication:** `Bearer <JWT_TOKEN>`
- **Query Parameter:** `partner_id=<id>` (or `student_id` / `company_id`)
- **Response `200 OK`:**
  ```json
  {
    "messages": [
      {
        "id": "msg_1",
        "company_id": "comp_123",
        "student_id": "stu_456",
        "sender_role": "company",
        "body": "Hello Arun, congratulations on clearing the SWE assessment!",
        "created_at": "2026-11-24T07:45:00Z"
      }
    ]
  }
  ```

---

### `POST /api/chat/send` *(Alias for `POST /api/chat/messages`)*
Sends a chat message in an authorized thread.
> *Note on Alias: Added `POST /api/chat/send` as an alias to `POST /api/chat/messages`.*

- **Method:** `POST`
- **Paths:** `/api/chat/send` or `/api/chat/messages`
- **Authentication:** `Bearer <JWT_TOKEN>`
- **Request Body:**
  ```json
  {
    "partner_id": "comp_123",
    "message": "Thank you! I am available on Thursday morning."
  }
  ```
- **Response `200 OK`:**
  ```json
  {
    "message": {
      "id": "msg_2",
      "company_id": "comp_123",
      "student_id": "stu_456",
      "sender_role": "student",
      "body": "Thank you! I am available on Thursday morning.",
      "created_at": "2026-11-24T08:02:00Z"
    }
  }
  ```
- **Error Codes:**
  - `403 Forbidden`: Student attempting to message a company before the company initiates the thread.
  - `422 Unprocessable Entity`: Missing `message` or `partner_id`.

---

### `POST /api/notifications/register-token`
Registers native mobile push device token (FCM / APNs / Expo).

- **Method:** `POST`
- **Authentication:** `Bearer <JWT_TOKEN>`
- **Request Body:**
  ```json
  {
    "token": "ExponentPushToken[xxxxxxxxxxxxxxxxxxxxxx]",
    "platform": "android"
  }
  ```
- **Response `200 OK`:** `{"message": "Token registered."}`
- **Error Codes:** `422 Unprocessable Entity` (missing token).

---

## 8. Summary of Aliases and Parity Endpoints

| Requested Path | Existing / Base Path | Status | Action Taken |
|---|---|---|---|
| `POST /api/auth/request-access` | `POST /api/company/request-access` | Missing | Added `@app.route("/api/auth/request-access")` alias |
| `POST /api/chat/send` | `POST /api/chat/messages` | Missing | Added `@app.route("/api/chat/send")` alias |
| `POST /api/student/select-free-domain` | N/A | Missing | Implemented explicit free domain lock-in endpoint |
| `POST /api/company/domains/select` | N/A | Removed | Removed per business rule: no free company domains |
| `GET /api/app-config` | N/A | New | Added dynamic centralized rules & catalog endpoint |
| `GET /api/student/profile-strength` | Inlined in `calcProfileStrength` | New | Added standalone endpoint + inlined in `/api/student/me` |
