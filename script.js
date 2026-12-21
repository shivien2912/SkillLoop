
const storageKey = "skillloop-listings";
const savedKey = "skillloop-saved";
const themeKey = "skillloop-theme";
const $ = (id) => document.getElementById(id);

function readStorage(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

let skills = [];
let saved = readStorage(savedKey, []);
let savedOnly = false;

const cards = $("cards");
const search = $("search");
const filter = $("filter");
const savedBtn = $("savedBtn");
const count = $("count");
const savedCount = $("savedCount");
const themeToggle = $("themeToggle");
const menuToggle = $("menuToggle");
const navLinks = $("navLinks");

function normalize(value) {
  return String(value || "").trim().toLowerCase().replace(/\s+/g, " ");
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;",
    '"': "&quot;", "'": "&#39;"
  })[char]);
}

function isPotentialMatch(person) {
  return skills.some(other =>
    other.id !== person.id &&
    normalize(other.teach) === normalize(person.learn) &&
    normalize(other.learn) === normalize(person.teach)
  );
}

function renderSkills() {
  const query = search.value.toLowerCase().trim();
  const category = filter.value;

  const results = skills.filter(person => {
    const values = [
      person.name, person.teach, person.learn,
      person.category, person.college || ""
    ];

    return values.some(value =>
      String(value).toLowerCase().includes(query)
    ) &&
      (category === "All" || person.category === category) &&
      (!savedOnly || saved.includes(String(person.id)));
  });

  count.textContent = results.length;
  savedCount.textContent = saved.length;

  if (!results.length) {
    cards.innerHTML = '<div class="empty">No shared listings yet. Be the first student to publish a skill exchange.</div>';
    return;
  }

  cards.innerHTML = results.map(person => {
    const id = escapeHTML(String(person.id));
    const isSaved = saved.includes(String(person.id));
    const outgoing = window.skillLoopOutgoingRequests || [];
    const requestSent = outgoing.some(row =>
      row.receiver_id === person.userId
    );

    return `
      <article class="skill-card">
        <div class="card-top">
          <div class="avatar">${escapeHTML(person.initials || String(person.name || "S").slice(0,2).toUpperCase())}</div>
          <span class="category">${escapeHTML(person.category)}</span>
          <button class="save-btn ${isSaved ? "saved" : ""}"
            data-save="${id}"
            aria-label="${isSaved ? "Unsave" : "Save"} ${escapeHTML(person.name)}">
            ${isSaved ? "♥" : "♡"}
          </button>
        </div>

        ${isPotentialMatch(person) ? '<span class="match-badge">✦ TWO-WAY SKILL FIT</span>' : ""}

        <h3>${escapeHTML(person.teach)}</h3>

        <p class="card-name">
          Shared by ${escapeHTML(person.name)}
          ${person.college ? ` · ${escapeHTML(person.college)}` : ""}
        </p>

        <div class="exchange">
          <div>CAN TEACH: <strong>${escapeHTML(person.teach)}</strong></div>
          <div>WANTS TO LEARN: <strong>${escapeHTML(person.learn)}</strong></div>
        </div>

        ${
          person.userId === activeUser?.id
          ? '<div class="connect-btn own-listing">Your listing</div>'
          : `<button class="connect-btn request-btn" type="button"
              data-request="${id}" ${requestSent ? "disabled" : ""}>
              ${requestSent ? "Request sent ✓" : "Send exchange request ↗"}
            </button>`
        }
      </article>
    `;
  }).join("");
}

async function loadSharedListings() {
  if (!cards) return;

  cards.innerHTML = '<div class="empty">Loading student listings...</div>';

  if (!window.skillLoopSupabase) {
    cards.innerHTML = '<div class="empty">Could not connect to the marketplace. Refresh and try again.</div>';
    return;
  }

  try {
    const { data, error } = await window.skillLoopSupabase
      .from("skill_listings")
      .select("id, user_id, student_name, college, teach_skill, learn_skill, category, created_at")
      .order("created_at", { ascending: false });

    if (error) throw error;

    skills = (data || []).map(row => ({
      id: String(row.id),
      userId: row.user_id,
      name: row.student_name,
      initials: String(row.student_name || "S")
        .split(/\s+/).map(part => part[0]).join("").slice(0,2).toUpperCase(),
      teach: row.teach_skill,
      learn: row.learn_skill,
      category: row.category,
      college: row.college || ""
    }));

    renderSkills();
  } catch (error) {
    console.error("Marketplace load failed:", error);
    cards.innerHTML = `<div class="empty">Could not load listings: ${escapeHTML(error.message)}. Check that the marketplace SQL setup has been run in Supabase.</div>`;
  }
}

// EXCHANGE REQUESTS

const receivedRequestsEl = $("receivedRequests");
const sentRequestsEl = $("sentRequests");
const requestsMessage = $("requestsMessage");
const receivedRequestCount = $("receivedRequestCount");
const sentRequestCount = $("sentRequestCount");

function requestNotice(message, type = "") {
  if (!requestsMessage) return;
  requestsMessage.textContent = message;
  requestsMessage.className = `profile-message ${type}`;
}

function requestStatusLabel(status) {
  return status === "accepted" ? "Accepted" :
    status === "rejected" ? "Declined" : "Pending";
}

function renderRequestList(container, rows, direction) {
  if (!rows.length) {
    container.innerHTML = '<p class="empty">No requests here yet.</p>';
    return;
  }

  container.innerHTML = rows.map(row => {
    const otherName = direction === "received"
      ? row.sender_name
      : row.receiver_name;

    const actions = direction === "received" && row.status === "pending"
      ? `<div class="request-actions">
          <button class="request-action accept"
            data-request-action="accepted"
            data-request-id="${escapeHTML(row.id)}">Accept</button>
          <button class="request-action reject"
            data-request-action="rejected"
            data-request-id="${escapeHTML(row.id)}">Decline</button>
        </div>`
      : "";

    return `
      <article class="request-card">
        <div class="request-card-top">
          <strong>${escapeHTML(otherName || "SkillLoop student")}</strong>
          <span class="request-status ${escapeHTML(row.status)}">
            ${requestStatusLabel(row.status)}
          </span>
        </div>
        <p><strong>Interested in:</strong> ${escapeHTML(row.listing_skill || "Skill exchange")}</p>
        <p class="request-note">${escapeHTML(row.message || "")}</p>
        <small>${direction === "received" ? "Sent to you" : "Sent by you"}</small>
        ${actions}
      </article>
    `;
  }).join("");
}

async function loadExchangeRequests() {
  if (!activeUser || !authClient ||
      !receivedRequestsEl || !sentRequestsEl) return;

  receivedRequestsEl.innerHTML = '<p class="empty">Loading requests...</p>';
  sentRequestsEl.innerHTML = '<p class="empty">Loading requests...</p>';

  try {
    const { data, error } = await authClient
      .from("skill_exchange_requests")
      .select("id, listing_id, sender_id, receiver_id, sender_name, receiver_name, listing_skill, message, status, created_at")
      .or(`sender_id.eq.${activeUser.id},receiver_id.eq.${activeUser.id}`)
      .order("created_at", { ascending: false });

    if (error) throw error;

    const rows = data || [];
    const received = rows.filter(row => row.receiver_id === activeUser.id);
    const sent = rows.filter(row => row.sender_id === activeUser.id);

    receivedRequestCount.textContent = received.length;
    sentRequestCount.textContent = sent.length;

    renderRequestList(receivedRequestsEl, received, "received");
    renderRequestList(sentRequestsEl, sent, "sent");

    window.skillLoopOutgoingRequests = sent;
    renderSkills();

  } catch (error) {
    console.error("Could not load exchange requests:", error);
    receivedRequestsEl.innerHTML = `<p class="empty">Could not load requests: ${escapeHTML(error.message)}</p>`;
    sentRequestsEl.innerHTML = '<p class="empty">Requests unavailable.</p>';
  }
}

async function sendExchangeRequest(listingId) {
  if (!activeUser) {
    location.hash = "account";
    alert("Please log in before sending an exchange request.");
    return;
  }

  const listing = skills.find(item => String(item.id) === String(listingId));
  if (!listing) return;

  if (listing.userId === activeUser.id) {
    alert("You cannot send a request to your own listing.");
    return;
  }

  const outgoing = window.skillLoopOutgoingRequests || [];
  const existing = outgoing.find(row => row.receiver_id === listing.userId);

  if (existing) {
    alert(`You have already sent a request to ${listing.name}. Status: ${requestStatusLabel(existing.status)}.`);
    return;
  }

  const defaultMessage = `Hi ${listing.name}! I'd like to connect and learn about ${listing.teach}. Would you be interested in an exchange?`;
  const message = window.prompt("Add a short message with your request:", defaultMessage);

  if (message === null) return;

  if (!message.trim()) {
    alert("Please add a short message before sending.");
    return;
  }

  try {
    const { error } = await authClient
      .from("skill_exchange_requests")
      .insert({
        listing_id: listing.id,
        sender_id: activeUser.id,
        receiver_id: listing.userId,
        sender_name: $("profileName").value.trim() ||
          activeUser.user_metadata?.full_name || activeUser.email,
        receiver_name: listing.name,
        listing_skill: listing.teach,
        message: message.trim().slice(0, 500),
        status: "pending"
      });

    if (error) throw error;

    alert("Your exchange request has been sent!");
    await loadExchangeRequests();
    renderSkills();

  } catch (error) {
    console.error("Request send failed:", error);
    alert(`Could not send request: ${error.message}`);
  }
}

