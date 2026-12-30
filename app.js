import { createServices } from "./lib/firebase-init.js";
import { renderAuth } from "./modules/auth.js";
import { dashboardModule } from "./modules/dashboard.js";
import { membersModule } from "./modules/members.js";
import { membershipsModule } from "./modules/memberships.js";
import { paymentsModule } from "./modules/payments.js";
import { renewalsModule } from "./modules/renewals.js";
import { remindersModule } from "./modules/reminders.js";
import { trainersModule } from "./modules/trainers.js";
import { attendanceModule } from "./modules/attendance.js";
import { workoutsModule } from "./modules/workouts.js";
import { progressModule } from "./modules/progress.js";
import { reportsModule } from "./modules/reports.js";
import { settingsModule } from "./modules/settings.js";
import { myMembershipModule } from "./modules/my-membership.js";
import { myPaymentsModule } from "./modules/my-payments.js";
import { trainerCheckinModule } from "./modules/trainer-checkin.js";
import { trainerMembersModule } from "./modules/trainer-members.js";
import { myWorkoutModule } from "./modules/my-workout.js";
import { profileModule } from "./modules/profile.js";
import { leaderboardModule } from "./modules/leaderboard.js";
import { pendingRegistrationsModule } from "./modules/pending-registrations.js";
import { managersModule } from "./modules/managers.js";
import { CARTOON_AVATARS, escapeHtml, getExercises, memberStatus, getAvatarUrl } from "./modules/utils.js";

const appRoot = document.querySelector("#app");

// Apply saved theme before any render to prevent flash
(function initTheme() {
  const saved = localStorage.getItem("gf-theme");
  document.documentElement.setAttribute("data-theme", saved === "light" ? "light" : "dark");
})();

// 4th element = roles allowed to see this nav item / route. Defaults to owner+member.
const ALL_ROLES = ["owner", "member"];
const nav = [
  ["dashboard", "Dashboard", "grid_view", ["owner", "manager", "member", "trainer", "guest"]],
  ["members", "Members", "group", ["owner", "manager"]],
  ["pending-registrations", "Pending Registrations", "how_to_reg", ["owner", "manager"]],
  ["managers", "Managers", "manage_accounts", ["owner"]],
  ["leaderboard", "Leaderboard", "leaderboard", ["owner", "trainer"]],
  ["plans", "Membership Plans", "layers", ["owner", "manager"]],
  ["payments", "Payments", "payments", ["owner", "manager"]],
  ["renewals", "Renewals", "autorenew", ["owner"]],
  ["reminders", "Reminders", "chat", ["owner"]],
  ["trainers", "Trainers", "badge", ["owner"]],
  ["attendance", "Check-ins", "how_to_reg", ["owner", "manager", "member", "guest"]],
  ["workouts", "Workouts", "fitness_center", ["owner", "trainer"]],
  ["progress", "Progress", "trending_up", ["owner", "member", "guest"]],
  ["reports", "Reports", "bar_chart", ["owner", "manager"]],
  ["my-membership", "My Membership", "card_membership", ["member", "guest"]],
  ["my-payments", "My Payments", "receipt_long", ["member"]],
  ["my-workout", "My Workout", "fitness_center", ["member", "guest"]],
  ["trainer-checkin", "Check In", "how_to_reg", ["trainer"]],
  ["my-checkins", "My Check-ins", "history", ["trainer"]],
  ["trainer-members", "My Clients", "group", ["trainer"]],
  ["profile", "Profile", "person", ["owner", "manager", "member", "trainer", "guest"]],
  ["settings", "Settings", "settings", ["owner"]]
];

const modules = {
  dashboard: dashboardModule,
  members: membersModule,
  leaderboard: leaderboardModule,
  plans: membershipsModule,
  payments: paymentsModule,
  renewals: renewalsModule,
  reminders: remindersModule,
  trainers: trainersModule,
  attendance: attendanceModule,
  workouts: workoutsModule,
  progress: progressModule,
  reports: reportsModule,
  "my-membership": myMembershipModule,
  "my-payments": myPaymentsModule,
  "trainer-checkin": trainerCheckinModule,
  "my-checkins": trainerCheckinModule,
  "trainer-members": trainerMembersModule,
  "my-workout": myWorkoutModule,
  profile: profileModule,
  settings: settingsModule
};
modules["pending-registrations"] = pendingRegistrationsModule;
modules.managers = managersModule;

function roleAllows(route, role) {
  const entry = nav.find(([key]) => key === route);
  const roles = entry?.[3] || ALL_ROLES;
  return roles.includes(role);
}

const collectionNames = [
  "members",
  "trainers",
  "membership_plans",
  "payments",
  "attendance",
  "workout_templates",
  "workout_assignments",
  "workout_sessions",
  "progress_records",
  "reminders",
  "trainer_attendance",
  "membership_pauses",
  "exercise_library",
  "workout_logs",
  "workout_schedules",
  "badges"
];

const state = {
  route: getRoute(),
  profile: null,
  services: null,
  settings: null,
  data: {},
  loading: true,
  authReady: false,
  authError: "",
  error: "",
  toast: "",
  profileUnlockedUid: null,
  profileAuthStatus: "idle",
  profileAuthChecking: false
};

