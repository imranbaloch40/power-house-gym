# POWER HOUSE GYM

> ## [Buy the full source code on Gumroad - $29 launch price (was $49)](https://imranblc.gumroad.com/l/power-house-gym-management-app)

STRONGER TODAY, HEALTHIER TOMORROW.

POWER HOUSE GYM is a gym-management progressive web app (vanilla JS, ES modules) backed by Firebase Auth + Firestore and hostable free on GitHub Pages. It includes member, trainer, payment, attendance, workout, and reporting workflows, with Pakistani Rupee display formatting.

---

## Features

### Member Lifecycle
- **Members** — full profile (name, mobile, email, DOB, gender, address, emergency contact, assigned trainer)
- **Member registration approval** — public registrations are Member-only and start as `pending`; a same-gym Owner or Manager must approve or reject them
- **Approval-gated access** — pending/rejected accounts cannot access private gym data; existing profiles without an approval status remain compatible as approved
- **Membership Plans** — create unlimited plans with custom duration and pricing
- **Status tracking** — Active, Expiring Soon (≤15 days), Expired, Suspended, Pending — auto-computed from end date
- **Member search & filter** — by name, mobile, email, status, plan, trainer

### Payments
- **Record payments** — member, plan, amount, method (Cash / UPI / Card / Bank Transfer), status (Paid / Pending / Partial / Refunded), notes
- **Printable receipts** — per-payment print / save-as-PDF via browser
- **Filter** by member, status, and date range

### Renewals
- **30-day renewal queue** — automatically surfaces expiring and expired members
- **One-form renewal** — select member + plan, auto-computes next end date, records payment simultaneously

### Attendance
- **Owner check-in** — mark any member present with a custom date
- **Member self check-in** — members can check themselves in from their dashboard
- **Attendance history** — filter by member and date range

### WhatsApp Reminders
- **Renewal reminder dashboard** — all members expiring within 30 days in one view
- **Pre-filled WhatsApp deep link** — personalised message with member name, expiry date, and gym name
- **Mark as sent** — logs reminder timestamp to Firestore per member

### Trainers
- **Trainer roster** — name, specialization, mobile, email, status
- **Trainer self check-in** — trainers log their own daily attendance
- **My Check-ins** — trainers view their own attendance history
- **Trainer assignment** — assign a trainer to any member

### Workouts
- **Workout template library** — create reusable named plans with goal, exercises, and notes
- **Card grid view** — browse all templates at a glance

### Progress Tracking
- **Progress records** — owner logs weight, BMI, body fat %, chest, waist per member per date
- **Trend charts** — SVG line chart per member with metric selector (weight / BMI / body fat / waist)
- **Member self-view** — members see their own progress history and chart

### Dashboard
| Role | What they see |
|---|---|
| Owner | Full gym administration, manager/trainer administration, reports, and registration review |
| Manager | Same-gym member/attendance management, registration approval, membership-plan and payment viewing, and basic reports |
| Member | Membership card (status, expiry, days left, check-in count) |
| Trainer | Trainer metrics, today's check-in panel |

### Reports & Export
- Summary metrics: total revenue, active members, attendance records, inactive count
- Inactive member list (no check-in in last 14 days)
- Recent payments panel
- **Excel export** — Members, Payments, Attendance, Renewals as separate `.xlsx` sheets (SheetJS, no server)
- Export all four sheets with a single click

### Settings
- Gym profile: name, owner name, contact, currency (INR / USD / EUR / GBP), address
- Gym code — share with members for self-registration
- **Backup** — JSON export of all Firestore data
- **Restore** — JSON import (overwrites local copy)

---

## User Roles

| Role | Access |
|---|---|
| **Owner** | Full gym administration, manager/trainer administration, member management, reports, settings, and member registration review |
| **Manager** | Same-gym member and attendance management, registration review, membership-plan/payment viewing, and reports; no Owner-only settings or role assignment |
| **Member** | Dashboard, Attendance (self check-in), Progress (own records), My Membership, My Payments |
| **Trainer** | Dashboard, Attendance (self check-in), Progress (view), Trainer Check-In, My Check-ins |

Elevated Owner, Manager, and Trainer roles are checked against both a trusted Firebase custom claim and the Firestore profile. The Firestore rules also enforce gym isolation and approval status; client route guards are only an additional UI layer.

### Member registration approval

