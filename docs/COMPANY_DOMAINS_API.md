# Company Domains API Documentation

**Project:** PGI Placement Portal  
**Target:** Mobile App Backend Integration & Website Frontend  
**Base URL:** `https://jobportal.plantgreeninertia.com` (Production) / `http://127.0.0.1:8000` (Local Dev)  
**Authentication:** Bearer token (`Authorization: Bearer <JWT>`) obtained from `/api/auth/company/login`.

---

## 1. Overview & Business Rules

1. **Subscription Quota:** Each company can subscribe to a maximum of **2 domains** across all categories.
2. **Domain Tracks:** 
   - **Technical Track Domains (6):** `swe`, `ds`, `cloud`, `cyber`, `mobile`, `solar`
   - **Non-Technical Track Domains (7):** `hr`, `quality_inspection`, `marketing`, `sales`, `finance`, `ops`, `video`
3. **Pay-Per-Domain:** Each domain is paid separately via Razorpay. Pricing is configured via server environment variable `COMPANY_DOMAIN_PRICE` (default: ₹1, later ₹149). Amounts in Razorpay checkout are provided in paise (`price * 100`).
4. **Signature Verification:** A domain is activated strictly after server-side HMAC SHA-256 signature verification.
5. **Candidate Access Control:**
   - Companies only see candidates who have cleared/completed an assessment in one of their active subscribed domains.
   - Companies with 0 active domains receive an empty list (`candidates: []`) with `domains_required: true`.
   - Direct requests to access reports (`/api/company/student-report/<student_id>`), unlock contacts (`/api/company/unlock-contact`), or shortlist (`/api/company/shortlist`) candidates outside subscribed domains return **HTTP 403 Forbidden**.
6. **Domain Requests:** Companies can submit custom domain requests with a name and note if their specialization is not listed.

---

## 2. Domain Catalog Reference

| Domain Key (`domain`) | Domain Name | Track | Description |
| :--- | :--- | :--- | :--- |
| `swe` | Software Engineering | Technical | Full-stack development, algorithms, system architecture, and API design. |
| `ds` | Data Science & AI | Technical | Machine learning, statistical analysis, Python data processing, and deep learning. |
| `cloud` | Cloud Computing | Technical | AWS/Azure infrastructure, DevOps pipelines, containerization, and networking. |
| `cyber` | Cybersecurity | Technical | Threat detection, network defense, ethical hacking, and secure architecture. |
| `mobile` | Mobile App Development | Technical | Android & iOS native and cross-platform apps, UI performance, and storage. |
| `solar` | Solar Engineering | Technical | EPC solar PV design, procurement, execution, commissioning, and QA/QC. |
| `hr` | HR & Talent Acquisition | Non-Technical | Recruitment, onboarding, employee relations, and talent management. |
| `quality_inspection` | Quality Inspection | Non-Technical | Quality control, incoming inspection, sampling standards, defect analysis, and QA docs. |
| `marketing` | Marketing & Brand Management | Non-Technical | Brand strategy, digital marketing, campaigns, SEO, and analytics. |
| `sales` | Sales & Business Development | Non-Technical | Lead generation, pipeline management, negotiation, and CRM. |
| `finance` | Finance & Accounting | Non-Technical | Financial statements, accounting principles, ratios, and corporate budgeting. |
| `ops` | Operations & Supply Chain | Non-Technical | Logistics, process efficiency, inventory planning, and vendor coordination. |
| `video` | Video Editing | Non-Technical | Cutting, color grading, audio mixing, motion graphics, and delivery workflows. |

---

## 3. Endpoints

### 3.1 Get Company Subscribed Domains & Catalog
Retrieves the logged-in company's active domains, remaining subscription slots, current per-domain price, and the full domain catalog with activation status.

- **Method:** `GET`
- **Path:** `/api/company/domains`
- **Auth Required:** Yes (`role: company`)
- **Headers:** `Authorization: Bearer <TOKEN>`
- **Request Body:** None

#### Response `200 OK`
```json
{
  "active_domains": ["swe"],
  "remaining_slots": 1,
  "max_domains": 2,
  "price": 1,
  "domains": [
    {
      "id": "swe",
      "name": "Software Engineering",
      "category": "tech",
      "icon": "SE",
      "desc": "Full-stack development, algorithms, system architecture, and application design.",
      "is_active": true
    },
    {
      "id": "hr",
      "name": "HR & Talent Acquisition",
      "category": "nontech",
      "icon": "HR",
      "desc": "Recruitment, onboarding, employee relations, and talent management fundamentals.",
      "is_active": false
    }
  ]
}
```

