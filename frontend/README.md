# CivicProof Frontend — Next.js 16/React 19 App Router

A state-of-the-art, dark glassmorphic web application built with **Next.js (App Router, React 19, TypeScript, TailwindCSS)**.

---

## 🎨 User Interfaces & Portals

### 1. Citizen Portal (`/`)
- **Web Video & Canvas Pre-compression**: Live camera stream with local canvas snapshot.
- **Client-Side OpenCV Quality Feedback**: Computes blur estimate, luminance, and contrast directly in the browser with actionable guidance before upload.
- **Interactive Dark Geospatial Map**: Renders current user coordinates with a 100m circular privacy geohash radius and pins for active reports.
- **Duplicate Mitigation Modal**: Prompts the user with nearby similar reports and enables single-click *"Confirm Existing"* to raise priority.

### 2. Before / After Resolution Verification Portal (`/resolution`)
- **Split Comparison Slider**: Touch and mouse-draggable split comparison slider.
- **SSIM & Cavity Delta**: Structural Similarity Index, cavity reduction percentage, and difference heatmap overlay.
- **Resolution Badge**: Output formulated as *"Likely resolved — 91% evidence strength"*.

### 3. Reviewer & Moderation Portal (`/reviewer`)
- **AI Bounding Box Inspector**: View road damage contours and model confidence.
- **Moderator Actions**: Accept, Reject, Request Better Evidence, or Merge Duplicate.
- **Role Switcher**: Seamless switching between Citizen Rahul and Moderator Priya.

### 4. ML Observability Dashboard (`/metrics`)
- **Model Health**: Active model version (`v0.1.0-rdd`), mAP, F1-score ($87.3\%$), latency ($42.5\text{ms}$), and per-class precision/recall.
- **Admin Rollback Gate**: One-click rollback to release `v0.1.0`.

### 5. Privacy-Sanitized Public Share Card (`/public/[token]`)
- **Social Sharing**: Direct share buttons for WhatsApp and X.
- **Privacy Protections**: Exact GPS stripped to ~100m geohash and EXIF scrubbed.

---

## 🚀 Running the Frontend

```bash
# From project root
npm run dev

# Or inside frontend folder
cd frontend
npm run dev
```
Open `http://localhost:3000` in your browser.