async function updateExchangeRequest(requestId, status) {
  if (!["accepted", "rejected"].includes(status) || !activeUser) return;

  try {
    const { error } = await authClient
      .from("skill_exchange_requests")
      .update({
        status,
        updated_at: new Date().toISOString()
      })
      .eq("id", requestId)
      .eq("receiver_id", activeUser.id)
      .eq("status", "pending");

    if (error) throw error;

    requestNotice(
      status === "accepted"
        ? "Request accepted. You can now coordinate your skill exchange!"
        : "Request declined.",
      "success"
    );

    await loadExchangeRequests();

  } catch (error) {
    console.error("Request update failed:", error);
    requestNotice(`Could not update request: ${error.message}`, "error");
  }
}

cards.addEventListener("click", event => {
  const button = event.target.closest("[data-request]");
  if (button) sendExchangeRequest(button.dataset.request);
});

receivedRequestsEl?.addEventListener("click", event => {
  const button = event.target.closest("[data-request-action]");
  if (button) {
    updateExchangeRequest(button.dataset.requestId, button.dataset.requestAction);
  }
});

$("refreshRequestsBtn")?.addEventListener("click", loadExchangeRequests);

// SEARCH, FILTER AND SAVED LISTINGS

search.addEventListener("input", renderSkills);
filter.addEventListener("change", renderSkills);

savedBtn.addEventListener("click", () => {
  savedOnly = !savedOnly;
  savedBtn.classList.toggle("active", savedOnly);
  savedBtn.innerHTML = `${savedOnly ? "♥" : "♡"} Saved <span id="savedCount">${saved.length}</span>`;
  renderSkills();
});

cards.addEventListener("click", event => {
  const button = event.target.closest("[data-save]");
  if (!button) return;

  const id = String(button.dataset.save);
  saved = saved.includes(id)
    ? saved.filter(item => item !== id)
    : [...saved, id];

  localStorage.setItem(savedKey, JSON.stringify(saved));
  renderSkills();
});

// CREATE LISTING

$("skillForm").addEventListener("submit", async event => {
  event.preventDefault();

  const message = $("formMessage");

  if (!activeUser || !window.skillLoopSupabase) {
    message.textContent = "Please log in before publishing a listing.";
    message.className = "form-message error";
    location.hash = "account";
    return;
  }

  const teach = $("skill").value.trim();
  const learn = $("wanted").value.trim();
  const category = $("category").value;

  const name = $("person").value.trim() ||
    $("profileName").value.trim() ||
    activeUser.user_metadata?.full_name ||
    activeUser.email;

  if (!name || !teach || !learn || !category) return;

  const button = event.submitter;
  button.disabled = true;
  button.textContent = "Publishing...";

  message.textContent = "Publishing your listing to the shared marketplace...";
  message.className = "form-message";

  try {
    const { error } = await window.skillLoopSupabase
      .from("skill_listings")
      .insert({
        user_id: activeUser.id,
        student_name: name,
        college: $("profileCollege").value.trim(),
        teach_skill: teach,
        learn_skill: learn,
        category
      });

    if (error) throw error;

    event.target.reset();
    message.textContent = "Your listing is now visible to other SkillLoop students!";
    message.className = "form-message success";

    savedOnly = false;
    savedBtn.classList.remove("active");
    search.value = "";
    filter.value = "All";

    await loadSharedListings();

  } catch (error) {
    console.error("Listing publish failed:", error);
    message.textContent = error.code === "23505"
      ? "You have already published this listing."
      : `Could not publish listing: ${error.message}`;
    message.className = "form-message error";

  } finally {
    button.disabled = false;
    button.innerHTML = 'Publish my listing <span>↗</span>';
  }
});

// THEME AND NAVIGATION

function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  themeToggle.textContent = theme === "light" ? "☾" : "☼";

  themeToggle.setAttribute(
    "aria-label",
    theme === "light" ? "Switch to dark theme" : "Switch to light theme"
  );

  localStorage.setItem(themeKey, theme);
}

themeToggle.addEventListener("click", () => {
  setTheme(
    document.documentElement.dataset.theme === "light" ? "dark" : "light"
  );
});

menuToggle.addEventListener("click", () => {
  const open = navLinks.classList.toggle("open");
  menuToggle.setAttribute("aria-expanded", String(open));
  menuToggle.textContent = open ? "×" : "☰";
});

navLinks.addEventListener("click", event => {
  if (event.target.closest("a")) {
    navLinks.classList.remove("open");
    menuToggle.setAttribute("aria-expanded", "false");
    menuToggle.textContent = "☰";
  }
});

// SUPABASE AUTHENTICATION

const authClient = window.skillLoopSupabase;
const authMessage = $("authMessage");
const accountStatus = $("accountStatus");
const authCard = $("authCard");
const loginForm = $("loginForm");
const registerForm = $("registerForm");
const logoutBtn = $("logoutBtn");
const showLogin = $("showLogin");
const showRegister = $("showRegister");

function showAuthMessage(message, type = "info") {
  authMessage.textContent = message;
  authMessage.className = `auth-message ${type}`;
}

function switchAuthTab(tab) {
  const registering = tab === "register";
  loginForm.hidden = registering;
  registerForm.hidden = !registering;
  showLogin.classList.toggle("active", !registering);
  showRegister.classList.toggle("active", registering);
  showAuthMessage("");
}

// FORGOT PASSWORD

$("forgotBtn").addEventListener("click", async () => {
  const email = $("loginEmail").value.trim();

  if (!authClient || !email || !$("loginEmail").checkValidity()) {
    showAuthMessage("Type your email address above, then click Forgot password.", "error");
    return;
  }

  const button = $("forgotBtn");
  button.disabled = true;
  showAuthMessage("Sending reset link...");

  const { error } = await authClient.auth.resetPasswordForEmail(email, {
    redirectTo: window.location.origin + window.location.pathname
  });

  button.disabled = false;

  if (error) {
    showAuthMessage(error.message, "error");
  } else {
    showAuthMessage("If an account exists for that email, a reset link is on its way.", "success");
  }
});

// Registered immediately so the event from the email link is not missed.
authClient?.auth.onAuthStateChange(event => {
  if (event === "SIGNED_OUT") $("newPasswordForm").hidden = true;
  if (event !== "PASSWORD_RECOVERY") return;
  $("newPasswordForm").hidden = false;
  $("newPasswordForm").scrollIntoView();
});

if (window.location.hash.includes("error_code=otp_expired")) {
  showAuthMessage("That reset or verification link has expired. Please request a new one.", "error");
  $("account").scrollIntoView();
}

$("newPasswordForm").addEventListener("submit", async event => {
  event.preventDefault();

  const button = $("newPasswordBtn");
  const message = $("newPasswordMessage");
  button.disabled = true;
  message.textContent = "Saving...";
  message.className = "auth-message";

  const { error } = await authClient.auth.updateUser({
    password: $("newPassword").value
  });

  button.disabled = false;
  message.textContent = error ? error.message : "Password changed. You are logged in.";
  message.className = `auth-message ${error ? "error" : "success"}`;
  if (!error) event.target.reset();
});

showLogin.addEventListener("click", () => switchAuthTab("login"));
showRegister.addEventListener("click", () => switchAuthTab("register"));

function displayUser(user) {
  activeUser = user || null;

  if (user) {
    const displayName = user.user_metadata?.full_name || user.email || "Student";

    profileSection.hidden = false;
    loadStudentProfile(user);
    loadExchangeRequests();

    accountStatus.textContent = `Welcome, ${displayName}! Your SkillLoop account is active.`;
    accountStatus.classList.add("signed-in");
    authCard.hidden = true;
    logoutBtn.hidden = false;
    $("navAccountBtn").textContent = "My account ✓";

  } else {
    profileSection.hidden = true;
    profileForm.reset();

    if (receivedRequestsEl) {
      receivedRequestsEl.innerHTML = '<p class="empty">Log in to view requests.</p>';
    }

    if (sentRequestsEl) {
      sentRequestsEl.innerHTML = '<p class="empty">Log in to view requests.</p>';
    }

    if (receivedRequestCount) receivedRequestCount.textContent = "0";
    if (sentRequestCount) sentRequestCount.textContent = "0";

    window.skillLoopOutgoingRequests = [];
    updateProfilePreview();

    accountStatus.textContent = "You are not logged in yet.";
    accountStatus.classList.remove("signed-in");
    authCard.hidden = false;
    logoutBtn.hidden = true;
    $("navAccountBtn").innerHTML = 'Join the loop <span>↗</span>';
  }
}