The public registration form can only create a Member profile, validated against the existing Gym Code. The profile is created with `approvalStatus: "pending"` and does not receive a member-roster record until an Owner or same-gym Manager approves it. Approval links or creates the roster record in the same Firestore batch as the approval decision, recording the approver UID and server timestamp. Rejected registrations remain blocked from protected data.

---

## UI & Design

- **Dark / light mode** — toggle in the top bar, persisted to `localStorage`, flash-free on page load
- **10 color themes** — set once in `gym.config.js`, applied site-wide via CSS custom properties
- **Responsive layout** — desktop sidebar, tablet icon-only 68px sidebar, mobile slide-in drawer with scrim
- **Motion system** — consistent easing and duration tokens, route fade-slide transition, button spring interactions
- **Reduced-motion safe** — all animations respect `prefers-reduced-motion`

### Available Color Themes

Set `colorTheme` in `gym.config.js`:

| Value | Description |
|---|---|
| `neon-lime` | Electric yellow-green (default) |
| `electric-blue` | Bright cobalt blue |
| `cyber-purple` | Deep violet |
| `sunset-orange` | Warm amber-orange |
| `hot-pink` | Vivid magenta |
| `arctic-teal` | Cool teal-cyan |
| `rose-gold` | Warm blush pink |
| `emerald` | Rich forest green |
| `crimson` | Deep red |
| `solar-gold` | Warm golden yellow |

---

## Getting Started

### Run locally

No build step. Serve the folder over HTTP (required for service workers and ES modules):

```bash
node scripts/dev-server.js
# opens on the printed localhost URL
```

Without Firebase configured, the app runs in **local demo mode** (data in `localStorage`). Use the demo account or the "Try the demo" button.

### Seed demo data

```bash
# requires a configured gym.config.js and a running Firebase project
node scripts/seed-demo.js      # creates demo gym, owner, plans, sample members
node scripts/seed-members.js   # adds extra bulk member data
```

---

## Deploy Your Own Gym

1. **Fork** this repository.
2. Create a **Firebase project**; enable **Email/Password Auth** and **Cloud Firestore**.
3. Copy `gym.config.js.template` → `gym.config.js` and fill in your Firebase web config.
4. (Optional) Set your preferred `colorTheme` in `gym.config.js`.
5. Deploy Firestore security rules: `firebase deploy --only firestore:rules`
6. Enable **GitHub Pages** (Settings → Pages → serve from root of `main`).
7. Open the URL and sign in to a trusted Owner account provisioned with the Admin SDK. Public registration is for Members only.

> `gym.config.js` contains your Firebase public web keys. Security comes from `firestore.rules` (per-gym `gymId` isolation + role enforcement), not from hiding these keys — this is the standard Firebase client-side pattern.

### Trusted Owner and Trainer provisioning

Owner and Trainer accounts must be created with the Firebase Admin SDK; the public registration form must not be used to assign either role. Provisioning targets the `power-house-gym-2026` project and requires ADC, the Firebase Auth and Firestore APIs, and IAM permissions to create/read/update Auth users and read/create/list/update Firestore entities. The script does not accept passwords; new users can set one using the app's Forgot Password flow.

```bash
# Create or reuse the Owner, gym records, and the public gym-code lookup.
node scripts/provision-firebase-user.mjs --role=owner --email=owner@example.com --name="Gym Owner" --gymName="Power House Gym"

# Reuse the Owner's reported Gym ID for both authorization options.
node scripts/provision-firebase-user.mjs --role=trainer --email=trainer@example.com --name="Gym Trainer" --gymName="Power House Gym" --gymId="<owner-gym-id>" --authorizedOwnerUid="<owner-gym-id>"
```

The generated code is stored at `gym_codes/{CODE}` with `code`, `gymId`, and `gymName` fields, matching the Member registration lookup. The Owner profile, per-gym settings, and public gym record use stable document IDs so rerunning provisioning reuses them. Run `npm run provision:test` to verify the idempotent flow using local emulators only.

To provision an additional Owner for an existing gym, pass its Gym ID as both `--gymId` and `--authorizedOwnerUid`. The provisioner verifies that existing Owner and gym records before linking the new account. Set `POWER_HOUSE_DEMO_OWNER_PASSWORD` from a local secret source for this operation; passwords are not accepted as command-line options or written to Firestore.

Managers are provisioned only for an existing, Owner-verified gym. For the Power House Gym demonstration account, the provisioner additionally verifies Gym Code `YOUR-GYM-CODE`. Supply the password through `POWER_HOUSE_DEMO_MANAGER_PASSWORD` in the local process environment; do not put it in a command argument or source file:

```powershell
$env:POWER_HOUSE_DEMO_MANAGER_PASSWORD = Read-Host "Demo Manager password"
node scripts/provision-firebase-user.mjs --role=manager --email=manager@example.com --name="Gym Manager" --gymName="Power House Gym" --gymId="<owner-gym-id>" --gymCode=YOUR-GYM-CODE --authorizedOwnerUid="<owner-gym-id>"
Remove-Item Env:POWER_HOUSE_DEMO_MANAGER_PASSWORD
```

The Manager account receives a trusted `manager` role claim scoped to the existing gym. The browser cannot create Manager accounts, assign roles, or approve its own registration. Do not deploy modified Firestore rules until their complete proposed contents have been reviewed and explicitly approved.

### gym.config.js options

```js
window.GYM_CONFIG = {
  // Firebase web app config (required for production)
  apiKey: "...",
  authDomain: "...",
  projectId: "...",
  storageBucket: "...",
  messagingSenderId: "...",
  appId: "...",

  // UI theme (optional — defaults to "neon-lime")
  colorTheme: "neon-lime",
};
```

---

## Project Structure

```
index.html              # app shell, theme init script
app.js                  # routing, auth lifecycle, render engine
sw.js                   # service worker (caching, offline)
manifest.json           # PWA manifest
firestore.rules         # Firestore security rules
gym.config.js           # your Firebase config + theme (gitignored)
gym.config.js.template  # safe public template

lib/
  firebase-init.js      # Firebase ↔ localStorage abstraction layer

modules/                # one module per screen
  auth.js               # sign in / sign up / demo
  dashboard.js          # role-aware dashboard
  pending-registrations.js # Owner/Manager registration review
  managers.js           # Owner-only read-only Manager directory
  members.js            # member list, add, edit
  memberships.js        # plan CRUD
  payments.js           # payment recording + receipts
  renewals.js           # renewal queue + form
  attendance.js         # check-in log
  reminders.js          # WhatsApp reminder dashboard
  trainers.js           # trainer roster + check-in
  trainer-checkin.js    # trainer's own check-in + history
  workouts.js           # workout template library
  progress.js           # progress records + trend charts
  reports.js            # summary metrics + Excel export
  settings.js           # gym profile + backup/restore
  my-membership.js      # member self-view: membership card
  my-payments.js        # member self-view: payment receipts
  utils.js              # shared helpers (DOM, data, export)

styles/
  main.css              # design tokens, themes, all component styles

scripts/
  dev-server.js         # zero-dependency local HTTP server
  seed-demo.js          # demo environment seeder
  seed-members.js       # bulk member seeder
  smoke-test.mjs        # renders every module; verifies no crash
```

### Firestore Collections

| Collection | Description |
|---|---|
| `members` | Member profiles, status, plan assignment |
| `membership_plans` | Plan definitions (duration, price) |
| `payments` | Payment records linked to members |
| `attendance` | Member daily check-ins |
| `trainers` | Trainer profiles |
| `trainer_attendance` | Trainer daily check-ins |
| `workout_templates` | Reusable workout plans |
| `workout_assignments` | Trainer → member plan assignments |
| `progress_records` | Member body measurement records |
| `reminders` | Reminder send log |
| `settings` | Per-gym configuration |

---

## Testing

```bash
node scripts/smoke-test.mjs   # verifies every module renders valid HTML
npm run auth:test             # Firebase Auth + Firestore registration/login flow against local emulators
npm run rules:test            # Firestore security rules against local emulators
```

---

## Contributing

PRs welcome. The codebase is intentionally dependency-light — no bundlers, no frameworks. Keep it that way. When adding a new screen, follow the existing module pattern: a file in `modules/` that exports `render(context)` returning an HTML string, and optionally `bind(root, context)` for event wiring.

## Live Demo

**Live app:** https://power-house-gym-alpha.vercel.app/

**Demo video:** [docs/gym-app-fixed-demo-v2.mp4](docs/gym-app-fixed-demo-v2.mp4)

**Full source archive:** [power-house-gym.zip](power-house-gym.zip)

> ## 🚀 Get the full source code — $29 launch price (was $49)
>
> **[👉 Buy POWER HOUSE GYM on Gumroad](https://imranblc.gumroad.com/l/power-house-gym-management-app)** — complete gym management app source code (PWA + Firebase): members, payments & receipts, attendance, WhatsApp renewal reminders, trainers, workouts and Excel reports.