boot();

async function boot() {
  try {
    state.services = await createServices(window.GYM_CONFIG || {});
  } catch (error) {
    console.error("Firebase initialization failed.");
    state.loading = false;
    state.error = "Firebase could not initialize. Guest demo mode is still available, but live account features are unavailable.";
    state.services = createUnavailableServices();
  }
  registerServiceWorker();
  getExercises().catch(() => {});

  let isReverting = false;
  window.addEventListener("hashchange", async () => {
    if (isReverting) return;
    const nextRoute = getRoute();
    if (state.route === "my-workout" && nextRoute !== "my-workout") {
      const hasActiveWorkout = localStorage.getItem("gymflow.active_workout");
      if (hasActiveWorkout) {
        const leave = window.confirm("⚠️ You will lose your current workout log and active progress. Save now to log your consistency points!");
        if (!leave) {
          isReverting = true;
          location.hash = "#/my-workout";
          setTimeout(() => { isReverting = false; }, 50);
          return;
        } else {
          localStorage.removeItem("gymflow.active_workout");
        }
      }
    }
    state.route = nextRoute;
    if (state.route === "profile") {
      state.profileUnlockedUid = null;
      state.profileAuthStatus = "idle";
    }
    if (state.profile?.role === "guest") {
      const allowedGuestRoutes = ["dashboard", "attendance", "my-workout", "progress", "my-membership", "profile"];
      if (!allowedGuestRoutes.includes(state.route)) {
        location.hash = "#/dashboard";
        return;
      }
    }
    if (state.profile && !roleAllows(state.route, state.profile.role)) {
      state.route = "dashboard";
      history.replaceState(null, "", `${location.pathname}${location.search}#/dashboard`);
      await reloadData(state.route);
      render();
      return;
    }
    if (membersModule.activeMemberId) membersModule.activeMemberId = null;
    if (membersModule.activeView) membersModule.activeView = "list";
    if (trainerMembersModule.activeMemberId) trainerMembersModule.activeMemberId = null;
    if (trainerMembersModule.activeView) trainerMembersModule.activeView = "list";
    if (paymentsModule.activeReceiptPaymentId) paymentsModule.activeReceiptPaymentId = null;
    if (paymentsModule.activeView) paymentsModule.activeView = "list";
    if (paymentsModule.prefilledMemberId) paymentsModule.prefilledMemberId = null;
    if (renewalsModule.activeView) renewalsModule.activeView = "list";
    if (renewalsModule.prefilledMemberId) renewalsModule.prefilledMemberId = null;
    reportsModule.activeTab = "analytics";
    await reloadData(state.route);
    render();
  });

  window.addEventListener("beforeunload", (event) => {
    const hasActiveWorkout = localStorage.getItem("gymflow.active_workout");
    if (hasActiveWorkout) {
      event.preventDefault();
      event.returnValue = "⚠️ You will lose your current workout log and active progress. Save now to log your consistency points!";
      return event.returnValue;
    }
  });

  state.services.auth.onAuthChange(async (profile, authError) => {
    state.authReady = true;
    state.authError = authError || "";
    if (location.hostname === "localhost" || location.hostname === "127.0.0.1") {
      console.info("Authentication status:", profile ? "authenticated" : "signed out");
    }
    if (profile) {
      const oldProfile = state.profile;
      if (oldProfile?.uid !== profile.uid || (
        oldProfile?.role === "member" &&
        oldProfile.approvalStatus !== profile.approvalStatus
      )) {
        state.settings = null;
        state.data = {};
      }
      if (!oldProfile) {
        state.route = "dashboard";
        history.replaceState(null, "", `${location.pathname}${location.search}#/dashboard`);
      }
      state.profile = profile;
      localStorage.removeItem("gymflow.guest.profile");
      await refreshData();
    } else {
      state.profile = null;
      state.settings = null;
      state.data = {};
      const guestProfile = localStorage.getItem("gymflow.guest.profile");
      if (guestProfile) {
        try {
          state.profile = JSON.parse(guestProfile);
          state.settings = guestSettings();
          await refreshData();
          return;
        } catch (e) {
          localStorage.removeItem("gymflow.guest.profile");
        }
      }
      state.profile = null;
      state.loading = false;
      render();
    }
  });

  // Global listener to limit all phone number fields to 10 digits max as count
  document.addEventListener("input", (e) => {
    const target = e.target;
    if (
      target.tagName === "INPUT" && 
      (target.type === "tel" || ["mobile", "phone", "whatsappNumber", "emergencyPhone"].includes(target.name))
    ) {
      let val = target.value.replace(/\D/g, "");
      if (val.length > 10) {
        val = val.slice(0, 10);
      }
      if (target.value !== val) {
        target.value = val;
      }
    }
  });

  // Global listener to handle smooth scrolling & active class toggling for forms on mobile/tablet
  document.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-scroll-to-form]");
    const editBtn = e.target.closest("[data-edit-member], [data-edit-plan], [data-edit-trainer], [data-edit-template]");
    
    if (btn) {
      const container = btn.closest(".work-grid");
      const form = container?.querySelector("form");
      if (form) {
        const isCurrentlyActive = form.classList.contains("active");
        if (isCurrentlyActive) {
          form.classList.remove("active");
        } else {
          form.classList.add("active");
          setTimeout(() => {
            form.scrollIntoView({ behavior: "smooth", block: "start" });
            const firstInput = form.querySelector("input:not([type='hidden']), select, textarea");
            firstInput?.focus();
          }, 50);
        }
      }
    } else if (editBtn) {
      const container = editBtn.closest(".work-grid");
      const form = container?.querySelector("form");
      if (form) {
        form.classList.add("active");
        setTimeout(() => {
          form.scrollIntoView({ behavior: "smooth", block: "start" });
          const firstInput = form.querySelector("input:not([type='hidden']), select, textarea");
          firstInput?.focus();
        }, 50);
      }
    }

    // Hide form if clicked cancel/reset
    const cancelBtn = e.target.closest("#cancel-edit-btn, [type='reset'], button[data-cancel-form]");
    if (cancelBtn) {
      const container = cancelBtn.closest(".work-grid");
      const form = container?.querySelector("form");
      if (form) {
        form.classList.remove("active");
      }
    }
  });

  render();
}