loginForm.addEventListener("submit", async event => {
  event.preventDefault();

  if (!authClient) {
    showAuthMessage("Supabase did not load. Refresh the page and try again.", "error");
    return;
  }

  const button = $("loginBtn");
  button.disabled = true;
  button.textContent = "Logging in...";
  showAuthMessage("Signing you in...");

  try {
    const { data, error } = await authClient.auth.signInWithPassword({
      email: $("loginEmail").value.trim(),
      password: $("loginPassword").value
    });

    if (error) throw error;

    displayUser(data.user);
    showAuthMessage("Login successful. Welcome to SkillLoop!", "success");
    loginForm.reset();

  } catch (error) {
    console.error("Login failed:", error);
    showAuthMessage(error.message || "Login failed. Please check your details.", "error");

  } finally {
    button.disabled = false;
    button.innerHTML = 'Log in <span>↗</span>';
  }
});

registerForm.addEventListener("submit", async event => {
  event.preventDefault();

  if (!authClient) {
    showAuthMessage("Supabase did not load. Refresh the page and try again.", "error");
    return;
  }

  const button = $("registerBtn");
  button.disabled = true;
  button.textContent = "Creating account...";
  showAuthMessage("Creating your account...");

  const fullName = $("registerName").value.trim();
  const email = $("registerEmail").value.trim();
  const password = $("registerPassword").value;

  try {
    const { data, error } = await authClient.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName },
        emailRedirectTo: window.location.origin
      }
    });

    if (error) throw error;
    registerForm.reset();

    if (data.session && data.user) {
      displayUser(data.user);
      showAuthMessage("Your account is ready. Welcome to SkillLoop!", "success");
    } else {
      switchAuthTab("login");
      showAuthMessage(
        "Check your email for the verification link. After verifying, log in here.",
        "success"
      );
    }

  } catch (error) {
    showAuthMessage(error.message || "Registration failed. Please try again.", "error");

  } finally {
    button.disabled = false;
    button.innerHTML = 'Create account <span>↗</span>';
  }
});

logoutBtn.addEventListener("click", async () => {
  if (!authClient) return;

  logoutBtn.disabled = true;

  try {
    const { error } = await authClient.auth.signOut();
    if (error) throw error;

    displayUser(null);
    showAuthMessage("You have logged out.", "success");

  } catch (error) {
    showAuthMessage(error.message || "Could not log out.", "error");

  } finally {
    logoutBtn.disabled = false;
  }
});

async function initializeAuth() {
  if (!authClient) {
    accountStatus.textContent = "Supabase connection unavailable. Check the browser console.";
    showAuthMessage("Supabase did not initialize. Check the script files and internet connection.", "error");
    return;
  }

  try {
    const { data, error } = await authClient.auth.getSession();
    if (error) throw error;

    displayUser(data.session?.user || null);
    await loadSharedListings();

    authClient.auth.onAuthStateChange((_event, session) => {
      displayUser(session?.user || null);
      loadSharedListings();
    });

  } catch (error) {
    accountStatus.textContent = "Could not check account status.";
    showAuthMessage(error.message, "error");
  }
}

// STUDENT PROFILE

const profileForm = $("profileForm");
const profileSection = $("dashboard");
const profileMessage = $("profileMessage");

let activeUser = null;

function splitSkills(value) {
  return value.split(",").map(item => item.trim()).filter(Boolean).slice(0, 20);
}

function renderSkillPills(container, items, emptyText) {
  container.innerHTML = items.length
    ? items.map(item => `<span class="skill-pill">${escapeHTML(item)}</span>`).join("")
    : `<span class="skill-pill muted-pill">${escapeHTML(emptyText)}</span>`;
}

function updateProfilePreview() {
  const name = $("profileName").value.trim() || "Your name";
  const college = $("profileCollege").value.trim() || "Your college";
  const bio = $("profileBio").value.trim() || "Your introduction will appear here.";
  const teach = splitSkills($("profileTeach").value);
  const learn = splitSkills($("profileLearn").value);

  $("previewName").textContent = name;
  $("previewCollege").textContent = college;
  $("previewBio").textContent = bio;

  $("previewAvatar").textContent = name === "Your name"
    ? "SL"
    : name.split(/\s+/).map(part => part[0]).join("").slice(0, 2).toUpperCase();

  renderSkillPills($("previewTeach"), teach, "Add your skills");
  renderSkillPills($("previewLearn"), learn, "Add learning goals");
}

["profileName", "profileCollege", "profileBio", "profileTeach", "profileLearn"].forEach(id => {
  $(id).addEventListener("input", updateProfilePreview);
});

async function loadStudentProfile(user) {
  if (!authClient || !user) return;

  profileSection.hidden = false;
  profileMessage.textContent = "Loading your profile...";

  try {
    const { data, error } = await authClient
      .from("profiles")
      .select("id, full_name, college, bio, teach_skills, learn_skills")
      .eq("id", user.id)
      .maybeSingle();

    if (error) throw error;

    const profile = data || {};
    $("profileName").value = profile.full_name || user.user_metadata?.full_name || "";
    $("profileCollege").value = profile.college || "";
    $("profileBio").value = profile.bio || "";
    $("profileTeach").value = Array.isArray(profile.teach_skills)
      ? profile.teach_skills.join(", ") : "";
    $("profileLearn").value = Array.isArray(profile.learn_skills)
      ? profile.learn_skills.join(", ") : "";

    updateProfilePreview();

    profileMessage.textContent = data
      ? "Your saved profile is ready."
      : "Complete your profile and save it.";

    profileMessage.className = "profile-message";

  } catch (error) {
    profileMessage.textContent = `Could not load profile: ${error.message}`;
    profileMessage.className = "profile-message error";
  }
}

profileForm.addEventListener("submit", async event => {
  event.preventDefault();

  if (!activeUser || !authClient) {
    profileMessage.textContent = "Please log in before saving your profile.";
    profileMessage.className = "profile-message error";
    return;
  }

  const button = $("saveProfileBtn");
  button.disabled = true;
  button.textContent = "Saving profile...";

  profileMessage.textContent = "Saving your details securely...";
  profileMessage.className = "profile-message";

  const profileData = {
    id: activeUser.id,
    full_name: $("profileName").value.trim(),
    college: $("profileCollege").value.trim(),
    bio: $("profileBio").value.trim(),
    teach_skills: splitSkills($("profileTeach").value),
    learn_skills: splitSkills($("profileLearn").value),
    updated_at: new Date().toISOString()
  };

  try {
    const { error } = await authClient
      .from("profiles")
      .upsert(profileData, { onConflict: "id" });

    if (error) throw error;

    profileMessage.textContent = "Profile saved successfully! Your details are stored in Supabase.";
    profileMessage.className = "profile-message success";

    accountStatus.textContent = `Welcome, ${profileData.full_name || activeUser.email}! Your SkillLoop account is active.`;

  } catch (error) {
    profileMessage.textContent = `Could not save profile: ${error.message}`;
    profileMessage.className = "profile-message error";

  } finally {
    button.disabled = false;
    button.innerHTML = 'Save my profile <span>↗</span>';
  }
});

// PHASE 6 — ENHANCED PRIVATE CHAT

const chatContactsEl = $("chatContacts");
const chatMessagesEl = $("chatMessages");
const chatActive = $("chatActive");
const chatEmpty = $("chatEmpty");
const chatForm = $("chatForm");
const chatInput = $("chatInput");
const chatMessageStatus = $("chatMessageStatus");
const chatPartnerNameEl = $("chatPartnerName");

let activeChatRequest = null;
let activeChatPartnerId = null;
let activeChatPartnerName = "Student";
let chatRealtimeChannel = null;
let chatOverviewChannel = null;
let chatContactsCache = [];

function chatNotice(message, type = "") {
  if (!chatMessageStatus) return;
  chatMessageStatus.textContent = message;
  chatMessageStatus.className = `chat-message-status ${type}`;
}

function chatReadKey(requestId) {
  return `skillloop-chat-read-${activeUser?.id}-${requestId}`;
}

function getChatReadTime(requestId) {
  return Number(localStorage.getItem(chatReadKey(requestId)) || 0);
}

function markChatAsRead(requestId) {
  localStorage.setItem(chatReadKey(requestId), String(Date.now()));
}

function formatChatTime(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString([], {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit"
  });
}

function getChatPartner(request) {
  return request.sender_id === activeUser.id
    ? { id: request.receiver_id, name: request.receiver_name || "Student" }
    : { id: request.sender_id, name: request.sender_name || "Student" };
}