#### Error Responses
- `401 Unauthorized`: Token missing or expired.
- `403 Forbidden`: Authenticated user is not a company.

---

### 3.2 Create Domain Subscription Payment Order
Creates a Razorpay payment order for subscribing to a hiring domain. Enforces the server-side maximum limit of 2 domains (counting active domains + unpaid pending checkout orders).

- **Method:** `POST`
- **Path:** `/api/company/domains/create-order`
- **Auth Required:** Yes (`role: company`)
- **Headers:** 
  - `Authorization: Bearer <TOKEN>`
  - `Content-Type: application/json`
- **Request Body:**
```json
{
  "domain": "swe"
}
```

#### Response `200 OK`
```json
{
  "order_id": "order_MNOP12345678",
  "id": "order_MNOP12345678",
  "amount": 100,
  "amount_paise": 100,
  "currency": "INR",
  "key": "rzp_test_xxxxxx",
  "domain": "swe",
  "price_inr": 1
}
```

#### Error Responses
- `400 Bad Request`:
  - `{"error": "This domain is already active for your company."}`
  - `{"error": "Maximum of 2 domains allowed per company."}`
  - `{"error": "Maximum of 2 domains allowed per company (including pending orders)."}`
  - `{"error": "Invalid domain 'invalid_key'."}`
- `422 Unprocessable Entity`: `{"error": "domain is required."}`

---

### 3.3 Verify Domain Subscription Payment
Verifies the cryptographic HMAC SHA-256 signature returned by Razorpay after payment. On success, permanently activates the domain for the company. Handles duplicate callbacks idempotently.

- **Method:** `POST`
- **Path:** `/api/company/domains/verify-payment`
- **Auth Required:** Yes (`role: company`)
- **Headers:** 
  - `Authorization: Bearer <TOKEN>`
  - `Content-Type: application/json`
- **Request Body:**
```json
{
  "razorpay_order_id": "order_MNOP12345678",
  "razorpay_payment_id": "pay_QRST87654321",
  "razorpay_signature": "6b72a4...",
  "domain": "swe"
}
```

#### Response `200 OK` (First Activation)
```json
{
  "message": "Domain swe activated successfully.",
  "active_domains": ["swe"],
  "remaining_slots": 1,
  "domain": "swe",
  "success": true
}
```

#### Response `200 OK` (Duplicate / Repeated Callback - Idempotent)
```json
{
  "message": "Domain swe is already active.",
  "active_domains": ["swe"],
  "remaining_slots": 1,
  "domain": "swe",
  "success": true
}
```

#### Error Responses
- `400 Bad Request`: 
  - `{"error": "Payment verification failed."}` (Invalid HMAC SHA-256 signature)
  - `{"error": "Maximum of 2 domains allowed per company."}`
- `422 Unprocessable Entity`: `{"error": "Missing payment details."}`

---

### 3.4 Submit Domain Request
Allows a company to request an unlisted domain or custom specialization. Saves to `company_domain_requests` with status `pending`.

- **Method:** `POST`
- **Path:** `/api/company/domain-requests`
- **Auth Required:** Yes (`role: company`)
- **Headers:** 
  - `Authorization: Bearer <TOKEN>`
  - `Content-Type: application/json`
- **Request Body:**
```json
{
  "requested_domain_name": "Rust Systems Programming",
  "note": "Looking to hire backend systems engineers skilled in Tokio and WebAssembly."
}
```

#### Response `201 Created`
```json
{
  "message": "Request sent to admin.",
  "request": {
    "id": "e4b3c2a1-0000-0000-0000-000000000000",
    "company_id": "c1a2b3c4-0000-0000-0000-000000000000",
    "requested_domain_name": "Rust Systems Programming",
    "note": "Looking to hire backend systems engineers skilled in Tokio and WebAssembly.",
    "status": "pending",
    "created_at": "2026-11-23T13:30:00.000Z"
  }
}
```

#### Error Responses
- `422 Unprocessable Entity`: `{"error": "requested_domain_name is required."}`

---

### 3.5 Candidate Listing (Domain Filtered)
Retrieves verified candidates eligible for hiring. Automatically filters candidates on the server: only candidates who completed an assessment in one of the company's active domains are returned.

- **Method:** `GET`
- **Path:** `/api/company/candidates`
- **Auth Required:** Yes (`role: company`)
- **Headers:** `Authorization: Bearer <TOKEN>`
- **Request Body:** None