// Global collections loaded on boot/login
const GLOBAL_COLLECTIONS = ["members", "trainers", "membership_plans"];

// Route to collection mapping
const ROUTE_SCOPES = {
  dashboard: ["users", "payments", "attendance", "trainer_attendance", "progress_records", "workout_logs"],
  "pending-registrations": ["users", "members"],
  managers: ["users"],
  payments: ["payments"],
  "my-payments": ["payments"],
  workouts: ["workout_templates", "workout_assignments", "workout_sessions", "workout_logs", "exercise_library"],
  "my-workout": ["workout_templates", "workout_assignments", "workout_sessions", "workout_logs", "exercise_library"],
  progress: ["progress_records"],
  attendance: ["attendance", "trainer_attendance"],
  "trainer-checkin": ["attendance", "trainer_attendance"],
  "my-checkins": ["attendance", "trainer_attendance"],
  renewals: ["membership_pauses", "payments"],
  reminders: ["reminders"],
  leaderboard: ["attendance", "progress_records", "badges"],
  reports: ["payments", "attendance", "progress_records"],
  trainers: ["workout_assignments", "workout_sessions", "trainer_attendance"],
  "trainer-members": ["workout_assignments", "workout_sessions", "progress_records", "attendance", "workout_logs", "workout_schedules", "workout_templates"],
  settings: [],
  profile: [],
  "my-membership": ["payments"]
};

// Fetch settings + scoped collections into state. Sets state.error on failure.
async function reloadData(targetRoute = state.route) {
  try {
    if (state.profile?.role === "member" && ["pending", "rejected"].includes(state.profile.approvalStatus)) {
      state.data = {};
      state.settings = null;
      state.error = "";
      return;
    }
    const routeCollections = ROUTE_SCOPES[targetRoute] || [];
    const needed = [...new Set([...GLOBAL_COLLECTIONS, ...routeCollections])];

    if (state.profile?.role === "guest") {
      if (!state.settings) state.settings = guestSettings();
      needed.forEach((name) => {
        if (state.data[name] === undefined) {
          if (name === "membership_plans") {
            const saved = localStorage.getItem("gymflow.guest.membership_plans");
            state.data[name] = saved ? JSON.parse(saved) : [
              { id: "plan-monthly", planName: "Monthly Membership", durationDays: 30, price: 1000, description: "Standard monthly access", benefits: "Full gym access, locker rooms" },
              { id: "plan-quarterly", planName: "3 Months Membership", durationDays: 90, price: 2700, description: "Discounted quarterly access", benefits: "Save 10%, full gym access" }
            ];
          } else if (name === "members") {
            const saved = localStorage.getItem("gymflow.guest.members");
            state.data[name] = saved ? JSON.parse(saved) : [guestDemoMember()];
          } else if (name === "workout_templates") {
            const saved = localStorage.getItem("gymflow.guest.workout_templates");
            state.data[name] = saved ? JSON.parse(saved) : [];
          } else if (name === "progress_records") {
            const saved = localStorage.getItem("gymflow.guest.progress_records");
            state.data[name] = saved ? JSON.parse(saved) : [];
          } else if (name === "workout_logs") {
            const saved = localStorage.getItem("gymflow.guest.workout_logs");
            state.data[name] = saved ? JSON.parse(saved) : [];
          } else if (name === "exercise_library") {
            state.data[name] = [
              { id: "ex-bench-press", name: "Bench Press", category: "Chest" },
              { id: "ex-squat", name: "Barbell Squat", category: "Legs" },
              { id: "ex-deadlift", name: "Deadlift", category: "Back" },
              { id: "ex-shoulder-press", name: "Dumbbell Shoulder Press", category: "Shoulders" },
              { id: "ex-bicep-curl", name: "Bicep Curl", category: "Arms" }
            ];
          } else {
            const saved = localStorage.getItem("gymflow.guest." + name);
            state.data[name] = saved ? JSON.parse(saved) : [];
          }
        }
      });
      state.error = "";
      return;
    }

    // For owner role, bypass cache for check-ins so attendance is always freshly fetched from database
    if (state.profile?.role === "owner" && needed.includes("attendance")) {
      delete state.data.attendance;
    }

    // Filter out collections already loaded in state.data
    const toFetch = needed.filter((name) => !state.data[name]);

    const shouldFetchSettings = !state.settings;
    const promises = [];
    if (shouldFetchSettings) {
      promises.push(state.services.data.getSettings());
    }

    toFetch.forEach((name) => {
      promises.push(state.services.data.list(name));
    });

    if (promises.length === 0) return;

    // One denied/unavailable collection must not lock a valid user (e.g.
    // Manager) out of the whole workspace. Load what is allowed, default
    // the rest to empty, and only surface a hard error if everything fails.
    const settled = await Promise.allSettled(promises);
    let resultIdx = 0;
    let failures = 0;
    if (shouldFetchSettings) {
      const r = settled[resultIdx++];
      if (r.status === "fulfilled") {
        state.settings = normalizeSettings(r.value);
      } else {
        failures++;
        state.settings = normalizeSettings({
          id: state.profile.gymId, gymId: state.profile.gymId,
          gymName: state.profile.gymName || "POWER HOUSE GYM", currency: "PKR"
        });
      }
    }
    toFetch.forEach((name) => {
      const r = settled[resultIdx++];
      if (r.status === "fulfilled") state.data[name] = r.value;
      else { failures++; state.data[name] = []; }
    });
    if (failures && failures === settled.length) {
      throw settled.find((r) => r.status === "rejected")?.reason || new Error("Could not load your workspace.");
    }
    state.error = "";
  } catch (error) {
    console.error("Failed to load workspace data.");
    state.error = /offline|unavailable|network/i.test(error?.message || "")
      ? "Can't reach the database. Check your connection (an ad-blocker, VPN, or proxy can block Firestore), then retry."
      : error?.message || "Could not load your workspace.";
  }
}