async function loadChatContacts() {
  if (!activeUser || !authClient || !chatContactsEl) return;

  chatContactsEl.innerHTML = '<p class="empty">Loading your connections...</p>';

  try {
    const { data, error } = await authClient
      .from("skill_exchange_requests")
      .select("id,sender_id,receiver_id,sender_name,receiver_name,listing_skill,status,created_at")
      .or(`sender_id.eq.${activeUser.id},receiver_id.eq.${activeUser.id}`)
      .eq("status", "accepted")
      .order("created_at", { ascending: false });

    if (error) throw error;

    const unique = new Map();
    (data || []).forEach(request => {
      const partner = getChatPartner(request);
      if (!unique.has(partner.id)) {
        unique.set(partner.id, {
          ...partner,
          requestId: request.id,
          skill: request.listing_skill || "Skill exchange"
        });
      }
    });

    const contacts = [...unique.values()];

    if (!contacts.length) {
      chatContactsCache = [];
      chatContactsEl.innerHTML = '<p class="empty">No accepted connections yet. Accept a request to start chatting.</p>';
      return;
    }

    const requestIds = contacts.map(person => person.requestId);

    const { data: messages, error: messageError } = await authClient
      .from("skill_messages")
      .select("id,request_id,sender_id,recipient_id,body,created_at")
      .in("request_id", requestIds)
      .order("created_at", { ascending: false });

    if (messageError) throw messageError;

    const latestByRequest = new Map();
    const unreadByRequest = new Map();

    (messages || []).forEach(message => {
      if (!latestByRequest.has(message.request_id)) {
        latestByRequest.set(message.request_id, message);
      }

      const isUnread = message.sender_id !== activeUser.id &&
        message.created_at &&
        new Date(message.created_at).getTime() > getChatReadTime(message.request_id);

      if (isUnread) {
        unreadByRequest.set(
          message.request_id,
          (unreadByRequest.get(message.request_id) || 0) + 1
        );
      }
    });

    contacts.forEach(person => {
      person.latestMessage = latestByRequest.get(person.requestId) || null;
      person.unreadCount = activeChatRequest === person.requestId
        ? 0
        : (unreadByRequest.get(person.requestId) || 0);
    });

    contacts.sort((a, b) => {
      const timeA = new Date(a.latestMessage?.created_at || 0).getTime();
      const timeB = new Date(b.latestMessage?.created_at || 0).getTime();
      return timeB - timeA;
    });

    chatContactsCache = contacts;

    chatContactsEl.innerHTML = contacts.map(person => {
      const latest = person.latestMessage;
      const preview = latest
        ? `${latest.sender_id === activeUser.id ? "You: " : ""}${latest.body}`
        : person.skill;

      const unreadBadge = person.unreadCount
        ? `<span class="chat-unread-badge">${person.unreadCount > 99 ? "99+" : person.unreadCount}</span>`
        : "";

      const isActive = activeChatRequest === person.requestId;

      return `
        <button type="button" class="chat-contact ${isActive ? "active" : ""}"
          data-open-chat="${escapeHTML(person.requestId)}">
          <span class="chat-contact-avatar">${escapeHTML(person.name.slice(0, 1).toUpperCase())}</span>
          <span class="chat-contact-details">
            <strong>${escapeHTML(person.name)}</strong>
            <small class="chat-contact-preview">${escapeHTML(preview || "Start a conversation")}</small>
            <small class="chat-contact-time">${latest ? escapeHTML(formatChatTime(latest.created_at)) : "New connection"}</small>
          </span>
          ${unreadBadge}
        </button>
      `;
    }).join("");

  } catch (error) {
    console.error("Chat contacts error:", error);
    chatContactsEl.innerHTML = `<p class="empty">Could not load connections: ${escapeHTML(error.message)}</p>`;
  }
}

async function openSkillChat(requestId) {
  if (!activeUser || !authClient) return;

  try {
    const { data: request, error } = await authClient
      .from("skill_exchange_requests")
      .select("*")
      .eq("id", requestId)
      .maybeSingle();

    if (error) throw error;

    if (!request || request.status !== "accepted" ||
        ![request.sender_id, request.receiver_id].includes(activeUser.id)) {
      throw new Error("Only accepted connections can open this chat.");
    }

    const partner = getChatPartner(request);

    activeChatRequest = request.id;
    activeChatPartnerId = partner.id;
    activeChatPartnerName = partner.name;

    if (chatPartnerNameEl) chatPartnerNameEl.textContent = partner.name;
    if (chatEmpty) chatEmpty.hidden = true;
    if (chatActive) chatActive.hidden = false;

    chatNotice("");
    await loadChatMessages();
    markChatAsRead(request.id);
    await loadChatContacts();

    if (chatRealtimeChannel) {
      await authClient.removeChannel(chatRealtimeChannel);
    }

    chatRealtimeChannel = authClient
      .channel(`skillloop-chat-${request.id}`)
      .on("postgres_changes", {
        event: "INSERT",
        schema: "public",
        table: "skill_messages",
        filter: `request_id=eq.${request.id}`
      }, async payload => {
        await loadChatMessages();

        if (payload.new?.sender_id !== activeUser?.id &&
            activeChatRequest === request.id) {
          markChatAsRead(request.id);
        }

        await loadChatContacts();
      })
      .subscribe();

  } catch (error) {
    console.error("Open chat error:", error);
    chatNotice(error.message, "error");
  }
}

async function loadChatMessages() {
  if (!activeChatRequest || !activeUser || !chatMessagesEl) return;

  try {
    const { data, error } = await authClient
      .from("skill_messages")
      .select("id,sender_id,body,created_at")
      .eq("request_id", activeChatRequest)
      .order("created_at", { ascending: true });

    if (error) throw error;

    if (!data || !data.length) {
      chatMessagesEl.innerHTML = '<p class="empty">No messages yet. Say hello!</p>';
      return;
    }

    chatMessagesEl.innerHTML = data.map(message => {
      const mine = message.sender_id === activeUser.id;
      const senderName = mine ? "You" : activeChatPartnerName;

      return `
        <article class="chat-bubble ${mine ? "mine" : "theirs"}">
          <p>${escapeHTML(message.body)}</p>
          <small>${escapeHTML(senderName)} · ${escapeHTML(formatChatTime(message.created_at))}</small>
        </article>
      `;
    }).join("");

    chatMessagesEl.scrollTop = chatMessagesEl.scrollHeight;

  } catch (error) {
    console.error("Load messages error:", error);
    chatMessagesEl.innerHTML = `<p class="empty">Could not load messages: ${escapeHTML(error.message)}</p>`;
  }
}

chatForm?.addEventListener("submit", async event => {
  event.preventDefault();

  const body = chatInput.value.trim();

  if (!body || !activeChatRequest ||
      !activeChatPartnerId || !activeUser) return;

  const button = $("sendChatBtn");
  button.disabled = true;
  chatNotice("Sending message...");

  try {
    const { error } = await authClient
      .from("skill_messages")
      .insert({
        request_id: activeChatRequest,
        sender_id: activeUser.id,
        recipient_id: activeChatPartnerId,
        body: body.slice(0, 2000)
      });

    if (error) throw error;

    chatInput.value = "";
    chatNotice("Message sent!", "success");

    await loadChatMessages();
    await loadChatContacts();

  } catch (error) {
    console.error("Send message error:", error);
    chatNotice(error.message, "error");

  } finally {
    button.disabled = false;
    chatInput.focus();
  }
});

chatContactsEl?.addEventListener("click", event => {
  const button = event.target.closest("[data-open-chat]");
  if (button) openSkillChat(button.dataset.openChat);
});

$("refreshChatBtn")?.addEventListener("click", async () => {
  await loadChatMessages();

  if (activeChatRequest) markChatAsRead(activeChatRequest);

  await loadChatContacts();
});

function startChatOverviewRealtime() {
  if (!authClient || !activeUser) return;

  if (chatOverviewChannel) {
    authClient.removeChannel(chatOverviewChannel);
  }

  chatOverviewChannel = authClient
    .channel(`skillloop-chat-overview-${activeUser.id}`)
    .on("postgres_changes", {
      event: "INSERT",
      schema: "public",
      table: "skill_messages"
    }, async payload => {
      const message = payload.new;

      if (message?.sender_id === activeUser?.id ||
          message?.recipient_id === activeUser?.id) {

        if (activeChatRequest === message.request_id &&
            message.sender_id !== activeUser.id) {
          markChatAsRead(message.request_id);
          await loadChatMessages();
        }

        await loadChatContacts();
      }
    })
    .subscribe();
}

const previousLoadExchangeRequests = loadExchangeRequests;

loadExchangeRequests = async function () {
  await previousLoadExchangeRequests();
  if (activeUser) await loadChatContacts();
};

const previousDisplayUser = displayUser;

