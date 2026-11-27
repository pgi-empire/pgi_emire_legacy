# Plant Green Inertia (PGI) Placement Portal

Official repository for the **Plant Green Inertia (PGI) Placement Portal**, featuring a Flask + Supabase backend and a production-grade React Native + Expo cross-platform mobile application.

---

## Workspace Structure

```
Placement Portal App/
├── backend/                  # Flask backend API, Supabase integrations & DB schemas
│   ├── app.py                # Core Flask API (64 routes)
│   ├── .env                  # Supabase & Razorpay credentials
│   ├── requirements.txt      # Python dependencies
│   ├── *.sql                 # Database schemas and migration files
│   └── assets/               # Company branding logos & official PGI logo
├── mobile-app/               # React Native + Expo mobile application
│   ├── src/
│   │   ├── api/ & services/  # API client, SecureStore, proctoring & notifications
│   │   ├── components/       # Reusable mobile UI components
│   │   ├── context/          # AuthContext with student & company session handling
│   │   ├── navigation/       # Role-based Tab & Stack navigators
│   │   ├── screens/          # Student & Recruiter screens
│   │   └── types/            # TypeScript interfaces
│   ├── assets/               # Native app icons, splash screens, and branding
│   ├── app.json              # Expo application manifest
│   └── package.json          # Mobile dependencies
├── CHANGES.md                # Detailed list of backend enhancements
└── README.md                 # Project overview and run guides
```

---

## Quick Start

### 1. Run the Backend API

```bash
cd backend
python -m venv venv
# On Windows:
.\venv\Scripts\activate
# On Linux/macOS:
source venv/bin/activate

pip install -r requirements.txt
python app.py
```
Health Check: `http://127.0.0.1:8000/api/health`

### 2. Run the Mobile App

```bash
cd mobile-app
npm install
npx expo start
```
Scan the QR code with **Expo Go** or press `a` for Android Emulator.

---

## Core Features Implemented

1. **Role-Based Authentication:**
   - Single animated login screen for **Student Candidate** and **Corporate Recruiter**.
   - Student self-registration and OTP-based password reset.
   - Corporate recruiter access request workflow.
2. **Student Experience:**
   - Real-time profile strength indicator.
   - Assessment eligibility CTA (`Take Assessment` / `Retake` / `You're Eligible`).
   - Tie-up companies directory (49 corporate partners) with custom question application forms.
   - Full profile editor with PDF resume upload and avatar photo upload.
   - Scheduled drives carousel.
   - Performance report with competency radars and LMS learning links.
   - In-app chat with recruiters.
   - Offer acceptance flow leading to Placement Hall of Fame.
3. **Corporate Recruiter Experience:**
   - Recruiter dashboard with placement metrics and total attendee counts.
   - Filterable directory of 470+ qualified candidates.
   - Candidate starring / shortlisting and contact unlocking.
   - Hiring roles and active openings manager.
   - Logo upload for company branding.
   - Candidate selection for hire and direct messaging.
4. **Mobile AI Proctoring:**
   - Floating front-camera preview HUD (`expo-camera`).
   - App minimization / tab-switch detection via `AppState`.
   - Screen capture and recording blocking (`expo-screen-capture`).
   - Strict 3-strike violation manager with auto-fail threshold and backend violation logging.
5. **Retest Payments:**
   - Complimentary first test attempt.
   - Rs 9 retest payment order creation and verification via Razorpay.


---

## Render Deployment & Health Checks

### Recommended Start Command
In the Render Service Dashboard > **Settings** > **Start Command**:
```bash
gunicorn app:app --workers 2 --threads 4 --timeout 60 --bind 0.0.0.0:$PORT
```

### 512 MB Instance Sizing Analysis
- **Memory Footprint**: Each Flask gunicorn sync worker uses ~70–85 MB RSS on boot.
- **Workers vs Threads**: Setting `--workers 2 --threads 4` yields 8 concurrent request slots while sharing memory across threads within each worker. Total RSS is ~150–220 MB under normal traffic, leaving ~300 MB headroom for requests and caching.
- **Is 2 workers too many for 512 MB?**: No, 2 workers is ideal for 512 MB now that heavy 1.6 MB table dumps are paginated and gzipped. However, if external heavy memory operations (such as PDF generation or file parsing) are added, you can switch to `--workers 1 --threads 6` (~100 MB RSS total).

### Render Health Check Configuration
1. In Render Dashboard, navigate to **Settings** > **Health Check Path**.
2. Set the path to:
   ```
   /health
   ```
   This endpoint responds with HTTP 200 immediately without querying Supabase or waiting on database locks, allowing Render to detect zero-downtime health instantly.

### Preventing Cold Starts with UptimeRobot
To eliminate Render free/starter instance spin-down and cold start latency:
1. Create a free account at [UptimeRobot](https://uptimerobot.com).
2. Add a **New Monitor**:
   - **Monitor Type**: `HTTP(s)`
   - **Friendly Name**: `PGI Placement Portal Health`
   - **URL / IP**: `https://jobportal.plantgreeninertia.com/health`
   - **Monitoring Interval**: `Every 5 minutes`
   - **HTTP Method**: `HEAD` (or `GET`)