// Full refresh: reload data and rebuild the whole shell. Used on initial load
// and when shell-level data changes (e.g. gym name in the sidebar).
async function refreshData() {
  state.loading = true;
  state.error = "";
  render();
  await reloadData();
  state.loading = false;
  render();
}

// Scoped refresh: reload data but re-render only the current module's #view,
// avoiding a full shell rebuild (no flicker / scroll jump). Used after form saves.
async function refreshView() {
  await reloadData(state.route);
  if (state.error) {
    render(); // surface the error screen via the full renderer
    return;
  }
  renderView();
}

// Apply a just-saved doc to local state WITHOUT re-reading from the backend.
// save() returns the complete persisted doc, so we upsert it in place and
// re-render only the current view — 0 extra reads per save.
function applyChange(collectionName, savedDoc) {
  if (!savedDoc) return;
  const list = state.data[collectionName] || [];
  const index = list.findIndex((item) => item.id === savedDoc.id);
  if (index >= 0) {
    list[index] = { ...list[index], ...savedDoc };
  } else {
    list.unshift(savedDoc); // newest first, matches list() sort by updatedAt desc
  }
  state.data[collectionName] = list;
  if (state.profile?.role === "guest") {
    localStorage.setItem("gymflow.guest." + collectionName, JSON.stringify(list));
  }
  renderView();
}

// Remove a doc from local state (after a successful delete) and re-render.
function applyRemoval(collectionName, id) {
  state.data[collectionName] = (state.data[collectionName] || []).filter((item) => item.id !== id);
  if (state.profile?.role === "guest") {
    localStorage.setItem("gymflow.guest." + collectionName, JSON.stringify(state.data[collectionName]));
  }
  renderView();
}