displayUser = function (user) {
  previousDisplayUser(user);

  if (user) {
    loadChatContacts();
    startChatOverviewRealtime();

  } else {
    activeChatRequest = null;
    activeChatPartnerId = null;
    activeChatPartnerName = "Student";

    if (chatActive) chatActive.hidden = true;
    if (chatEmpty) chatEmpty.hidden = false;

    if (chatContactsEl) {
      chatContactsEl.innerHTML = '<p class="empty">Log in to see your connections.</p>';
    }

    if (chatRealtimeChannel && authClient) {
      authClient.removeChannel(chatRealtimeChannel);
    }

    if (chatOverviewChannel &&
const storageKey = "skillloop-listings";
const savedKey = "skillloop-saved";
const themeKey = "skillloop-theme";
const $ = (id) => document.getElementById(id);

function readStorage(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

let skills = [];
let saved = readStorage(savedKey, []);
let savedOnly = false;

const cards = $("cards");
const search = $("search");
const filter = $("filter");
const savedBtn = $("savedBtn");
const count = $("count");
const savedCount = $("savedCount");
const themeToggle = $("themeToggle");
const menuToggle = $("menuToggle");
const navLinks = $("navLinks");

function normalize(value) {
  return String(value || "").trim().toLowerCase().replace(/\s+/g, " ");
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;",
    '"': "&quot;", "'": "&#39;"
  })[char]);
}

function isPotentialMatch(person) {
  return skills.some(other =>
    other.id !== person.id &&
    normalize(other.teach) === normalize(person.learn) &&
    normalize(other.learn) === normalize(person.teach)
  );
}

function renderSkills() {
  const query = search.value.toLowerCase().trim();
  const category = filter.value;

  const results = skills.filter(person => {
    const values = [
      person.name, person.teach, person.learn,
      person.category, person.college || ""
    ];

    return values.some(value =>
      String(value).toLowerCase().includes(query)
    ) &&
      (category === "All" || person.category === category) &&
      (!savedOnly || saved.includes(String(person.id)));
  });

  count.textContent = results.length;
  savedCount.textContent = saved.length;

  if (!results.length) {
    cards.innerHTML = '<div class="empty">No shared listings yet. Be the first student to publish a skill exchange.</div>';
    return;
  }

  cards.innerHTML = results.map(person => {
    const id = escapeHTML(String(person.id));
    const isSaved = saved.includes(String(person.id));
    const outgoing = window.skillLoopOutgoingRequests || [];
    const requestSent = outgoing.some(row =>
      row.receiver_id === person.userId
    );

    return `
      <article class="skill-card">
        <div class="card-top">
          <div class="avatar">${escapeHTML(person.initials || String(person.name || "S").slice(0,2).toUpperCase())}</div>
          <span class="category">${escapeHTML(person.category)}</span>
          <button class="save-btn ${isSaved ? "saved" : ""}"
            data-save="${id}"
            aria-label="${isSaved ? "Unsave" : "Save"} ${escapeHTML(person.name)}">
            ${isSaved ? "♥" : "♡"}
          </button>
        </div>

        ${isPotentialMatch(person) ? '<span class="match-badge">✦ TWO-WAY SKILL FIT</span>' : ""}

        <h3>${escapeHTML(person.teach)}</h3>

        <p class="card-name">
          Shared by ${escapeHTML(person.name)}
          ${person.college ? ` · ${escapeHTML(person.college)}` : ""}
        </p>

        <div class="exchange">
          <div>CAN TEACH: <strong>${escapeHTML(person.teach)}</strong></div>
          <div>WANTS TO LEARN: <strong>${escapeHTML(person.learn)}</strong></div>
        </div>

        ${
          person.userId === activeUser?.id
          ? '<div class="connect-btn own-listing">Your listing</div>'
          : `<button class="connect-btn request-btn" type="button"
              data-request="${id}" ${requestSent ? "disabled" : ""}>
              ${requestSent ? "Request sent ✓" : "Send exchange request ↗"}
            </button>`
        }
      </article>
    `;
  }).join("");
}

async function loadSharedListings() {
  if (!cards) return;

  cards.innerHTML = '<div class="empty">Loading student listings...</div>';

  if (!window.skillLoopSupabase) {
    cards.innerHTML = '<div class="empty">Could not connect to the marketplace. Refresh and try again.</div>';
    return;
  }

  try {
    const { data, error } = await window.skillLoopSupabase
      .from("skill_listings")
      .select("id, user_id, student_name, college, teach_skill, learn_skill, category, created_at")
      .order("created_at", { ascending: false });

    if (error) throw error;

    skills = (data || []).map(row => ({
      id: String(row.id),
      userId: row.user_id,
      name: row.student_name,
      initials: String(row.student_name || "S")
        .split(/\s+/).map(part => part[0]).join("").slice(0,2).toUpperCase(),
      teach: row.teach_skill,
      learn: row.learn_skill,
      category: row.category,
      college: row.college || ""
    }));

    renderSkills();
  } catch (error) {
    console.error("Marketplace load failed:", error);
    cards.innerHTML = `<div class="empty">Could not load listings: ${escapeHTML(error.message)}. Check that the marketplace SQL setup has been run in Supabase.</div>`;
  }
}

// EXCHANGE REQUESTS

const receivedRequestsEl = $("receivedRequests");
const sentRequestsEl = $("sentRequests");
const requestsMessage = $("requestsMessage");
const receivedRequestCount = $("receivedRequestCount");
const sentRequestCount = $("sentRequestCount");

function requestNotice(message, type = "") {
  if (!requestsMessage) return;
  requestsMessage.textContent = message;
  requestsMessage.className = `profile-message ${type}`;
}

function requestStatusLabel(status) {
  return status === "accepted" ? "Accepted" :
    status === "rejected" ? "Declined" : "Pending";
}

function renderRequestList(container, rows, direction) {
  if (!rows.length) {
    container.innerHTML = '<p class="empty">No requests here yet.</p>';
    return;
  }

  container.innerHTML = rows.map(row => {
    const otherName = direction === "received"
      ? row.sender_name
      : row.receiver_name;

    const actions = direction === "received" && row.status === "pending"
      ? `<div class="request-actions">
          <button class="request-action accept"
            data-request-action="accepted"
            data-request-id="${escapeHTML(row.id)}">Accept</button>
          <button class="request-action reject"
            data-request-action="rejected"
            data-request-id="${escapeHTML(row.id)}">Decline</button>
        </div>`
      : "";

    return `
      <article class="request-card">
        <div class="request-card-top">
          <strong>${escapeHTML(otherName || "SkillLoop student")}</strong>
          <span class="request-status ${escapeHTML(row.status)}">
            ${requestStatusLabel(row.status)}
          </span>
        </div>
        <p><strong>Interested in:</strong> ${escapeHTML(row.listing_skill || "Skill exchange")}</p>
        <p class="request-note">${escapeHTML(row.message || "")}</p>
        <small>${direction === "received" ? "Sent to you" : "Sent by you"}</small>
        ${actions}
      </article>
    `;
  }).join("");
}

async function loadExchangeRequests() {
  if (!activeUser || !authClient ||
      !receivedRequestsEl || !sentRequestsEl) return;

  receivedRequestsEl.innerHTML = '<p class="empty">Loading requests...</p>';
  sentRequestsEl.innerHTML = '<p class="empty">Loading requests...</p>';

  try {
    const { data, error } = await authClient
      .from("skill_exchange_requests")
      .select("id, listing_id, sender_id, receiver_id, sender_name, receiver_name, listing_skill, message, status, created_at")
      .or(`sender_id.eq.${activeUser.id},receiver_id.eq.${activeUser.id}`)
      .order("created_at", { ascending: false });

    if (error) throw error;

    const rows = data || [];
    const received = rows.filter(row => row.receiver_id === activeUser.id);
    const sent = rows.filter(row => row.sender_id === activeUser.id);

    receivedRequestCount.textContent = received.length;
    sentRequestCount.textContent = sent.length;

    renderRequestList(receivedRequestsEl, received, "received");
    renderRequestList(sentRequestsEl, sent, "sent");

    window.skillLoopOutgoingRequests = sent;
    renderSkills();

  } catch (error) {
    console.error("Could not load exchange requests:", error);
    receivedRequestsEl.innerHTML = `<p class="empty">Could not load requests: ${escapeHTML(error.message)}</p>`;
    sentRequestsEl.innerHTML = '<p class="empty">Requests unavailable.</p>';
  }
}

async function sendExchangeRequest(listingId) {
  if (!activeUser) {
    location.hash = "account";
    alert("Please log in before sending an exchange request.");
    return;
  }

  const listing = skills.find(item => String(item.id) === String(listingId));
  if (!listing) return;

  if (listing.userId === activeUser.id) {
    alert("You cannot send a request to your own listing.");
    return;
  }

  const outgoing = window.skillLoopOutgoingRequests || [];
  const existing = outgoing.find(row => row.receiver_id === listing.userId);

  if (existing) {
    alert(`You have already sent a request to ${listing.name}. Status: ${requestStatusLabel(existing.status)}.`);
    return;
  }

  const defaultMessage = `Hi ${listing.name}! I'd like to connect and learn about ${listing.teach}. Would you be interested in an exchange?`;
  const message = window.prompt("Add a short message with your request:", defaultMessage);

  if (message === null) return;

  if (!message.trim()) {
    alert("Please add a short message before sending.");
    return;
  }

  try {
    const { error } = await authClient
      .from("skill_exchange_requests")
      .insert({
        listing_id: listing.id,
        sender_id: activeUser.id,
        receiver_id: listing.userId,
        sender_name: $("profileName").value.trim() ||
          activeUser.user_metadata?.full_name || activeUser.email,
        receiver_name: listing.name,
        listing_skill: listing.teach,
        message: message.trim().slice(0, 500),
        status: "pending"
      });

    if (error) throw error;

    alert("Your exchange request has been sent!");
    await loadExchangeRequests();
    renderSkills();

  } catch (error) {
    console.error("Request send failed:", error);
    alert(`Could not send request: ${error.message}`);
  }
}

async function updateExchangeRequest(requestId, status) {
  if (!["accepted", "rejected"].includes(status) || !activeUser) return;

  try {
    const { error } = await authClient
      .from("skill_exchange_requests")
      .update({
        status,
        updated_at: new Date().toISOString()
      })
      .eq("id", requestId)
      .eq("receiver_id", activeUser.id)
      .eq("status", "pending");

    if (error) throw error;

    requestNotice(
      status === "accepted"
        ? "Request accepted. You can now coordinate your skill exchange!"
        : "Request declined.",
      "success"
    );

    await loadExchangeRequests();

  } catch (error) {
    console.error("Request update failed:", error);
    requestNotice(`Could not update request: ${error.message}`, "error");
  }
}

cards.addEventListener("click", event => {
  const button = event.target.closest("[data-request]");
  if (button) sendExchangeRequest(button.dataset.request);
});

receivedRequestsEl?.addEventListener("click", event => {
  const button = event.target.closest("[data-request-action]");
  if (button) {
    updateExchangeRequest(button.dataset.requestId, button.dataset.requestAction);
  }
});

$("refreshRequestsBtn")?.addEventListener("click", loadExchangeRequests);

// SEARCH, FILTER AND SAVED LISTINGS

search.addEventListener("input", renderSkills);
filter.addEventListener("change", renderSkills);

savedBtn.addEventListener("click", () => {
  savedOnly = !savedOnly;
  savedBtn.classList.toggle("active", savedOnly);
  savedBtn.innerHTML = `${savedOnly ? "♥" : "♡"} Saved <span id="savedCount">${saved.length}</span>`;
  renderSkills();
});

cards.addEventListener("click", event => {
  const button = event.target.closest("[data-save]");
  if (!button) return;

  const id = String(button.dataset.save);
  saved = saved.includes(id)
    ? saved.filter(item => item !== id)
    : [...saved, id];

  localStorage.setItem(savedKey, JSON.stringify(saved));
  renderSkills();
});

// CREATE LISTING

$("skillForm").addEventListener("submit", async event => {
  event.preventDefault();

  const message = $("formMessage");

  if (!activeUser || !window.skillLoopSupabase) {
    message.textContent = "Please log in before publishing a listing.";
    message.className = "form-message error";
    location.hash = "account";
    return;
  }

  const teach = $("skill").value.trim();
  const learn = $("wanted").value.trim();
  const category = $("category").value;

  const name = $("person").value.trim() ||
    $("profileName").value.trim() ||
    activeUser.user_metadata?.full_name ||
    activeUser.email;

  if (!name || !teach || !learn || !category) return;

  const button = event.submitter;
  button.disabled = true;
  button.textContent = "Publishing...";

  message.textContent = "Publishing your listing to the shared marketplace...";
  message.className = "form-message";

  try {
    const { error } = await window.skillLoopSupabase
      .from("skill_listings")
      .insert({
        user_id: activeUser.id,
        student_name: name,
        college: $("profileCollege").value.trim(),
        teach_skill: teach,
        learn_skill: learn,
        category
      });

    if (error) throw error;

    event.target.reset();
    message.textContent = "Your listing is now visible to other SkillLoop students!";
    message.className = "form-message success";

    savedOnly = false;
    savedBtn.classList.remove("active");
    search.value = "";
    filter.value = "All";

    await loadSharedListings();

  } catch (error) {
    console.error("Listing publish failed:", error);
    message.textContent = error.code === "23505"
      ? "You have already published this listing."
      : `Could not publish listing: ${error.message}`;
    message.className = "form-message error";

  } finally {
    button.disabled = false;
    button.innerHTML = 'Publish my listing <span>↗</span>';
  }
});

// THEME AND NAVIGATION

function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  themeToggle.textContent = theme === "light" ? "☾" : "☼";

  themeToggle.setAttribute(
    "aria-label",
    theme === "light" ? "Switch to dark theme" : "Switch to light theme"
  );

  localStorage.setItem(themeKey, theme);
}