#### Response `200 OK` (Company with Active Domains)
```json
{
  "candidates": [
    {
      "id": "stu_12345678",
      "full_name": "Alice Developer",
      "college": "PGI Engineering Institute",
      "degree": "B.Tech Computer Science",
      "age": 22,
      "qualified_domain": "swe",
      "round1_correct": 9,
      "round1_total": 10,
      "round2_correct": 1,
      "round2_total": 1,
      "employment_type": "Fresher",
      "salary_expectation": "3-5 LPA",
      "is_placed": false
    }
  ],
  "active_domains": ["swe"]
}
```

#### Response `200 OK` (Company with 0 Active Domains)
```json
{
  "candidates": [],
  "active_domains": [],
  "domains_required": true,
  "message": "Please select up to 2 hiring domains to view verified candidates."
}
```

---

### 3.6 Candidate Student Report (Domain Gated)
Fetches the full test performance breakdown and proctor audit report for a student.

- **Method:** `GET`
- **Path:** `/api/company/student-report/<student_id>`
- **Auth Required:** Yes (`role: company`)
- **Headers:** `Authorization: Bearer <TOKEN>`

#### Response `200 OK`
Returns the complete report object (scores, section breakdown, attempts, violations).

#### Error Responses
- `403 Forbidden`: `{"error": "Access to candidate outside subscribed domains is forbidden."}`
- `404 Not Found`: Candidate report not found.

---

### 3.7 Unlock Candidate Contact (Domain Gated)
Reveals a candidate's mobile number and email. Restricted to candidates within the company's subscribed domains.

- **Method:** `POST`
- **Path:** `/api/company/unlock-contact`
- **Auth Required:** Yes (`role: company`)
- **Headers:** 
  - `Authorization: Bearer <TOKEN>`
  - `Content-Type: application/json`
- **Request Body:**
```json
{
  "student_id": "stu_12345678"
}
```

#### Response `200 OK`
```json
{
  "mobile_number": "+91 9876543210",
  "email": "candidate@example.com"
}
```

#### Error Responses
- `403 Forbidden`: `{"error": "Access to candidate outside subscribed domains is forbidden."}`
- `422 Unprocessable Entity`: `{"error": "student_id required."}`

---

### 3.8 Shortlist Candidate (Domain Gated)
Stars a candidate on the company dashboard.

- **Method:** `POST`
- **Path:** `/api/company/shortlist`
- **Auth Required:** Yes (`role: company`)
- **Request Body:**
```json
{
  "student_id": "stu_12345678"
}
```

#### Response `200 OK`
```json
{
  "message": "Shortlisted."
}
```

#### Error Responses
- `403 Forbidden`: `{"error": "Access to candidate outside subscribed domains is forbidden."}`

---

## 4. Admin Management Endpoints

### 4.1 List Company Domain Requests
- **Method:** `GET`
- **Path:** `/api/admin/company-domain-requests`
- **Auth Required:** Admin Secret (`X-Admin-Secret: <ADMIN_SECRET>`)
- **Response `200 OK`:**
```json
{
  "requests": [
    {
      "id": "e4b3c2a1-0000-0000-0000-000000000000",
      "company_id": "c1a2b3c4-0000-0000-0000-000000000000",
      "company_name": "Acme Corp",
      "requested_domain_name": "Rust Systems Programming",
      "note": "Looking to hire backend systems engineers.",
      "status": "pending",
      "created_at": "2026-11-23T13:30:00.000Z"
    }
  ]
}
```

### 4.2 Approve / Reject Domain Request
- **Method:** `POST`
- **Path:** `/api/admin/company-domain-requests/<request_id>/action`
- **Auth Required:** Admin Secret (`X-Admin-Secret: <ADMIN_SECRET>`)
- **Request Body:**
```json
{
  "action": "approve"
}
```
- **Response `200 OK`:**
```json
{
  "message": "Domain request approved.",
  "status": "approved",
  "id": "e4b3c2a1-0000-0000-0000-000000000000"
}
```

### 4.3 List Active Domains by Company
- **Method:** `GET`
- **Path:** `/api/admin/company-domains`
- **Auth Required:** Admin Secret (`X-Admin-Secret: <ADMIN_SECRET>`)
- **Response `200 OK`:**
```json
{
  "company_domains": {
    "c1a2b3c4-0000-0000-0000-000000000000": ["swe", "mobile"]
  }
}
```