function render() {
  // Until the auth provider reports its first result, show the splash rather
  // than the login form — this avoids a flash of the login screen on refresh
  // while a persisted session is being restored.
  if (!state.authReady) {
    appRoot.innerHTML = `
      <div class="boot-screen">
        <img class="boot-mark-image" src="./assets/logo.svg" alt="Power House Gym logo" />
        <div class="boot-title">POWER <em>HOUSE</em> GYM</div>
        <div class="boot-spinner" aria-hidden="true"></div>
        <p>Loading POWER HOUSE GYM...</p>
      </div>
    `;
    return;
  }

  if (!state.profile) {
    renderAuth(appRoot, {
      services: state.services,
      mode: state.services?.mode,
      authError: state.authError,
      onToast: showToast,
      onGuestLogin: async () => {
        state.profile = { role: "guest", uid: "guest-user", name: "Guest Explorer", gymId: "guest-gym" };
        state.settings = guestSettings();
        state.data = {};
        state.route = "dashboard";
        state.loading = true;
        localStorage.setItem("gymflow.guest.profile", JSON.stringify(state.profile));
        history.replaceState(null, "", `${location.pathname}${location.search}#/dashboard`);
        await reloadData();
        state.loading = false;
        render();
      }
    });
    return;
  }

  if (state.route === "profile" && state.profileUnlockedUid !== state.profile.uid) {
    renderProfileProtection();
    if (state.profileAuthStatus === "idle" && !state.profileAuthChecking) {
      protectProfileWithBiometry();
    }
    return;
  }

  if (state.loading) {
    appRoot.innerHTML = `
      <div class="boot-screen">
        <img class="boot-mark-image" src="./assets/logo.svg" alt="Power House Gym logo" />
        <div class="boot-title">POWER <em>HOUSE</em> GYM</div>
        <div class="boot-spinner" aria-hidden="true"></div>
        <p>Syncing workspace...</p>
      </div>
    `;
    return;
  }

  if (state.error) {
    appRoot.innerHTML = `
      <div class="boot-screen">
        <img class="boot-mark-image" src="./assets/logo.svg" alt="" />
        <p class="boot-error">${state.error}</p>
        <div class="button-row">
          <button class="primary-button" data-action="retry">Retry</button>
          <button class="ghost-button" data-action="logout">Sign out</button>
        </div>
      </div>
    `;
    appRoot.querySelector("[data-action='retry']")?.addEventListener("click", () => refreshData());
    appRoot.querySelector("[data-action='logout']")?.addEventListener("click", async () => {
      await state.services.auth.logout();
    });
    return;
  }

  if (state.profile.role === "member" && ["pending", "rejected"].includes(state.profile.approvalStatus)) {
    const pending = state.profile.approvalStatus === "pending";
    appRoot.innerHTML = `
      <div class="boot-screen approval-state-screen">
        <img class="boot-mark-image" src="./assets/logo.svg" alt="" />
        <div class="approval-state-card">
          <span class="material-symbols-outlined">${pending ? "hourglass_top" : "cancel"}</span>
          <h1>${pending ? "Registration Pending" : "Registration Not Approved"}</h1>
          <p>${pending
            ? "Your registration is waiting for approval from the gym management."
            : "Your registration was not approved. Please contact the gym management for more information."}</p>
        </div>
        <div class="button-row" style="justify-content: center;">
          <button class="primary-button" data-action="refresh-approval">Check approval status</button>
          <button class="ghost-button" data-action="logout">Sign out</button>
        </div>
      </div>
    `;
    appRoot.querySelector("[data-action='refresh-approval']")?.addEventListener("click", async (event) => {
      const button = event.currentTarget;
      button.disabled = true;
      try {
        await state.services.auth.refreshProfile();
      } catch (error) {
        showToast(error.message || "Could not refresh registration status.");
      } finally {
        button.disabled = false;
      }
    });
    appRoot.querySelector("[data-action='logout']")?.addEventListener("click", async () => {
      await state.services.auth.logout();
    });
    return;
  }

  // Member restriction checks
  if (state.profile.role === "member") {
    const myMembers = (state.data.members || []).filter(
      (m) => m.uid === state.profile?.uid || (m.email && m.email.toLowerCase() === state.profile?.email?.toLowerCase())
    );
    const myMember = myMembers.find((m) => memberStatus(m) !== "Pending") || myMembers[0];

    if (!myMember) {
      appRoot.innerHTML = `
        <div class="boot-screen">
          <img class="boot-mark-image" src="./assets/logo.svg" alt="" />
          <p class="boot-error" style="font-size: 1.15rem; max-width: 480px; margin: 0 auto 24px; line-height: 1.6; text-align: center;">
            Access Restricted: Please contact the gym owner or trainer to register your account as a member.
          </p>
          <div class="button-row" style="justify-content: center;">
            <button class="ghost-button" data-action="logout">Sign out</button>
          </div>
        </div>
      `;
      appRoot.querySelector("[data-action='logout']")?.addEventListener("click", async () => {
        await state.services.auth.logout();
        showToast("Signed out.");
      });
      return;
    }

    // Auto-link UID if not already done (run before early return status guards)
    if (myMember && !myMember.uid) {
      myMember.uid = state.profile.uid;
      state.services.data.save("members", myMember).catch(() => {
        if (location.hostname === "localhost" || location.hostname === "127.0.0.1") {
          console.info("Member UID linking failed.");
        }
      });
    }

    const status = memberStatus(myMember);

    // Pending membership activation check
    if (status === "Pending" && !state.profile.approvalStatus) {
      appRoot.innerHTML = `
        <div class="boot-screen" style="flex-direction: column; justify-content: center; padding: 20px;">
          <img class="boot-mark-image" src="./assets/logo.svg" alt="" />
          <div class="banner warning-banner" style="padding: 16px 20px; border-radius: 8px; background: var(--warning-bg, rgba(255, 193, 7, 0.15)); color: var(--warning, #ffc107); border: 1px solid rgba(255, 193, 7, 0.25); margin: 0 auto 24px; max-width: 480px; text-align: center; font-size: 1.05rem; display: flex; align-items: center; justify-content: center; gap: 10px; box-shadow: var(--shadow-small);">
            <span class="material-symbols-outlined" style="font-size: 24px;">warning</span>
            <span>Your membership is pending approval. Please contact the gym administrator to activate it.</span>
          </div>
          <div class="button-row" style="justify-content: center; gap: 12px; margin-bottom: 20px;">
            <button class="primary-button" data-action="refresh-activation">
              <span class="material-symbols-outlined" style="font-size: 20px; vertical-align: middle;">refresh</span>Check Activation
            </button>
            <button class="ghost-button" data-action="logout">Sign out</button>
          </div>
        </div>
      `;

      appRoot.querySelector("[data-action='refresh-activation']")?.addEventListener("click", async () => {
        try {
          await refreshData();
          showToast("Checked activation status.");
        } catch (error) {
          if (location.hostname === "localhost" || location.hostname === "127.0.0.1") {
            console.info("Activation status refresh failed.");
          }
          showToast("Failed to refresh activation status.");
        }
      });

      appRoot.querySelector("[data-action='logout']")?.addEventListener("click", async () => {
        await state.services.auth.logout();
        showToast("Signed out.");
      });
      return;
    }

    const isRestricted = status === "Paused" || status === "Suspended" || status === "Expired";
    if (isRestricted) {
      appRoot.innerHTML = `
        <div class="boot-screen">
          <img class="boot-mark-image" src="./assets/logo.svg" alt="" />
          <p class="boot-error" style="font-size: 1.15rem; max-width: 480px; margin: 0 auto 24px; line-height: 1.6; text-align: center;">
            Your subscription is paused or expired. Please renew or make a payment to continue using the application.
          </p>
          <div class="button-row" style="justify-content: center;">
            <button class="ghost-button" data-action="logout">Sign out</button>
          </div>
        </div>
      `;
      appRoot.querySelector("[data-action='logout']")?.addEventListener("click", async () => {
        await state.services.auth.logout();
        showToast("Signed out.");
      });
      return;
    }
  }

  // Route guard: bounce a role off a route it isn't allowed to see.
  const role = state.profile.role || "owner";
  if (!roleAllows(state.route, role)) {
    state.route = "dashboard";
    if (location.hash !== "#/dashboard") {
      history.replaceState(null, "", `${location.pathname}${location.search}#/dashboard`);
    }
  }

  const currentModule = modules[state.route] || dashboardModule;
  const currentNav = nav.find(([key]) => key === state.route) || nav[0];
  const visibleNav = nav.filter(([, , , roles]) => (roles || ALL_ROLES).includes(role));

  appRoot.innerHTML = `
    <aside class="sidebar">
      <div class="brand">
        <img class="brand-logo" src="./assets/logo.svg" alt="" />
        <div>
          <strong>${escapeHtml(state.settings?.gymName || "POWER HOUSE GYM")}</strong>
          <span class="brand-tagline">STRONGER TODAY · HEALTHIER TOMORROW</span>
          <span>${state.services.mode === "firebase" ? "Live Workspace" : "Demo Workspace"}</span>
        </div>
      </div>
      <nav class="nav-list">
        ${visibleNav
          .map(
            ([key, label, icon]) => `
              <a href="#/${key}" class="${key === currentNav[0] ? "active" : ""}" data-label="${label}">
                <span class="nav-icon">${iconSymbol(icon)}</span>
                <span>${label}</span>
              </a>
            `
          )
          .join("")}
      </nav>
      <div class="sidebar-footer">
        <div class="profile-chip" title="Edit Profile">
          <span class="avatar">
            ${state.profile.avatarUrl 
              ? `<img src="${escapeHtml(getAvatarUrl(state.profile.avatarUrl))}" alt="" style="width: 100%; height: 100%; border-radius: 50%; object-fit: cover;" />` 
              : initials(state.profile.name)}
          </span>
          <div>
            <strong>${escapeHtml(state.profile.name)}</strong>
            <span>${escapeHtml(state.profile.role)}</span>
          </div>
        </div>
      </div>
    </aside>
    <main class="workspace">
      <header class="topbar">
        <button class="icon-button mobile-nav" data-action="toggle-nav" aria-label="Open menu" title="Menu">
          <span class="material-symbols-outlined">menu</span>
        </button>
        <div class="topbar-search">
          <span class="material-symbols-outlined">search</span>
          <input type="search" placeholder="Search members, payments…" aria-label="Search" />
        </div>
        <div class="topbar-actions">
          <a class="pill-button" href="#/${state.profile.role === "trainer" ? "trainer-checkin" : "attendance"}">
            <span class="material-symbols-outlined">login</span><span>Check-in</span>
          </a>
          <div class="topbar-user">
            <span class="eyebrow">${state.profile.role}</span>
            <strong>${state.profile.name}</strong>
          </div>
          <button class="theme-toggle" data-action="toggle-theme" aria-label="Toggle theme" title="Toggle dark/light mode">
            <span class="material-symbols-outlined theme-icon-light">dark_mode</span>
            <span class="material-symbols-outlined theme-icon-dark">light_mode</span>
          </button>
          ${
            role === "guest"
              ? `<button class="ghost-button" data-action="guest-auth">Log in / Register</button>`
              : `<button class="ghost-button" data-action="logout">Sign out</button>`
          }
        </div>
      </header>
      <section class="content-panel" id="view">${currentModule.render(makeContext())}</section>
    </main>
    <div class="toast ${state.toast ? "show" : ""}">${state.toast}</div>
    <div class="nav-scrim" data-action="close-nav"></div>
  `;

  bindAppEvents();
  currentModule.bind?.(document.querySelector("#view"), makeContext());
}