themeToggle.addEventListener("click", () => {
  setTheme(
    document.documentElement.dataset.theme === "light" ? "dark" : "light"
  );
});

menuToggle.addEventListener("click", () => {
  const open = navLinks.classList.toggle("open");
  menuToggle.setAttribute("aria-expanded", String(open));
  menuToggle.textContent = open ? "×" : "☰";
});

navLinks.addEventListener("click", event => {
  if (event.target.closest("a")) {
    navLinks.classList.remove("open");
    menuToggle.setAttribute("aria-expanded", "false");
    menuToggle.textContent = "☰";
  }
});

// SUPABASE AUTHENTICATION

const authClient = window.skillLoopSupabase;
const authMessage = $("authMessage");
const accountStatus = $("accountStatus");
const authCard = $("authCard");
const loginForm = $("loginForm");
const registerForm = $("registerForm");
const logoutBtn = $("logoutBtn");
const showLogin = $("showLogin");
const showRegister = $("showRegister");

function showAuthMessage(message, type = "info") {
  authMessage.textContent = message;
  authMessage.className = `auth-message ${type}`;
}

function switchAuthTab(tab) {
  const registering = tab === "register";
  loginForm.hidden = registering;
  registerForm.hidden = !registering;
  showLogin.classList.toggle("active", !registering);
  showRegister.classList.toggle("active", registering);
  showAuthMessage("");
}

// FORGOT PASSWORD

$("forgotBtn").addEventListener("click", async () => {
  const email = $("loginEmail").value.trim();

  if (!authClient || !email || !$("loginEmail").checkValidity()) {
    showAuthMessage("Type your email address above, then click Forgot password.", "error");
    return;
  }

  const button = $("forgotBtn");
  button.disabled = true;
  showAuthMessage("Sending reset link...");

  const { error } = await authClient.auth.resetPasswordForEmail(email, {
    redirectTo: window.location.origin + window.location.pathname
  });

  button.disabled = false;

  if (error) {
    showAuthMessage(error.message, "error");
  } else {
    showAuthMessage("If an account exists for that email, a reset link is on its way.", "success");
  }
});

// Registered immediately so the event from the email link is not missed.
authClient?.auth.onAuthStateChange(event => {
  if (event === "SIGNED_OUT") $("newPasswordForm").hidden = true;
  if (event !== "PASSWORD_RECOVERY") return;
  $("newPasswordForm").hidden = false;
  $("newPasswordForm").scrollIntoView();
});

if (window.location.hash.includes("error_code=otp_expired")) {
  showAuthMessage("That reset or verification link has expired. Please request a new one.", "error");
  $("account").scrollIntoView();
}

$("newPasswordForm").addEventListener("submit", async event => {
  event.preventDefault();

  const button = $("newPasswordBtn");
  const message = $("newPasswordMessage");
  button.disabled = true;
  message.textContent = "Saving...";
  message.className = "auth-message";

  const { error } = await authClient.auth.updateUser({
    password: $("newPassword").value
  });

  button.disabled = false;
  message.textContent = error ? error.message : "Password changed. You are logged in.";
  message.className = `auth-message ${error ? "error" : "success"}`;
  if (!error) event.target.reset();
});

showLogin.addEventListener("click", () => switchAuthTab("login"));
showRegister.addEventListener("click", () => switchAuthTab("register"));

function displayUser(user) {
  activeUser = user || null;

  if (user) {
    const displayName = user.user_metadata?.full_name || user.email || "Student";

    profileSection.hidden = false;
    loadStudentProfile(user);
    loadExchangeRequests();

    accountStatus.textContent = `Welcome, ${displayName}! Your SkillLoop account is active.`;
    accountStatus.classList.add("signed-in");
    authCard.hidden = true;
    logoutBtn.hidden = false;
    $("navAccountBtn").textContent = "My account ✓";

  } else {
    profileSection.hidden = true;
    profileForm.reset();

    if (receivedRequestsEl) {
      receivedRequestsEl.innerHTML = '<p class="empty">Log in to view requests.</p>';
    }

    if (sentRequestsEl) {
      sentRequestsEl.innerHTML = '<p class="empty">Log in to view requests.</p>';
    }

    if (receivedRequestCount) receivedRequestCount.textContent = "0";
    if (sentRequestCount) sentRequestCount.textContent = "0";

    window.skillLoopOutgoingRequests = [];
    updateProfilePreview();

    accountStatus.textContent = "You are not logged in yet.";
    accountStatus.classList.remove("signed-in");
    authCard.hidden = false;
    logoutBtn.hidden = true;
    $("navAccountBtn").innerHTML = 'Join the loop <span>↗</span>';
  }
}

loginForm.addEventListener("submit", async event => {
  event.preventDefault();

  if (!authClient) {
    showAuthMessage("Supabase did not load. Refresh the page and try again.", "error");
    return;
  }

  const button = $("loginBtn");
  button.disabled = true;
  button.textContent = "Logging in...";
  showAuthMessage("Signing you in...");

  try {
    const { data, error } = await authClient.auth.signInWithPassword({
      email: $("loginEmail").value.trim(),
      password: $("loginPassword").value
    });

    if (error) throw error;

    displayUser(data.user);
    showAuthMessage("Login successful. Welcome to SkillLoop!", "success");
    loginForm.reset();

  } catch (error) {
    console.error("Login failed:", error);
    showAuthMessage(error.message || "Login failed. Please check your details.", "error");

  } finally {
    button.disabled = false;
    button.innerHTML = 'Log in <span>↗</span>';
  }
});

