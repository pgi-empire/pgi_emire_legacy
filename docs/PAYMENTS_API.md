# PGI Job Portal - Razorpay Payments API Documentation

This document specifies the payment integration endpoints for the PGI Job Portal web application and mobile app. All pricing, item bindings, and access authorizations are enforced server-side.

---

## 1. System Pricing & Configuration

### A. Dynamic Application Configuration
### `GET /api/app-config`
Returns full dynamic system configuration, pricing rules, limits, domain catalog, options, and profile strength weights for both the web and mobile applications.

- **Method:** `GET`
- **Authentication:** None (Public)
- **Cache-Control:** `public, max-age=300` (5 minutes)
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

### B. Live System Pricing
### `GET /api/pricing`
Returns live system pricing and the active Razorpay Public Key ID. The mobile application and frontend should fetch this endpoint dynamically rather than hardcoding prices or key IDs.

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

## 2. Student Payments

### A. Create Student Assessment Order
Creates a Razorpay order for either a domain unlock (₹99) or a retest (₹49) and persists it in the database before checkout.

- **Method:** `POST`
- **Path:** `/api/student/assessment/create-order`
- **Authentication:** `Bearer <JWT_TOKEN>` (Student role required)
- **Request Headers:**
  - `Authorization: Bearer <token>`
  - `Content-Type: application/json`
- **Request Body (Domain Unlock):**
  ```json
  {
    "domain": "swe",
    "type": "domain_unlock"
  }
  ```
- **Request Body (Retest):**
  ```json
  {
    "domain": "swe",
    "type": "retest"
  }
  ```
  *(Note: Any amount sent in the request body is strictly ignored; prices are computed on the server).*
- **Response `200 OK`:**
  ```json
  {
    "order_id": "order_ODxxxxxxxxxxxx",
    "id": "order_ODxxxxxxxxxxxx",
    "amount": 9900,
    "amount_paise": 9900,
    "amount_inr": 99,
    "currency": "INR",
    "key_id": "rzp_live_xxxxxxxxxxxxxx",
    "key": "rzp_live_xxxxxxxxxxxxxx",
    "purpose": "domain_unlock",
    "type": "domain_unlock",
    "domain": "swe"
  }
  ```
- **Error Codes:**
  - `401 Unauthorized`: Missing or expired auth token.
  - `403 Forbidden`: Authenticated user is not a student.
  - `500 Internal Server Error`: Payment gateway keys not configured on server.
  - `502 Bad Gateway`: Razorpay API unreachable or refused order creation.

---

### B. Verify Student Payment
Verifies the cryptographic HMAC SHA256 signature returned by the Razorpay Checkout SDK.

- **Method:** `POST`
- **Path:** `/api/student/assessment/verify-payment`
- **Authentication:** `Bearer <JWT_TOKEN>` (Student role required)
- **Request Body:**
  ```json
  {
    "razorpay_order_id": "order_ODxxxxxxxxxxxx",
    "razorpay_payment_id": "pay_PDxxxxxxxxxxxx",
    "razorpay_signature": "9a2f1b8c..."
  }
  ```
- **Security & Idempotency Rules:**
  1. The server loads the order from the database using `razorpay_order_id`.
  2. Enforces `order.user_id == authenticated_student.id`.
  3. The domain and purpose are taken strictly from the stored order. Any domain passed by the client is ignored.
  4. If the order is already marked `paid`, returns `200 OK` idempotently without duplicate unlocking.
  5. Computes `HMAC_SHA256(order_id + "|" + payment_id, RAZORPAY_KEY_SECRET)` and verifies with constant-time comparison (`hmac.compare_digest`).
  6. Upon successful verification, marks the order `paid` and grants the domain unlock / retest credit.
- **Response `200 OK`:**
  ```json
  {
    "message": "Payment verified.",
    "unlocked": true,
    "domain": "swe",
    "success": true
  }
  ```
- **Error Codes:**
  - `400 Bad Request`: Invalid signature or order purpose mismatch.
  - `403 Forbidden`: Order belongs to a different student.
  - `404 Not Found`: Order ID does not exist in the database.
  - `422 Unprocessable Entity`: Missing `razorpay_order_id`, `razorpay_payment_id`, or `razorpay_signature`.

---