// Re-render only the current module's #view (and re-bind it), leaving the
// sidebar/topbar untouched. No-op if the shell isn't mounted yet.
function renderView() {
  const view = document.querySelector("#view");
  if (!view) {
    render();
    return;
  }
  const currentModule = modules[state.route] || dashboardModule;
  view.innerHTML = currentModule.render(makeContext());
  currentModule.bind?.(view, makeContext());
}

function makeContext() {
  // The signed-in member's / trainer's own roster id (doc linked by uid), if any.
  const myMembers = (state.data.members || []).filter(
    (m) => m.uid === state.profile?.uid || (m.email && m.email.toLowerCase() === state.profile?.email?.toLowerCase())
  );
  const myMember = myMembers.find((m) => memberStatus(m) !== "Pending") || myMembers[0] || null;
  const myTrainer = (state.data.trainers || []).find((t) => t.uid === state.profile?.uid) || null;

  const services = { ...state.services };
  if (state.profile?.role === "guest") {
    services.data = {
      ...services.data,
      async save(collection, doc) {
        let savedDoc = { ...doc };
        if (!savedDoc.id) {
          savedDoc.id = "guest-" + collection + "-" + Math.random().toString(36).substr(2, 9);
        }
        savedDoc.updatedAt = new Date().toISOString();
        const list = state.data[collection] || [];
        const index = list.findIndex(item => item.id === savedDoc.id);
        if (index >= 0) {
          list[index] = savedDoc;
        } else {
          list.unshift(savedDoc);
        }
        localStorage.setItem("gymflow.guest." + collection, JSON.stringify(list));
        state.data[collection] = list;
        return savedDoc;
      },
      async remove(collection, id) {
        const list = (state.data[collection] || []).filter(item => item.id !== id);
        localStorage.setItem("gymflow.guest." + collection, JSON.stringify(list));
        state.data[collection] = list;
      }
    };
  }

  return {
    profile: state.profile,
    settings: state.settings,
    data: state.data,
    services: services,
    refresh: refreshData,
    refreshView,
    applyChange,
    applyRemoval,
    myMember,
    myMemberId: myMember?.id || null,
    myTrainer,
    myTrainerId: myTrainer?.id || null,
    navigate(route) {
      location.hash = `#/${route}`;
    },
    toast: showToast
  };
}