registerForm.addEventListener("submit", async event => {
  event.preventDefault();

  if (!authClient) {
    showAuthMessage("Supabase did not load. Refresh the page and try again.", "error");
    return;
  }

  const button = $("registerBtn");
  button.disabled = true;
  button.textContent = "Creating account...";
  showAuthMessage("Creating your account...");

  const fullName = $("registerName").value.trim();
  const email = $("registerEmail").value.trim();
  const password = $("registerPassword").value;

  try {
    const { data, error } = await authClient.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName },
        emailRedirectTo: window.location.origin
      }
    });

    if (error) throw error;
    registerForm.reset();

    if (data.session && data.user) {
      displayUser(data.user);
      showAuthMessage("Your account is ready. Welcome to SkillLoop!", "success");
    } else {
      switchAuthTab("login");
      showAuthMessage(
        "Check your email for the verification link. After verifying, log in here.",
        "success"
      );
    }

  } catch (error) {
    showAuthMessage(error.message || "Registration failed. Please try again.", "error");

  } finally {
    button.disabled = false;
    button.innerHTML = 'Create account <span>↗</span>';
  }
});

logoutBtn.addEventListener("click", async () => {
  if (!authClient) return;

  logoutBtn.disabled = true;

  try {
    const { error } = await authClient.auth.signOut();
    if (error) throw error;

    displayUser(null);
    showAuthMessage("You have logged out.", "success");

  } catch (error) {
    showAuthMessage(error.message || "Could not log out.", "error");

  } finally {
    logoutBtn.disabled = false;
  }
});

async function initializeAuth() {
  if (!authClient) {
    accountStatus.textContent = "Supabase connection unavailable. Check the browser console.";
    showAuthMessage("Supabase did not initialize. Check the script files and internet connection.", "error");
    return;
  }

  try {
    const { data, error } = await authClient.auth.getSession();
    if (error) throw error;

    displayUser(data.session?.user || null);
    await loadSharedListings();

    authClient.auth.onAuthStateChange((_event, session) => {
      displayUser(session?.user || null);
      loadSharedListings();
    });

  } catch (error) {
    accountStatus.textContent = "Could not check account status.";
    showAuthMessage(error.message, "error");
  }
}

// STUDENT PROFILE

const profileForm = $("profileForm");
const profileSection = $("dashboard");
const profileMessage = $("profileMessage");

let activeUser = null;

function splitSkills(value) {
  return value.split(",").map(item => item.trim()).filter(Boolean).slice(0, 20);
}

function renderSkillPills(container, items, emptyText) {
  container.innerHTML = items.length
    ? items.map(item => `<span class="skill-pill">${escapeHTML(item)}</span>`).join("")
    : `<span class="skill-pill muted-pill">${escapeHTML(emptyText)}</span>`;
}

function updateProfilePreview() {
  const name = $("profileName").value.trim() || "Your name";
  const college = $("profileCollege").value.trim() || "Your college";
  const bio = $("profileBio").value.trim() || "Your introduction will appear here.";
  const teach = splitSkills($("profileTeach").value);
  const learn = splitSkills($("profileLearn").value);

  $("previewName").textContent = name;
  $("previewCollege").textContent = college;
  $("previewBio").textContent = bio;

  $("previewAvatar").textContent = name === "Your name"
    ? "SL"
    : name.split(/\s+/).map(part => part[0]).join("").slice(0, 2).toUpperCase();

  renderSkillPills($("previewTeach"), teach, "Add your skills");
  renderSkillPills($("previewLearn"), learn, "Add learning goals");
}

["profileName", "profileCollege", "profileBio", "profileTeach", "profileLearn"].forEach(id => {
  $(id).addEventListener("input", updateProfilePreview);
});

async function loadStudentProfile(user) {
  if (!authClient || !user) return;

  profileSection.hidden = false;
  profileMessage.textContent = "Loading your profile...";

  try {
    const { data, error } = await authClient
      .from("profiles")
      .select("id, full_name, college, bio, teach_skills, learn_skills")
      .eq("id", user.id)
      .maybeSingle();

    if (error) throw error;

    const profile = data || {};
    $("profileName").value = profile.full_name || user.user_metadata?.full_name || "";
    $("profileCollege").value = profile.college || "";
    $("profileBio").value = profile.bio || "";
    $("profileTeach").value = Array.isArray(profile.teach_skills)
      ? profile.teach_skills.join(", ") : "";
    $("profileLearn").value = Array.isArray(profile.learn_skills)
      ? profile.learn_skills.join(", ") : "";

    updateProfilePreview();

    profileMessage.textContent = data
      ? "Your saved profile is ready."
      : "Complete your profile and save it.";

    profileMessage.className = "profile-message";

  } catch (error) {
    profileMessage.textContent = `Could not load profile: ${error.message}`;
    profileMessage.className = "profile-message error";
  }
}

profileForm.addEventListener("submit", async event => {
  event.preventDefault();

  if (!activeUser || !authClient) {
    profileMessage.textContent = "Please log in before saving your profile.";
    profileMessage.className = "profile-message error";
    return;
  }

  const button = $("saveProfileBtn");
  button.disabled = true;
  button.textContent = "Saving profile...";

  profileMessage.textContent = "Saving your details securely...";
  profileMessage.className = "profile-message";

  const profileData = {
    id: activeUser.id,
    full_name: $("profileName").value.trim(),
    college: $("profileCollege").value.trim(),
    bio: $("profileBio").value.trim(),
    teach_skills: splitSkills($("profileTeach").value),
    learn_skills: splitSkills($("profileLearn").value),
    updated_at: new Date().toISOString()
  };

  try {
    const { error } = await authClient
      .from("profiles")
      .upsert(profileData, { onConflict: "id" });

    if (error) throw error;

    profileMessage.textContent = "Profile saved successfully! Your details are stored in Supabase.";
    profileMessage.className = "profile-message success";

    accountStatus.textContent = `Welcome, ${profileData.full_name || activeUser.email}! Your SkillLoop account is active.`;

  } catch (error) {
    profileMessage.textContent = `Could not save profile: ${error.message}`;
    profileMessage.className = "profile-message error";

  } finally {
    button.disabled = false;
    button.innerHTML = 'Save my profile <span>↗</span>';
  }
});

// PHASE 6 — ENHANCED PRIVATE CHAT

const chatContactsEl = $("chatContacts");
const chatMessagesEl = $("chatMessages");
const chatActive = $("chatActive");
const chatEmpty = $("chatEmpty");
const chatForm = $("chatForm");
const chatInput = $("chatInput");
const chatMessageStatus = $("chatMessageStatus");
const chatPartnerNameEl = $("chatPartnerName");

let activeChatRequest = null;
let activeChatPartnerId = null;
let activeChatPartnerName = "Student";
let chatRealtimeChannel = null;
let chatOverviewChannel = null;
let chatContactsCache = [];

function chatNotice(message, type = "") {
  if (!chatMessageStatus) return;
  chatMessageStatus.textContent = message;
  chatMessageStatus.className = `chat-message-status ${type}`;
}

function chatReadKey(requestId) {
  return `skillloop-chat-read-${activeUser?.id}-${requestId}`;
}

function getChatReadTime(requestId) {
  return Number(localStorage.getItem(chatReadKey(requestId)) || 0);
}

function markChatAsRead(requestId) {
  localStorage.setItem(chatReadKey(requestId), String(Date.now()));
}

function formatChatTime(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString([], {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit"
  });
}

function getChatPartner(request) {
  return request.sender_id === activeUser.id
    ? { id: request.receiver_id, name: request.receiver_name || "Student" }
    : { id: request.sender_id, name: request.sender_name || "Student" };
}