## 3. Company Domain Subscriptions

### A. Create Company Domain Order
Creates an order for subscribing to a candidate hiring domain (maximum 2 domains per company).

- **Method:** `POST`
- **Path:** `/api/company/domains/create-order`
- **Authentication:** `Bearer <JWT_TOKEN>` (Company role required)
- **Request Body:**
  ```json
  {
    "domain": "swe"
  }
  ```
- **Response `200 OK`:**
  ```json
  {
    "order_id": "order_COxxxxxxxxxxxx",
    "id": "order_COxxxxxxxxxxxx",
    "amount": 100,
    "amount_paise": 100,
    "amount_inr": 1,
    "currency": "INR",
    "key_id": "rzp_live_xxxxxxxxxxxxxx",
    "key": "rzp_live_xxxxxxxxxxxxxx",
    "purpose": "company_domain",
    "domain": "swe",
    "price_inr": 1
  }
  ```
- **Error Codes:**
  - `400 Bad Request`: Domain already active, invalid domain, or maximum limit of 2 domains reached.
  - `403 Forbidden`: User is not a verified company account.
  - `404 Not Found`: No linked company record found.
  - `422 Unprocessable Entity`: `domain` parameter is missing.

---

### B. Verify Company Domain Payment
Verifies signature and activates the hiring domain subscription for the company.

- **Method:** `POST`
- **Path:** `/api/company/domains/verify-payment`
- **Authentication:** `Bearer <JWT_TOKEN>` (Company role required)
- **Request Body:**
  ```json
  {
    "razorpay_order_id": "order_COxxxxxxxxxxxx",
    "razorpay_payment_id": "pay_PDxxxxxxxxxxxx",
    "razorpay_signature": "7c3e2a1b..."
  }
  ```
- **Response `200 OK`:**
  ```json
  {
    "message": "Domain swe activated successfully.",
    "active_domains": ["swe"],
    "remaining_slots": 1,
    "domain": "swe",
    "success": true
  }
  ```
- **Error Codes:**
  - `400 Bad Request`: Invalid signature or maximum limit of 2 domains exceeded.
  - `403 Forbidden`: Order belongs to a different company account.
  - `404 Not Found`: Order ID not found.

---

## 4. Razorpay Webhook Integration

### `POST /api/razorpay/webhook`
Handles asynchronous payment notifications directly from Razorpay. Ensures items are unlocked even if a candidate closes the app before the client verification request runs.

- **Method:** `POST`
- **Path:** `/api/razorpay/webhook`
- **Authentication:** Handshake verified via `X-Razorpay-Signature` header matching HMAC SHA256 of raw request body with `RAZORPAY_WEBHOOK_SECRET`.
- **Request Headers:**
  - `X-Razorpay-Signature: <hex_digest>`
  - `Content-Type: application/json`
- **Supported Events:**
  - `payment.captured`: Automatically resolves order by `order_id`, executes idempotent unlock logic, marks status as `paid`, and syncs student to `premium_registrations`.
- **Response `200 OK`:**
  ```json
  {
    "status": "processed",
    "result": {
      "success": true,
      "already_paid": false,
      "order_id": "order_ODxxxxxxxxxxxx",
      "purpose": "domain_unlock",
      "domain": "swe",
      "message": "Payment verified and access granted."
    }
  }
  ```
- **Error Codes:**
  - `400 Bad Request`: Missing or invalid `X-Razorpay-Signature`.

---

## 5. Security & Mobile App Integration Checklist

1. **Dynamic Public Key:** Read `key_id` directly from the create-order response or `/api/pricing`. Never hardcode the Razorpay Key ID in the mobile bundle.
2. **Amounts:** Amounts are always in **paise** (1 INR = 100 paise). The mobile client must pass the exact integer amount returned in the create-order API to Razorpay checkout.
3. **No Secret in Client:** The Razorpay Key Secret must NEVER be present anywhere in the mobile app, client-side JavaScript, or repository.
4. **Checkout Dismissal Handling:** On checkout dismissal (`modal.ondismiss`), handle gracefully by notifying the user and offering a retry without crashing or locking the screen.
5. **Double Verification Prevention:** The verify endpoints are idempotent. Repeated calls for the same order return success without double charging or duplicate database rows.