function bindAppEvents() {
  document.querySelector(".profile-chip")?.addEventListener("click", () => {
    location.hash = "#/profile";
  });

  document.querySelector("[data-action='logout']")?.addEventListener("click", async () => {
    await state.services.auth.logout();
    showToast("Signed out.");
  });

  document.querySelector("[data-action='guest-auth']")?.addEventListener("click", () => {
    state.profile = null;
    state.settings = null;
    state.data = {};
    state.loading = false;
    state.error = "";
    render();
  });

  document.querySelector("[data-action='toggle-nav']")?.addEventListener("click", () => {
    document.body.classList.toggle("nav-open");
  });

  document.querySelector("[data-action='close-nav']")?.addEventListener("click", () => {
    document.body.classList.remove("nav-open");
  });

  // Close mobile nav when a nav link is clicked
  document.querySelectorAll(".nav-list a").forEach((link) => {
    link.addEventListener("click", () => {
      document.body.classList.remove("nav-open");
    });
  });

  document.querySelector("[data-action='toggle-theme']")?.addEventListener("click", () => {
    const current = document.documentElement.getAttribute("data-theme") || "light";
    const next = current === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem("gf-theme", next);
  });

  const topSearch = document.querySelector(".topbar-search input");
  topSearch?.addEventListener("keydown", (event) => {
    if (event.key !== "Enter") return;
    const term = topSearch.value.trim();
    if (state.route !== "members") location.hash = "#/members";
    requestAnimationFrame(() => {
      const field = document.querySelector("[data-filter='search']");
      if (field) {
        field.value = term;
        field.dispatchEvent(new Event("input", { bubbles: true }));
        field.focus();
      }
    });
  });
}

function showToast(message) {
  state.toast = message;
  const toast = document.querySelector(".toast");
  if (toast) {
    toast.textContent = message;
    toast.classList.add("show");
  }
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => {
    state.toast = "";
    document.querySelector(".toast")?.classList.remove("show");
  }, 2800);
}

function getRoute() {
  return location.hash.replace("#/", "") || "dashboard";
}