async function loadChatContacts() {
  if (!activeUser || !authClient || !chatContactsEl) return;

  chatContactsEl.innerHTML = '<p class="empty">Loading your connections...</p>';

  try {
    const { data, error } = await authClient
      .from("skill_exchange_requests")
      .select("id,sender_id,receiver_id,sender_name,receiver_name,listing_skill,status,created_at")
      .or(`sender_id.eq.${activeUser.id},receiver_id.eq.${activeUser.id}`)
      .eq("status", "accepted")
      .order("created_at", { ascending: false });

    if (error) throw error;

    const unique = new Map();
    (data || []).forEach(request => {
      const partner = getChatPartner(request);
      if (!unique.has(partner.id)) {
        unique.set(partner.id, {
          ...partner,
          requestId: request.id,
          skill: request.listing_skill || "Skill exchange"
        });
      }
    });

    const contacts = [...unique.values()];

    if (!contacts.length) {
      chatContactsCache = [];
      chatContactsEl.innerHTML = '<p class="empty">No accepted connections yet. Accept a request to start chatting.</p>';
      return;
    }

    const requestIds = contacts.map(person => person.requestId);

    const { data: messages, error: messageError } = await authClient
      .from("skill_messages")
      .select("id,request_id,sender_id,recipient_id,body,created_at")
      .in("request_id", requestIds)
      .order("created_at", { ascending: false });

    if (messageError) throw messageError;

    const latestByRequest = new Map();
    const unreadByRequest = new Map();

    (messages || []).forEach(message => {
      if (!latestByRequest.has(message.request_id)) {
        latestByRequest.set(message.request_id, message);
      }

      const isUnread = message.sender_id !== activeUser.id &&
        message.created_at &&
        new Date(message.created_at).getTime() > getChatReadTime(message.request_id);

      if (isUnread) {
        unreadByRequest.set(
          message.request_id,
          (unreadByRequest.get(message.request_id) || 0) + 1
        );
      }
    });

    contacts.forEach(person => {
      person.latestMessage = latestByRequest.get(person.requestId) || null;
      person.unreadCount = activeChatRequest === person.requestId
        ? 0
        : (unreadByRequest.get(person.requestId) || 0);
    });

    contacts.sort((a, b) => {
      const timeA = new Date(a.latestMessage?.created_at || 0).getTime();
      const timeB = new Date(b.latestMessage?.created_at || 0).getTime();
      return timeB - timeA;
    });

    chatContactsCache = contacts;

    chatContactsEl.innerHTML = contacts.map(person => {
      const latest = person.latestMessage;
      const preview = latest
        ? `${latest.sender_id === activeUser.id ? "You: " : ""}${latest.body}`
        : person.skill;

      const unreadBadge = person.unreadCount
        ? `<span class="chat-unread-badge">${person.unreadCount > 99 ? "99+" : person.unreadCount}</span>`
        : "";

      const isActive = activeChatRequest === person.requestId;

      return `
        <button type="button" class="chat-contact ${isActive ? "active" : ""}"
          data-open-chat="${escapeHTML(person.requestId)}">
          <span class="chat-contact-avatar">${escapeHTML(person.name.slice(0, 1).toUpperCase())}</span>
          <span class="chat-contact-details">
            <strong>${escapeHTML(person.name)}</strong>
            <small class="chat-contact-preview">${escapeHTML(preview || "Start a conversation")}</small>
            <small class="chat-contact-time">${latest ? escapeHTML(formatChatTime(latest.created_at)) : "New connection"}</small>
          </span>
          ${unreadBadge}
        </button>
      `;
    }).join("");

  } catch (error) {
    console.error("Chat contacts error:", error);
    chatContactsEl.innerHTML = `<p class="empty">Could not load connections: ${escapeHTML(error.message)}</p>`;
  }
}

async function openSkillChat(requestId) {
  if (!activeUser || !authClient) return;

  try {
    const { data: request, error } = await authClient
      .from("skill_exchange_requests")
      .select("*")
      .eq("id", requestId)
      .maybeSingle();

    if (error) throw error;

    if (!request || request.status !== "accepted" ||
        ![request.sender_id, request.receiver_id].includes(activeUser.id)) {
      throw new Error("Only accepted connections can open this chat.");
    }

    const partner = getChatPartner(request);

    activeChatRequest = request.id;
    activeChatPartnerId = partner.id;
    activeChatPartnerName = partner.name;

    if (chatPartnerNameEl) chatPartnerNameEl.textContent = partner.name;
    if (chatEmpty) chatEmpty.hidden = true;
    if (chatActive) chatActive.hidden = false;

    chatNotice("");
    await loadChatMessages();
    markChatAsRead(request.id);
    await loadChatContacts();

    if (chatRealtimeChannel) {
      await authClient.removeChannel(chatRealtimeChannel);
    }

    chatRealtimeChannel = authClient
      .channel(`skillloop-chat-${request.id}`)
      .on("postgres_changes", {
        event: "INSERT",
        schema: "public",
        table: "skill_messages",
        filter: `request_id=eq.${request.id}`
      }, async payload => {
        await loadChatMessages();

        if (payload.new?.sender_id !== activeUser?.id &&
            activeChatRequest === request.id) {
          markChatAsRead(request.id);
        }

        await loadChatContacts();
      })
      .subscribe();

  } catch (error) {
    console.error("Open chat error:", error);
    chatNotice(error.message, "error");
  }
}

async function loadChatMessages() {
  if (!activeChatRequest || !activeUser || !chatMessagesEl) return;

  try {
    const { data, error } = await authClient
      .from("skill_messages")
      .select("id,sender_id,body,created_at")
      .eq("request_id", activeChatRequest)
      .order("created_at", { ascending: true });

    if (error) throw error;

    if (!data || !data.length) {
      chatMessagesEl.innerHTML = '<p class="empty">No messages yet. Say hello!</p>';
      return;
    }

    chatMessagesEl.innerHTML = data.map(message => {
      const mine = message.sender_id === activeUser.id;
      const senderName = mine ? "You" : activeChatPartnerName;

      return `
        <article class="chat-bubble ${mine ? "mine" : "theirs"}">
          <p>${escapeHTML(message.body)}</p>
          <small>${escapeHTML(senderName)} · ${escapeHTML(formatChatTime(message.created_at))}</small>
        </article>
      `;
    }).join("");

    chatMessagesEl.scrollTop = chatMessagesEl.scrollHeight;

  } catch (error) {
    console.error("Load messages error:", error);
    chatMessagesEl.innerHTML = `<p class="empty">Could not load messages: ${escapeHTML(error.message)}</p>`;
  }
}

chatForm?.addEventListener("submit", async event => {
  event.preventDefault();

  const body = chatInput.value.trim();

  if (!body || !activeChatRequest ||
      !activeChatPartnerId || !activeUser) return;

  const button = $("sendChatBtn");
  button.disabled = true;
  chatNotice("Sending message...");

  try {
    const { error } = await authClient
      .from("skill_messages")
      .insert({
        request_id: activeChatRequest,
        sender_id: activeUser.id,
        recipient_id: activeChatPartnerId,
        body: body.slice(0, 2000)
      });

    if (error) throw error;

    chatInput.value = "";
    chatNotice("Message sent!", "success");

    await loadChatMessages();
    await loadChatContacts();

  } catch (error) {
    console.error("Send message error:", error);
    chatNotice(error.message, "error");

  } finally {
    button.disabled = false;
    chatInput.focus();
  }
});

chatContactsEl?.addEventListener("click", event => {
  const button = event.target.closest("[data-open-chat]");
  if (button) openSkillChat(button.dataset.openChat);
});

$("refreshChatBtn")?.addEventListener("click", async () => {
  await loadChatMessages();

  if (activeChatRequest) markChatAsRead(activeChatRequest);

  await loadChatContacts();
});

function startChatOverviewRealtime() {
  if (!authClient || !activeUser) return;

  if (chatOverviewChannel) {
    authClient.removeChannel(chatOverviewChannel);
  }

  chatOverviewChannel = authClient
    .channel(`skillloop-chat-overview-${activeUser.id}`)
    .on("postgres_changes", {
      event: "INSERT",
      schema: "public",
      table: "skill_messages"
    }, async payload => {
      const message = payload.new;

      if (message?.sender_id === activeUser?.id ||
          message?.recipient_id === activeUser?.id) {

        if (activeChatRequest === message.request_id &&
            message.sender_id !== activeUser.id) {
          markChatAsRead(message.request_id);
          await loadChatMessages();
        }

        await loadChatContacts();
      }
    })
    .subscribe();
}

const previousLoadExchangeRequests = loadExchangeRequests;

loadExchangeRequests = async function () {
  await previousLoadExchangeRequests();
  if (activeUser) await loadChatContacts();
};

const previousDisplayUser = displayUser;

displayUser = function (user) {
  previousDisplayUser(user);

  if (user) {
    loadChatContacts();
    startChatOverviewRealtime();

  } else {
    activeChatRequest = null;
    activeChatPartnerId = null;
    activeChatPartnerName = "Student";

    if (chatActive) chatActive.hidden = true;
    if (chatEmpty) chatEmpty.hidden = false;

    if (chatContactsEl) {
      chatContactsEl.innerHTML = '<p class="empty">Log in to see your connections.</p>';
    }

    if (chatRealtimeChannel && authClient) {
      authClient.removeChannel(chatRealtimeChannel);
    }

    if (chatOverviewChannel && authClient) {
      authClient.removeChannel(chatOverviewChannel);
    }

    chatRealtimeChannel = null;
    chatOverviewChannel = null;
    chatContactsCache = [];
  }
};

// START APPLICATION

const storedTheme = localStorage.getItem(themeKey);
setTheme(storedTheme === "light" ? "light" : "dark");
loadSharedListings();
initializeAuth();
 authClient) {
      authClient.removeChannel(chatOverviewChannel);
    }

    chatRealtimeChannel = null;
    chatOverviewChannel = null;
    chatContactsCache = [];
  }
};

// START APPLICATION

const storedTheme = localStorage.getItem(themeKey);
setTheme(storedTheme === "light" ? "light" : "dark");
loadSharedListings();
initializeAuth();
