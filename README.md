# 🏙️ Civic Reporter — Web Application Documentation

> **An AI-powered civic issue reporting and grievance redressal platform** for Indian municipalities. Citizens upload a photo of an urban infrastructure defect, and the system automatically verifies and classifies the issue using local **YOLO11n** neural models + **Google Gemini Vision**, extracts **EXIF/GPS coordinates**, detects duplicate reports via semantic embeddings, routes the grievance to the exact local authority (**Gram Panchayat**, **Municipal Council**, or **Municipal Corporation**), translates petitions across **13 Indian languages**, and tracks remediation end-to-end.

---

## Table of Contents

- [What's New in the Web Application](#whats-new-in-the-web-application)
- [Core Architecture](#core-architecture)
- [Tech Stack](#tech-stack)
- [Design System and Web Pages](#design-system-and-web-pages)
- [AI, Vision, and Location Pipelines](#ai-vision-and-location-pipelines)
- [Installation and Local Setup](#installation-and-local-setup)
- [Project Structure](#project-structure)
- [Database Schema](#database-schema)
- [API Reference](#api-reference)
- [Authentication, RBAC, and Reputation](#authentication-rbac-and-reputation)
- [Deployment](#deployment)
- [Troubleshooting](#troubleshooting)

---

## What's New in the Web Application

Recent updates to the Civic Reporter web platform span UI architecture, computer vision, duplicate filtering, moderation, and multilingual accessibility:

1. **"Civic Clarity" Design System & Custom Typography (`frontend/src/index.css`)**
   - Unified high-contrast light civic-tech theme (`#F6F8F6` canvas, `#FFFFFF` elevated surfaces, deep civic emerald `#08745A` / `#0C4A39` brand palette).
   - Paired three-font stack loaded via local variable font + Google Fonts: **Plus Jakarta Sans** (UI & headings), **Instrument Serif** (official grievance petitions), and **JetBrains Mono** (case reference IDs & tabular KPI counters).

2. **Department-Grouped City Dashboard (`frontend/src/pages/Dashboard.jsx`)**
   - Automatically classifies and groups issues into dedicated department sections: **Road & Infrastructure**, **Sanitation & Waste**, **Electricity & Lighting**, **Water & Drainage**, and **General Issues**.
   - Sorts reports inside each department by severity (**High → Medium → Low**) and recency (newest first), with department filter tabs, an interactive map sidebar legend, high-priority alert banners, and an **Issue Heatmap** powered by `@react-google-maps/api` (`AdvancedMarker`).

3. **Executive Complaint Dossier Page (`frontend/src/pages/Details.jsx`)**
   - Structured section-by-section case dossier:
     - **Navigation & Global Action Bar**: Case breadcrumbs, priority/status pills, animated **Support** upvote button, **Export PDF** (`html2pdf.js`), and link sharing.
     - **Case Dossier Hero & 4-Column Quick Facts**: Incident location (with GPS verification indicator), assigned public authority, citizen reporter details, and community endorsements.
     - **Horizontal Lifecycle Stepper**: Visual workflow tracker (`Submitted → In Progress → Resolved`) with contextual status notes.
     - **Balanced 50/50 Evidence & Map Split**: Photographic evidence with **YOLO bounding-box overlays**, Before/After image toggle on resolved cases, full-screen gallery Lightbox, paired side-by-side with an interactive Google Map & coordinates link.
     - **Official Civic Grievance Petition**: Full-width formal letterhead sheet with **English Original / Regional Translation** switcher, digital verification seal, and signed PDF export.
     - **Public Audit Trail**: Immutable chronological timeline of status changes, remarks, and timestamps.

4. **Overhauled Admin Operations Portal (`frontend/src/pages/Admin.jsx`)**
   - Dark emerald navigation sidebar (`#0C4A39` / `#0F5544`) with live issue count, **Resolution Rate %**, pending admin request counter badge, and operator profile footer.
   - **Analytics Overview**: 6 KPI cards, circular SVG **Resolution Rate** summary banner, and Recharts visualizations (Status Donut Chart & Priority Bar Chart).
   - **Complaint Moderation Table**: Search by ID, status filter pills, severity color-coded left row borders, inline verification overrides, status updates with **after-resolution image upload modal** and **automated HTML resolution emails** (Nodemailer), timeline remarks, formal letter viewer, and PDF export.
   - **Flagged & Spam Moderation**: Dedicated review queue surfacing AI image validation results, GPS distance checks, and category mismatches, backed by **Accept (`+10` rep)**, **Reject (`-20` rep)**, and **Mark Spam (`-50` rep)** reputation controls.
   - **Map Clustering & Access Control**: Full-screen complaint cluster map plus user role promotion/demotion and pending admin access approval workflows.

5. **Hybrid YOLO11n-First + Gemini Vision Pipeline (`backend/routes/ai.js`)**
   - Runs custom-trained **YOLO11n** weights (`pothole_best.pt` and `garbage_best.pt`) via a **persistent in-memory Python worker** (`yolo_worker.py`) for sub-second bounding-box detection (`POST /api/ai/analyze`, `/road-damage/detect`, `/garbage/detect`), with FastAPI HTTP (`server.py`) and CLI (`run_cli.py`) fallbacks.
   - Uses **Google Gemini (`gemini-2.5-flash`)** as primary inspector for physical **Streetlight Fault** analysis and strict non-civic image rejection fallback, paired with deterministic formal letter templates (`backend/utils/complaintTemplates.js`).

6. **EXIF GPS Extraction, Semantic Duplicate Detection & Email OTP**
   - **EXIF Location Intelligence (`backend/routes/location.js`)**: Multi-priority extraction (EXIF GPS → Open Location Plus Codes → EXIF address string → Browser GPS fallback + draggable Google Map pin) with Nominatim + **BigDataCloud** reverse geocoding.
   - **Semantic Duplicate Prevention (`backend/routes/duplicate.js`)**: Computes `gemini-embedding-001` vectors and cosine similarity (`threshold: 0.80`) over recent reports, surfacing `DuplicateModal` so citizens can upvote existing issues instead of duplicating work.
   - **6-Digit Email OTP Signup (`backend/routes/otp.js`)**: Verifies user email via Nodemailer before Firebase account creation, alongside daily rate limiting (5 complaints/day) and citizen reputation gating.
   - **Full 13-Language UI & Translation + Voice Assistant**: Switchable UI translations (`LanguageContext.jsx`) across 13 Indian languages (including RTL support for Urdu) and a floating **AI Chatbot** (`AIChatbot.jsx`) with Web Speech API voice input.

---

## Core Architecture

```
┌───────────────────────────────────────────────────────────────────────────┐
│                               USER LAYER                                  │
│         Citizens  |  System Admins  |  City & Village Authorities         │
└───────────────────────────────────────────────────────────────────────────┘
                                     ↓
┌───────────────────────────────────────────────────────────────────────────┐
│                     FRONTEND SPA (React 19 + Vite 8)                      │
│  Routes: /, /dashboard, /details/:id, /submit, /my-complaints, /admin,    │
│          /authority/login, /authority/dashboard, /authority/complaint/:id │
│  Contexts: AuthContext (Firebase) · LanguageContext (13 langs) · Theme     │
│  Services: Axios clients with Firebase ID Token & Authority JWT interceptors│
└───────────────────────────────────────────────────────────────────────────┘
                               ↓ (REST API)
┌───────────────────────────────────────────────────────────────────────────┐
│                   BACKEND API (Node.js + Express 5)                       │
│  Routes:                                                                  │
│   • /api/ai           → YOLO11n-first + Gemini Vision, letter translation │
│   • /api/complaints   → CRUD, upvoting, status/timeline updates, emails   │
│   • /api/upload       → Cloudinary CDN upload (Multer memory storage)     │
│   • /api/location     → EXIF GPS / Plus Code extraction & reverse geocode │
│   • /api/authority    → Jurisdiction detection + scoped Authority Portal  │
│   • /api/duplicates   → Gemini embedding semantic similarity search       │
│   • /api/users        → Firestore RBAC, admin requests & reputation score │
│   • /api/notifications→ In-app citizen notification feed                  │
│   • /api/otp          → Email OTP send, verify & signup check             │
└───────────────────────────────────────────────────────────────────────────┘
        ↓                     ↓                     ↓                 ↓
┌───────────────┐   ┌───────────────────┐   ┌──────────────┐   ┌──────────────┐
│ MongoDB Atlas │   │ Firebase Auth     │   │ Cloudinary   │   │ Python Worker│
│ (Complaints,  │   │ & Firestore       │   │ Image CDN    │   │ (YOLO11n +   │
│ Authority,    │   │ (Users, Roles,    │   │              │   │ PyTorch +    │
│ Notifications)│   │  Admin Requests)  │   │              │   │ Gemini API)  │
└───────────────┘   └───────────────────┘   └──────────────┘   └──────────────┘
```

---

## Tech Stack

### Frontend (`frontend/`)

| Layer | Technology |
| :--- | :--- |
| **Framework & Build** | React `19.2.4`, Vite `8.0.1` (`@vitejs/plugin-react`), Node `>= 22.12.0` |
| **Styling & Typography** | Tailwind CSS `4.2.2` (`@tailwindcss/vite`), Civic Clarity CSS tokens (`Plus Jakarta Sans`, `Instrument Serif`, `JetBrains Mono`) |
| **Routing & Motion** | `react-router-dom` `7.13.2`, `framer-motion` `12.38.0` |
| **Maps & Metadata** | `@react-google-maps/api` `2.20.8` (`AdvancedMarkerElement`), `exifr` `7.1.3` |
| **Charts & PDF Export** | `recharts` `3.8.1`, `html2pdf.js` `0.14.0` |
| **Auth & HTTP** | Firebase Web SDK `12.11.0` (Auth + Firestore), Axios `1.14.0` |
| **UI Feedback & Icons** | `lucide-react` `1.7.0`, `react-hot-toast` `2.6.0` |

### Backend (`backend/`)

| Layer | Technology |
| :--- | :--- |
| **Runtime & Server** | Node.js (ES Modules), Express `5.2.1`, CORS `2.8.6`, `dotenv` `17.3.1` |
| **Database** | MongoDB with Mongoose `9.3.2` |
| **Authentication & RBAC** | `firebase-admin` `13.8.0` (ID token verification + Firestore RBAC), `bcrypt` `6.0.0` + `jsonwebtoken` `9.0.3` (Authority Portal JWT) |
| **AI & Computer Vision** | Local **YOLO11n** (`ultralytics`, `pillow`, PyTorch CPU), `@google/generative-ai` `0.24.1` (`gemini-2.5-flash` & `gemini-embedding-001`) |
| **Media & EXIF** | `cloudinary` `1.41.3`, `multer` `2.1.1`, `exifr` `7.1.3` |
| **Geolocation & Email** | OpenStreetMap Nominatim + BigDataCloud fallback + Plus Codes API, `nodemailer` `8.0.5` |

---

## Design System and Web Pages

### Frontend Routes (`frontend/src/App.jsx`)

| Route | Page Component | Access | Key Capabilities |
| :--- | :--- | :--- | :--- |
| `/` | `Home.jsx` | Public | 2-column hero, live preview card, 6-step resolution workflow, 8 issue categories, governance highlights |
| `/dashboard` | `Dashboard.jsx` | Public | 4 KPI cards, priority alert banner, interactive Google Maps **Issue Heatmap**, **department-grouped** & severity-sorted feed |
| `/details/:id` | `Details.jsx` | Public | Hero quick-facts, lifecycle stepper, 50/50 YOLO evidence photo + interactive map, formal letterhead petition (EN/Translated), PDF export, audit trail |
| `/submit` | `Submit.jsx` | Authenticated | 4-step reporting flow: upload/camera (`UploadBox`), scanning animation, authority routing & map pin, duplicate check, letter editing, 13-language translation & PDF export |
| `/my-complaints` | `MyComplaints.jsx` | Authenticated | Search by complaint ID, 4-metric personal KPI summary, status cards |
| `/admin` | `Admin.jsx` | Admin Only | Dark emerald sidebar portal with Dashboard charts/KPIs, Complaints moderation table, Flagged/Spam review queue, Map clustering, and User Access Control |
| `/login` | `Login.jsx` | Public | Firebase email/password authentication |
| `/signup` | `Signup.jsx` | Public | 2-step registration with 6-digit email OTP verification & password strength meter |
| `/authority/login` | `authority/Login.jsx` | Public | JWT authentication for municipal/village officials |
| `/authority/dashboard` | `authority/Dashboard.jsx` | Authority JWT | Jurisdiction-scoped complaint feed (`SUPER_ADMIN`, `CITY_ADMIN`, `VILLAGE_ADMIN`) & status filters |
| `/authority/complaint/:id` | `authority/ComplaintDetail.jsx` | Authority JWT | Inspection & status updates within assigned jurisdiction |

### Supported Languages (13 Indian Languages)

Configured across both `frontend/src/translations/index.js` (full UI copy + RTL layout support) and `backend/data/authorityData.js` (AI formal letter translation):

- English (`en`), Hindi (`hi`), Marathi (`mr`), Tamil (`ta`), Telugu (`te`), Kannada (`kn`), Malayalam (`ml`), Bengali (`bn`), Gujarati (`gu`), Punjabi (`pa`), Odia (`or`), Assamese (`as`), Urdu (`ur`, `dir="rtl"`).

---

## AI, Vision, and Location Pipelines

### 1. YOLO11n-First + Gemini Vision Architecture (`backend/routes/ai.js`)

When an image is uploaded to `POST /api/ai/analyze` (or category-specific endpoints):

1. **Road Damage / Pothole (`pothole_best.pt`) & Garbage (`garbage_best.pt`)**:
   - Routed first to local YOLO11n inference via `backend/utils/yoloInference.js`:
     1. Optional FastAPI HTTP microservice (`USE_YOLO_HTTP=true`, `http://127.0.0.1:8000`)
     2. **Persistent in-memory Python worker** (`backend/inference_service/yolo_worker.py`, pre-warmed on server boot)
     3. Direct Python CLI fallback (`backend/inference_service/run_cli.py`)
   - Confidence thresholds default to `0.35` (`POTHOLE_CONFIDENCE_THRESHOLD`, `GARBAGE_CONFIDENCE_THRESHOLD`).
   - Computes deterministic severity (`High` if `count >= 3 || maxConfidence >= 0.65`, `Medium` if `count >= 2 || maxConfidence >= 0.38`, else `Low`), returns normalized bounding boxes (`detections`), and generates deterministic formal letters (`backend/utils/complaintTemplates.js`).
2. **Streetlight Inspection & Non-Hit Validation (`gemini-2.5-flash`)**:
   - Streetlight submissions route directly to Gemini Vision with strict physical defect inspection (broken fixtures, bent/tilted poles, exposed wiring).
   - If YOLO returns zero confident hits (or category is unselected), Gemini Vision verifies whether the image depicts a real outdoor civic issue and rejects screenshots, indoor scenes, selfies, pets, or blank images (`imageValidation.isValid = false`, `canReportManually = true`).
   - Transient Gemini errors (`429`, `500`, `503`) retry with exponential backoff and degrade gracefully to an editable template rather than blocking submission.

### 2. EXIF & Geolocation Resolution (`backend/routes/location.js`)

| Priority | Source | Mechanism |
| :--- | :--- | :--- |
| **1** | `EXIF_GPS` | Extracts embedded latitude/longitude directly via `exifr` (client + server) |
| **2** | `PLUS_CODE` | Scans EXIF text fields for Open Location Plus Codes and decodes via `plus.codes/api` |
| **3** | `ADDRESS_STRING` | Forward-geocodes address strings found in EXIF metadata via Nominatim |
| **4** | `BROWSER_GPS` / `MANUAL` | Falls back to browser geolocation + draggable Google Map pin |

Reverse geocoding uses OpenStreetMap **Nominatim** with automatic failover to **BigDataCloud** (`backend/routes/authority.js`), sanitizes administrative division artifacts, and resolves the exact local authority (**Gram Panchayat**, **Municipal Council**, or **Municipal Corporation**) using dataset matching, urban/rural ward lists, and coordinate geofencing.

### 3. Semantic Duplicate Detection (`backend/routes/duplicate.js`)

- Calls `gemini-embedding-001` (`backend/utils/similarity.js`) on `problemType + description`.
- Compares cosine similarity against recent non-spam complaints (`LOOKBACK_DAYS=7`, `MAX_CANDIDATES=50`, `SIMILARITY_THRESHOLD=0.80`).
- Alerts the citizen via `DuplicateModal` to support existing reports rather than filing redundant entries.

---

## Installation and Local Setup

### Prerequisites

- **Node.js** `>= 22.12.0` (required for Vite 8 frontend build)
- **Python 3** with `ultralytics`, `pillow`, and CPU PyTorch (for local YOLO11n inference)
- **MongoDB Atlas** cluster (or local MongoDB instance)
- **Firebase Project** (Authentication + Firestore + Service Account Key)
- **Google Cloud APIs**: Gemini API Key + Google Maps JavaScript API Key
- **Cloudinary Account** & Gmail App Password (for Nodemailer OTP/resolution emails)

### 1. Backend Setup

```bash
cd backend
npm install
```

*(Note: `backend/package.json` includes a `postinstall` script to install `ultralytics` and `pillow` with CPU PyTorch if Python/pip is present. Place `pothole_best.pt` and `garbage_best.pt` inside `backend/models/` or set their paths in `.env`.)*

Create `backend/.env`:

```env
# Server & Database
PORT=5000
MONGO_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/civic-reporter
JWT_SECRET=your-authority-portal-jwt-secret

# Google Gemini AI
GEMINI_API_KEY=your-gemini-api-key
# GEMINI_MODEL=gemini-2.5-flash

# Local YOLO11n Inference
POTHOLE_MODEL_PATH=./models/pothole_best.pt
GARBAGE_MODEL_PATH=./models/garbage_best.pt
POTHOLE_CONFIDENCE_THRESHOLD=0.35
GARBAGE_CONFIDENCE_THRESHOLD=0.35
# Optional standalone FastAPI YOLO service:
# USE_YOLO_HTTP=true
# YOLO_INFERENCE_URL=http://127.0.0.1:8000

# Cloudinary Image CDN
CLOUDINARY_CLOUD_NAME=your-cloud-name
CLOUDINARY_API_KEY=your-api-key
CLOUDINARY_API_SECRET=your-api-secret

# Email (Nodemailer - OTP & Resolution Notifications)
EMAIL_USER=your-gmail-address@gmail.com
EMAIL_PASS=your-gmail-app-password
```

Configure **Firebase Admin SDK**:
- Place `serviceAccountKey.json` inside `backend/` (used by `backend/config/firebaseAdmin.js`), or set Firebase Admin environment credentials accordingly.

Start the backend server (which automatically pre-warms the in-memory Python YOLO worker):

```bash
npm start
# Runs on http://localhost:5000
```

*(Optional)* Start the standalone FastAPI YOLO microservice if `USE_YOLO_HTTP=true`:

```bash
cd backend/inference_service
python server.py
# Runs on http://127.0.0.1:8000
```

### 2. Frontend Setup

```bash
cd frontend
npm install
```

Create `frontend/.env` (or `.env.local`):

```env
# Backend API
VITE_API_URL=http://localhost:5000/api

# Google Maps JavaScript API
VITE_GOOGLE_MAPS_API_KEY=your-google-maps-api-key

# Firebase Web SDK
VITE_FIREBASE_API_KEY=your-firebase-api-key
VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-project-id
VITE_FIREBASE_STORAGE_BUCKET=your-project.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=1234567890
VITE_FIREBASE_APP_ID=1:1234567890:web:abcdef
VITE_FIREBASE_MEASUREMENT_ID=G-XXXXXXXXXX
```

Run in development or build for production:

```bash
# Development server (http://localhost:5173)
npm run dev

# Production build & preview
npm run build
npm run preview
```

---

## Project Structure

```text
civic-reporter/
├── backend/
│   ├── config/
│   │   ├── cloudinary.js            # Cloudinary SDK setup
│   │   ├── db.js                    # Mongoose MongoDB connection
│   │   ├── firebaseAdmin.js         # Firebase Admin SDK initialization
│   │   └── inferenceConfig.js       # YOLO paths, thresholds & timeouts
│   ├── data/
│   │   └── authorityData.js         # Corporations, councils, village keywords, 13 languages
│   ├── inference_service/
│   │   ├── yolo_worker.py           # Persistent in-memory YOLO11n stdin/stdout worker
│   │   ├── server.py                # Optional FastAPI HTTP YOLO microservice (:8000)
│   │   └── run_cli.py               # Subprocess CLI fallback for YOLO inference
│   ├── middleware/
│   │   ├── auth.js                  # Firebase token (authMiddleware) & adminMiddleware
│   │   └── authMiddleware.js        # JWT guard (protectAuthority) for Authority Portal
│   ├── models/
│   │   ├── Complaint.js             # Mongoose complaint schema + virtuals + timeline hook
│   │   ├── Authority.js             # Authority officials schema (SUPER/CITY/VILLAGE_ADMIN)
│   │   ├── Notification.js          # Citizen notification schema
│   │   ├── pothole_best.pt          # Custom YOLO11n pothole detection weights
│   │   └── garbage_best.pt          # Custom YOLO11n garbage detection weights
│   ├── routes/
│   │   ├── ai.js                    # YOLO + Gemini Vision analysis, validation, translation
│   │   ├── authority.js             # Authority detection, geocoding, Authority Portal API
│   │   ├── complaint.js             # Complaint CRUD, rate limit, Haversine verify, email alerts
│   │   ├── duplicate.js             # Semantic duplicate check & embedding backfill
│   │   ├── location.js              # EXIF GPS / Plus Code extraction & reverse geocoding
│   │   ├── notification.js          # Citizen notifications CRUD
│   │   ├── otp.js                   # 6-digit email OTP verification
│   │   ├── upload.js                # Cloudinary upload endpoint
│   │   └── users.js                 # Firestore RBAC, admin requests & reputation system
│   ├── utils/
│   │   ├── complaintTemplates.js    # Deterministic official complaint letter templates
│   │   ├── sendEmail.js             # Nodemailer Gmail transport
│   │   ├── similarity.js            # Gemini embeddings & cosine similarity helpers
│   │   └── yoloInference.js         # Multi-tier YOLO execution manager
│   └── server.js                    # Express server bootstrap & route mounting
│
├── frontend/
│   ├── public/
│   │   └── fonts/                   # Local PlusJakartaSans-Variable.ttf preload
│   └── src/
│       ├── components/
│       │   ├── Admin/PDFReport.jsx  # Printable formal complaint PDF template
│       │   ├── AIChatbot.jsx        # Voice-enabled floating civic AI assistant
│       │   ├── AdvancedMarker.jsx   # Google Maps AdvancedMarkerElement wrapper
│       │   ├── Badge.jsx            # Semantic status/role badge
│       │   ├── ComplaintCard.jsx    # Issue card with fallback state & compact tracker
│       │   ├── DuplicateModal.jsx   # Similar complaint comparison & upvote modal
│       │   ├── EmptyState.jsx       # Reusable empty state component
│       │   ├── LanguageModal.jsx    # Language selection dialog
│       │   ├── Loader.jsx           # Branded spinner component
│       │   ├── LocationDetector.jsx # EXIF / GPS / Plus Code source status card
│       │   ├── MagneticButton.jsx   # Interactive button micro-interaction wrapper
│       │   ├── Navbar.jsx           # Responsive nav, 13-language switcher, notification bell
│       │   ├── ProtectedRoute.jsx   # Auth & admin role route guard
│       │   ├── StatusTracker.jsx    # Horizontal & compact workflow steppers
│       │   ├── ThemeToggle.jsx      # Theme state helper
│       │   ├── TiltCard.jsx         # Motion tilt wrapper
│       │   └── UploadBox.jsx        # Drag-and-drop & mobile camera upload box
│       ├── config/firebase.js       # Firebase client Auth & Firestore setup
│       ├── context/
│       │   ├── AuthContext.jsx      # Auth state, Firestore user profile & token helper
│       │   ├── LanguageContext.jsx  # 13-language translation engine + RTL switching
│       │   └── ThemeContext.jsx     # Theme provider
│       ├── hooks/useLocation.js     # Browser geolocation hook
│       ├── pages/
│       │   ├── authority/           # Authority Portal (Login, Dashboard, ComplaintDetail)
│       │   ├── Admin.jsx            # Dark-sidebar Admin Portal (5 tabs)
│       │   ├── Dashboard.jsx        # Department-grouped City Dashboard + Issue Heatmap
│       │   ├── Details.jsx          # 6-section Complaint Dossier & Audit Trail
│       │   ├── Home.jsx             # Landing page
│       │   ├── Login.jsx            # Citizen/Admin login
│       │   ├── MyComplaints.jsx     # Personal complaint tracker
│       │   ├── Signup.jsx           # 2-step OTP verified registration
│       │   └── Submit.jsx           # 4-step AI reporting wizard
│       ├── services/
│       │   ├── api.js               # Main Axios API client with Firebase token interceptor
│       │   └── authorityApi.js      # Authority Portal Axios client with JWT interceptor
│       ├── translations/index.js    # Complete 13-language UI dictionary
│       ├── utils/
│       │   ├── clipboard.js         # Cross-browser copy helper
│       │   └── departments.js       # Keyword-to-municipal-department mapper
│       ├── App.jsx                  # Router & global layout providers
│       └── index.css                # Tailwind v4 theme & Civic Clarity design tokens
│
├── civic-reporter-android/          # Companion React Native / Expo mobile application
├── firestore.rules                  # Firestore security rules
└── README.md                        # Repository documentation
```

---

## Database Schema

### MongoDB Collections

1. **`complaints` (`backend/models/Complaint.js`)**
   - **Media & AI Output**: `imageUrl` (required), `afterImageUrl`, `problemType`, `severity` (`Low | Medium | High`), `priority`, `description`, `formalLetter`, `hindiDescription`, `detections` (YOLO bounding boxes + confidence), `embedding` (semantic vector, `select: false`).
   - **Validation & Anti-Spam**: `verificationStatus` (`Pending | Verified | Suspicious | Rejected | Approved manually | Rejected manually | Spam`), `verificationConfidence`, `imageValidation` (`isValid`, `reason`, `detectedContent`), `categoryMatch`, `locationVerified`, `locationDistance`, `spamStatus` (`clean | flagged | spam`), `flagReason`.
   - **Routing & Location**: `department`, `authorityType` (`gram_panchayat | municipal_council | municipal_corporation`), `authorityBody`, `state`, `district`, `city`, `area`, `location` (`lat`, `lng`, `address`), `locationSource` (`EXIF_GPS | PLUS_CODE | ADDRESS_STRING | MANUAL | BROWSER_GPS`), virtual `locationArray`.
   - **Workflow & Tracking**: `status` (`Pending | In Progress | Resolved | Escalated`), `assignedTo` (ref `Authority`), `upvotes`, `upvotedBy`, `timeline` (auto-initialized on save via pre-save hook), `translatedLetter`, `translatedLanguage`, `escalatedAt`, `resolvedAt`, `createdAt`.

2. **`authorities` (`backend/models/Authority.js`)**
   - `name`, `email` (unique), `password` (bcrypt hash), `role` (`SUPER_ADMIN | CITY_ADMIN | VILLAGE_ADMIN`), `state`, `district`, `city`, `area` (required for `VILLAGE_ADMIN`), `isActive`, `createdAt`.

3. **`notifications` (`backend/models/Notification.js`)**
   - `userId`, `message`, `type`, `complaintId`, `read`, `createdAt`.

### Firebase Firestore Collections

- **`/users/{uid}`**: `uid`, `name`, `email`, `role` (`citizen | admin`), `adminRequestStatus`, `reputation` (starts at `100`; gated below `-50`), `validComplaints`, `rejectedComplaints`, `spamComplaints`, `createdAt`.
- **`/adminRequests/{uid}`**: `uid`, `name`, `email`, `status` (`pending | approved | rejected`), `requestedAt`, `processedAt`, `processedBy`.

---

## API Reference

Base URL: `http://localhost:5000/api` (dev) or configured `VITE_API_URL`.

### Complaints (`/api/complaints`)

| Method | Endpoint | Auth | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/` | Public | Fetch all complaints (newest first) |
| `GET` | `/:id` | Public | Fetch single complaint dossier by ID |
| `GET` | `/user/:userId` | Public | Fetch complaints submitted by a specific user |
| `POST` | `/` | Optional | Create complaint with daily limit (5/day), Haversine distance check (50 km) & auto-flagging |
| `PATCH` | `/:id` | Firebase + Admin | Update status/verification/afterImageUrl/remarks; notifies user & sends resolution HTML email |
| `PATCH` | `/:id/upvote` | Firebase | Toggle upvote (`upvotes` + `upvotedBy`) |
| `POST` | `/:id/send-email` | Firebase + Admin | Manually trigger HTML resolution/status email via Nodemailer |
| `DELETE` | `/:id` | Firebase + Admin | Permanently delete complaint |

### AI Vision & Translation (`/api/ai`)

| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `GET` | `/status` | Health & readiness of YOLO models, Python worker, Gemini Vision, and languages |
| `GET` | `/diag-yolo` | Run live YOLO diagnostic benchmark |
| `POST` | `/analyze` | Main hybrid YOLO11n-first + Gemini Vision analysis pipeline (`multipart/form-data` or URL) |
| `POST` | `/road-damage/detect` | Dedicated pothole / road-damage detector (`pothole_best.pt` + Gemini fallback) |
| `POST` | `/garbage/detect` | Dedicated solid-waste detector (`garbage_best.pt` + Gemini fallback) |
| `POST` | `/streetlight/detect` | Gemini Vision physical streetlight inspection endpoint |
| `POST` | `/validate-category` | Cross-validate image contents against user-selected category |
| `POST` | `/translate` | Translate formal complaint letters into any of the 13 supported Indian languages |

### Location, Duplicates, Uploads & OTP

| Prefix | Endpoints | Purpose |
| :--- | :--- | :--- |
| `/api/upload` | `POST /` | Upload image buffer to Cloudinary CDN (`civic_reports` folder) |
| `/api/location` | `POST /extract`, `GET /reverse` | Extract EXIF GPS / Plus Code / address from uploaded image; reverse-geocode coords |
| `/api/duplicates` | `POST /check`, `POST /backfill-embeddings` | Semantic cosine-similarity check using `gemini-embedding-001` |
| `/api/otp` | `POST /send`, `POST /verify`, `GET /check/:email` | 6-digit email OTP verification (5-min expiry, max 3 requests per 10 mins) |

### Authority, Users & Notifications

| Prefix | Endpoints | Purpose |
| :--- | :--- | :--- |
| `/api/authority` | `GET\|POST /detect`, `POST /register`, `POST /login`, `GET /complaints`, `PATCH /complaints/:id/status`, `GET /dashboard/stats` | Coordinate-based local authority detection + JWT-protected Authority Portal endpoints |
| `/api/users` | `GET /`, `PUT /promote/:uid`, `PUT /demote/:uid`, `POST /request-admin`, `GET /admin-requests`, `PUT /admin-requests/:uid/approve\|reject`, `GET\|PUT /reputation/:uid`, `GET /can-submit/:uid`, `GET\|POST /profile/:uid` | Admin user management, RBAC promotion requests, reputation tracking & profile proxy |
| `/api/notifications` | `GET /`, `PUT /:id/read`, `DELETE /:id` | Authenticated citizen notification feed |

---

## Authentication, RBAC, and Reputation

- **Citizens & System Admins**: Authenticated via **Firebase Auth**. Axios intercepts requests with a fresh `Authorization: Bearer <firebase-id-token>`, verified by `authMiddleware` (`backend/middleware/auth.js`), which fetches roles (`citizen` vs `admin`) from Firestore.
- **Reputation & Anti-Abuse**:
  - Citizens start at `100` reputation. Verified reports grant `+10`, rejected reports deduct `-20`, and confirmed spam deducts `-50`. Accounts dropping to `<= -50` are blocked from submitting (`GET /api/users/can-submit/:uid`).
  - Authenticated users are rate-limited to **5 complaints per day**.
  - Complaints flagged for invalid images, category mismatches, or `> 50 km` GPS mismatch automatically route to the Admin Portal **Flagged** tab (`verificationStatus: "Suspicious"`).
- **Authority Officials**: Separate JWT-based portal (`/authority/login`) using MongoDB `Authority` credentials and `protectAuthority` middleware (`backend/middleware/authMiddleware.js`).

---

## Deployment

- **Frontend (Vercel)**: Connect repository root to `frontend/`, ensure Node.js `>= 22.12.0`, set all `VITE_*` environment variables, and deploy (`npm run build` → `dist/`).
- **Backend (Render / Node + Python)**: Deploy `backend/` with `npm start` (`node --max-old-space-size=128 server.js`), configure all `.env` secrets plus `serviceAccountKey.json`, and ensure Python `ultralytics` + `pillow` are available for local YOLO inference.

---

## Troubleshooting

| Symptom | Likely Cause & Fix |
| :--- | :--- |
| **Vite build fails or incompatible Node error** | Ensure Node.js `>= 22.12.0` (`frontend/package.json` `engines.node`). |
| **YOLO falls back to Gemini on every image** | Verify `pothole_best.pt` and `garbage_best.pt` exist in `backend/models/` and Python has `ultralytics` & CPU `torch` installed (`GET /api/ai/status` reports worker & Python diagnostics). |
| **Authority Portal login returns 500** | Ensure `JWT_SECRET` is configured in `backend/.env`. |
| **Google Maps blocked / fails to render** | Verify `VITE_GOOGLE_MAPS_API_KEY` is valid and check whether a browser ad-blocker is blocking `maps.googleapis.com`. |
| **OTP or Resolution emails fail** | Verify `EMAIL_USER` and Gmail App Password (`EMAIL_PASS`) in `backend/.env`. |
| **`401 Unauthorized` on Admin actions** | Confirm the Firebase account's Firestore `/users/{uid}` document has `role: "admin"` and a fresh ID token is sent. |
