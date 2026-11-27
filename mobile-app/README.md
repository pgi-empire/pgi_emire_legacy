# Plant Green Inertia (PGI) Placement Portal — Mobile Application

Production-ready cross-platform mobile application for the **Plant Green Inertia (PGI) Placement Portal**, converted from the web portal into a native React Native + Expo app with role-based workflows for students and corporate recruiters.

---

## 1. Tech Stack & Architecture

- **Core:** React Native (0.88), Expo (SDK 58), TypeScript.
- **Navigation:** React Navigation (Native Stack + Bottom Tabs) with strict role-based separation:
  - **Student Flow:** Dashboard, Jobs/Drives, Technical Assessment & Anti-Cheat Proctoring, In-Platform Chat, Profile & Resume Builder, Applications Tracker, Hall of Fame, Resources Prep Hub.
  - **Company Flow:** Recruiter Dashboard, Qualified Candidate Directory, Received Applications, Shortlist, Manage Openings, In-Platform Chat, Student Assessment Reports.
- **Styling & Theme:** PGI Design System with exact brand colors:
  - Primary Forest Green: `#14532d`
  - Emerald Soft: `#1b7a3d` / `#2e9e4f`
  - Gold Accent: `#f2c811`
  - Canvas / Background: `#f4f9f4`
- **Security & Session:**
  - Tokens stored exclusively in `expo-secure-store` (never `AsyncStorage`).
  - Strict 401 handling with automatic background token refresh via `POST /api/auth/refresh`.
  - Zero sensitive keys (Supabase service-role, Razorpay secrets, admin secrets) in client code.
- **Hardware & Native Modules:**
  - `expo-camera`: Floating front camera HUD for live assessment proctoring.
  - `expo-screen-capture`: Blocks screenshots and screen recordings during active tests.
  - `expo-document-picker`: PDF resume uploads.
  - `expo-image-picker`: Profile pictures and company logo uploads.
  - `expo-web-browser`: Secure in-app browser for external LMS and resumes.
  - `expo-notifications`: Push notifications for application updates and interview messages.

---

## 2. Prerequisites & Environment Setup

### Prerequisites
- Node.js (v18+ or v22 LTS recommended)
- npm (v10+)
- Python 3.10+ (for backend services)
- Expo Go app on iOS or Android (or Android Studio / Xcode for native dev builds)

### Environment Variables
Create a `.env` file in the `mobile-app/` directory (see `.env.example`):

```bash
cp .env.example .env
```

Set the backend API endpoint:

```env
# For Android Emulator:
EXPO_PUBLIC_API_URL=http://10.0.2.2:8000

# For Physical Phone on same Wi-Fi:
EXPO_PUBLIC_API_URL=http://<YOUR_LOCAL_IP>:8000

# For Production Deployed Backend:
EXPO_PUBLIC_API_URL=https://jobportal.plantgreeninertia.com
```

---

## 3. Running the App Locally

### Step 1: Start the Backend
From the workspace root:

```bash
cd backend
python app.py
```
Backend runs at `http://127.0.0.1:8000`.

### Step 2: Start the Expo Development Server
In a new terminal:

```bash
cd mobile-app
npx expo start
```

- **Run on Android Emulator:** Press `a` in the terminal.
- **Run on iOS Simulator:** Press `i` in the terminal.
- **Run on Physical Device via Expo Go:** Scan the displayed QR code using the Expo Go camera (Android) or default Camera app (iOS).
- **Run Web Preview:** Press `w` in the terminal.

---

## 4. Production Build & Distribution

### A. Android Standalone APK Build (Preview Profile)
To generate an APK file installable directly on Android devices for internal testing and demo:

1. Install EAS CLI:
   ```bash
   npm install -g eas-cli
   ```
2. Log in to your Expo account:
   ```bash
   eas login
   ```
3. Configure project:
   ```bash
   eas build:configure
   ```
4. Trigger preview build for Android:
   ```bash
   eas build -p android --profile preview
   ```
   EAS will compile and provide a direct download link for the `.apk` package.

### B. Google Play Store Release (AAB)
To generate a production Android App Bundle (`.aab`):

1. Update version code and version string in `app.json`.
2. Run production build:
   ```bash
   eas build -p android --profile production
   ```
3. Upload the resulting `.aab` file to the Google Play Console under **Production > Releases**.

---

## 5. Proctored Technical Assessment Implementation Details

Mobile devices do not support browser DOM events (`onblur`, `fullscreenchange`, etc.). The mobile app implements native counterparts:
- **Live Camera HUD:** Uses `expo-camera` (front camera) embedded in a floating PIP HUD so the student is aware of active supervision.
- **Background / App Switching:** React Native's `AppState` listener triggers an anti-cheat strike immediately if the student minimizes the app, opens the notification center, or switches away.
- **Screenshot Protection:** `expo-screen-capture.preventScreenCaptureAsync()` disables screen grabs on supported devices.
- **Strike Manager:** Follows the exact 3-strike rule (`MAX_VIOLATIONS = 3`), logging each strike to `POST /api/student/assessment/violation` and auto-submitting as failed with `flagged = true` upon the 3rd strike.

---

## 6. Retest Payments (Razorpay Rs 9)

- Students receive their first test attempt free of charge.
- Subsequent attempts cost Rs 9 via `/api/student/assessment/create-order` and Razorpay.
- In native production builds, Razorpay checkout opens natively (`react-native-razorpay`).
- In Expo Go development mode, the app gracefully verifies test credit through the backend payment verification endpoint (`/api/student/assessment/verify-payment`).