function renderProfileProtection() {
  let message = "Confirm your identity to view your profile.";
  if (state.profileAuthStatus === "unavailable") {
    message = "Biometric or device credential authentication is not available or not enrolled on this device.";
  } else if (state.profileAuthStatus === "failed") {
    message = "Authentication was cancelled or did not succeed.";
  } else if (state.profileAuthStatus === "unsupported") {
    message = "This browser does not support native profile protection.";
  }

  appRoot.innerHTML = `
    <main class="boot-screen">
      <section class="approval-state-card" style="max-width:420px;text-align:center;">
        <span class="material-symbols-outlined" style="font-size:48px;">lock</span>
        <h1>Protected Profile</h1>
        <p>${escapeHtml(message)}</p>
        <div class="button-row" style="justify-content:center;">
          ${["failed", "unavailable", "unsupported"].includes(state.profileAuthStatus)
            ? `<button class="primary-button" type="button" data-profile-action="retry">Try Again</button>`
            : ""}
          <button class="ghost-button" type="button" data-profile-action="back">Back</button>
        </div>
      </section>
    </main>
  `;

  appRoot.querySelector("[data-profile-action='retry']")?.addEventListener("click", () => {
    state.profileAuthStatus = "idle";
    state.profileAuthChecking = false;
    protectProfileWithBiometry();
  });
  appRoot.querySelector("[data-profile-action='back']")?.addEventListener("click", () => {
    state.profileUnlockedUid = null;
    history.replaceState(null, "", `${location.pathname}${location.search}#/dashboard`);
    state.route = "dashboard";
    render();
  });
}

async function protectProfileWithBiometry() {
  state.profileAuthChecking = true;

  const capacitor = window.Capacitor;
  if (!capacitor?.isNativePlatform?.()) {
    state.profileAuthStatus = "unsupported";
    state.profileAuthChecking = false;
    renderProfileProtection();
    return;
  }

  try {
    const biometricAuth = capacitor.Plugins?.BiometricAuthNative;
    if (!biometricAuth) {
      state.profileAuthStatus = "unavailable";
      state.profileAuthChecking = false;
      renderProfileProtection();
      return;
    }
    const availability = await biometricAuth.checkBiometry();
    if (!availability.isAvailable) {
      state.profileAuthStatus = "unavailable";
      state.profileAuthChecking = false;
      renderProfileProtection();
      return;
    }

    await biometricAuth.authenticate({
      reason: "Authenticate to view your profile",
      cancelTitle: "Cancel",
      allowDeviceCredential: true,
      androidTitle: "Protected profile",
      androidSubtitle: "Confirm identity",
      androidConfirmationRequired: false
    });
    state.profileUnlockedUid = state.profile.uid;
    state.profileAuthStatus = "success";
  } catch (error) {
    state.profileAuthStatus = "failed";
  } finally {
    state.profileAuthChecking = false;
    render();
  }
}

function iconSymbol(icon) {
  return `<span class="material-symbols-outlined">${icon}</span>`;
}

function initials(name = "") {
  return String(name)
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] || "")
    .join("")
    .toUpperCase() || "PH";
}

function createUnavailableServices() {
  const unavailable = () => {
    throw new Error("Firebase is unavailable. Live gym data cannot be accessed until the connection is restored.");
  };
  return {
    mode: "firebase-unavailable",
    auth: {
      onAuthChange(callback) {
        callback(null);
        return () => {};
      },
      async login() { unavailable(); },
      async registerOwner() { unavailable(); },
      async registerMember() { unavailable(); },
      async registerTrainer() { unavailable(); },
      async logout() {},
      async resetPassword() { unavailable(); },
      async useDemo() { unavailable(); }
    },
    data: {
      async list() { unavailable(); },
      async save() { unavailable(); },
      async remove() { unavailable(); },
      async getSettings() { unavailable(); },
      async saveSettings() { unavailable(); },
      async exportData() { unavailable(); },
      async importData() { unavailable(); }
    }
  };
}

function guestSettings() {
  return {
    gymName: "POWER HOUSE GYM",
    currency: "PKR",
    currencySymbol: "Rs. ",
    ownerName: "Guest Explorer"
  };
}

function guestDemoMember() {
  const date = new Date();
  date.setDate(date.getDate() + 15);
  return {
    id: "guest-demo-member",
    uid: "guest-user",
    gymId: "guest-gym",
    fullName: "Guest Explorer",
    status: "Active",
    planId: "plan-monthly",
    joinDate: new Date().toISOString().slice(0, 10),
    startDate: new Date().toISOString().slice(0, 10),
    endDate: date.toISOString().slice(0, 10)
  };
}

function normalizeSettings(settings) {
  const normalized = { ...(settings || {}) };
  if (/^(gymflow|grip gym)$/i.test(String(normalized.gymName || "").trim())) {
    normalized.gymName = "POWER HOUSE GYM";
  }
  normalized.currency = "PKR";
  normalized.currencySymbol = "Rs. ";
  return normalized;
}

function registerServiceWorker() {
  if (!("serviceWorker" in navigator) || location.protocol === "file:") return;

  const isLocalhost = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);

  if (isLocalhost) {
    // During local development the service worker only gets in the way by serving
    // stale code. Tear down any existing worker + caches so edits always load.
    navigator.serviceWorker.getRegistrations().then((registrations) => {
      registrations.forEach((registration) => registration.unregister());
    });
    if (window.caches?.keys) {
      caches.keys().then((keys) => keys.forEach((key) => caches.delete(key)));
    }
    return;
  }

  navigator.serviceWorker.register("./sw.js").catch(() => {});
}

