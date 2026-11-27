# Backend Modifications Log (Placement Portal)

All modifications to the Flask backend (`backend/app.py`) are strictly backward-compatible and specifically designed to support mobile client requirements without modifying existing database structures or business logic.

---

## 1. Cross-Origin Resource Sharing (CORS) Expansion
- **File:** `backend/app.py`
- **Location:** Lines ~81–91
- **Reason:** React Native mobile clients, local Expo development servers (running on `http://localhost:8081`), Android emulators (`http://10.0.2.2`), and dev builds need unhindered API access without browser-origin rejection.
- **Change:** 
  Updated the CORS configuration for `/api/*` to allow `origins: "*"` and support credentials, ensuring mobile HTTP requests from any host or client preview are permitted.

---

## 2. Mobile Token Refresh Endpoint
- **File:** `backend/app.py`
- **Location:** Line ~380
- **Endpoint:** `POST /api/auth/refresh`
- **Payload:** `{ "refresh_token": "<string>" }`
- **Response:**
  ```json
  {
    "access_token": "<new_jwt_string>",
    "refresh_token": "<new_refresh_token_string>"
  }
  ```
- **Reason:** Mobile apps persist sessions using `expo-secure-store` and require silent background session renewal when access tokens expire, avoiding forced re-logins.
- **Implementation:** Calls Supabase's `client.auth.refresh_session(refresh_token)` using the existing `_fresh_client()` helper.

---

## 3. Push Notification Token Registration
- **File:** `backend/app.py`
- **Location:** Line ~405
- **Endpoint:** `POST /api/notifications/register-token`
- **Headers:** `Authorization: Bearer <grove_token>`
- **Payload:** `{ "push_token": "<expo_push_token_string>" }`
- **Response:**
  ```json
  {
    "message": "Push token registered successfully.",
    "push_token": "<expo_push_token_string>"
  }
  ```
- **Reason:** Enables mobile push notifications for student application status changes, company chat messages, and new drive announcements.
