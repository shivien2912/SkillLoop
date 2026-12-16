const defaultSkills = [
  {id:1,name:"Aarav Sharma",initials:"AS",teach:"Python Programming",learn:"UI/UX Design",category:"Technology"},
  {id:2,name:"Meera Singh",initials:"MS",teach:"UI/UX Design",learn:"Python Programming",category:"Design"},
  {id:3,name:"Rahul Verma",initials:"RV",teach:"Video Editing",learn:"Digital Marketing",category:"Creative"},
  {id:4,name:"Ananya Gupta",initials:"AG",teach:"Digital Marketing",learn:"Graphic Design",category:"Business"},
  {id:5,name:"Kabir Mehta",initials:"KM",teach:"Graphic Design",learn:"Video Editing",category:"Design"},
  {id:6,name:"Ishita Jain",initials:"IJ",teach:"Web Development",learn:"Public Speaking",category:"Technology"}
];

const storageKey = "skillloop-listings";
const savedKey = "skillloop-saved";
const themeKey = "skillloop-theme";
const $ = (id) => document.getElementById(id);

function readStorage(key, fallback) {
  try { const value = localStorage.getItem(key); return value ? JSON.parse(value) : fallback; }
  catch { return fallback; }
}
let skills = readStorage(storageKey, defaultSkills);
let saved = readStorage(savedKey, []);
let savedOnly = false;

const cards = $("cards"), search = $("search"), filter = $("filter"), savedBtn = $("savedBtn");
const count = $("count"), savedCount = $("savedCount"), themeToggle = $("themeToggle");
const menuToggle = $("menuToggle"), navLinks = $("navLinks");

function normalize(value) { return String(value || "").trim().toLowerCase().replace(/\s+/g, " "); }
function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[char]);
}
function isPotentialMatch(person) {
  return skills.some(other => other.id !== person.id && normalize(other.teach) === normalize(person.learn) && normalize(other.learn) === normalize(person.teach));
}
function renderSkills() {
  const query = search.value.toLowerCase().trim(), category = filter.value;
  const results = skills.filter(person => {
    const values = [person.name, person.teach, person.learn, person.category];
    return values.some(value => String(value).toLowerCase().includes(query)) &&
      (category === "All" || person.category === category) && (!savedOnly || saved.includes(person.id));
  });
  count.textContent = results.length; savedCount.textContent = saved.length;
  if (!results.length) { cards.innerHTML = '<div class="empty">No listings found. Try another search or add your own skill.</div>'; return; }
  cards.innerHTML = results.map(person => {
    const isSaved = saved.includes(person.id);
    const subject = encodeURIComponent("Let's connect on SkillLoop");
    const body = encodeURIComponent(`Hi ${person.name}, I found your SkillLoop listing. I'd love to connect and discuss a skill exchange.`);
    return `<article class="skill-card"><div class="card-top"><div class="avatar">${escapeHTML(person.initials)}</div><span class="category">${escapeHTML(person.category)}</span><button class="save-btn ${isSaved ? "saved" : ""}" data-save="${Number(person.id)}" aria-label="${isSaved ? "Unsave" : "Save"} ${escapeHTML(person.name)}">${isSaved ? "♥" : "♡"}</button></div>${isPotentialMatch(person) ? '<span class="match-badge">✦ TWO-WAY SKILL FIT</span>' : ""}<h3>${escapeHTML(person.teach)}</h3><p class="card-name">Shared by ${escapeHTML(person.name)}</p><div class="exchange"><div>CAN TEACH: <strong>${escapeHTML(person.teach)}</strong></div><div>WANTS TO LEARN: <strong>${escapeHTML(person.learn)}</strong></div></div><a class="connect-btn" href="mailto:?subject=${subject}&body=${body}">Start a conversation ↗</a></article>`;
  }).join("");
}

search.addEventListener("input", renderSkills);
filter.addEventListener("change", renderSkills);
savedBtn.addEventListener("click", () => {
  savedOnly = !savedOnly; savedBtn.classList.toggle("active", savedOnly);
  savedBtn.innerHTML = `${savedOnly ? "♥" : "♡"} Saved <span id="savedCount">${saved.length}</span>`;
  renderSkills();
});
cards.addEventListener("click", event => {
  const button = event.target.closest("[data-save]"); if (!button) return;
  const id = Number(button.dataset.save);
  saved = saved.includes(id) ? saved.filter(item => item !== id) : [...saved, id];
  localStorage.setItem(savedKey, JSON.stringify(saved)); renderSkills();
});
$("skillForm").addEventListener("submit", event => {
  event.preventDefault();
  const name = $("person").value.trim(), teach = $("skill").value.trim(), learn = $("wanted").value.trim(), category = $("category").value;
  if (!name || !teach || !learn || !category) return;
  skills.unshift({id:Date.now(),name,initials:name.split(/\s+/).map(word => word[0]).join("").slice(0,2).toUpperCase(),teach,learn,category});
  localStorage.setItem(storageKey, JSON.stringify(skills)); event.target.reset();
  $("formMessage").textContent = "Your listing has been added on this browser.";
  savedOnly = false; savedBtn.classList.remove("active"); search.value = ""; filter.value = "All"; renderSkills();
});

function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  themeToggle.textContent = theme === "light" ? "☾" : "☼";
  themeToggle.setAttribute("aria-label", theme === "light" ? "Switch to dark theme" : "Switch to light theme");
  localStorage.setItem(themeKey, theme);
}
themeToggle.addEventListener("click", () => setTheme(document.documentElement.dataset.theme === "light" ? "dark" : "light"));
menuToggle.addEventListener("click", () => {
  const open = navLinks.classList.toggle("open"); menuToggle.setAttribute("aria-expanded", String(open)); menuToggle.textContent = open ? "×" : "☰";
});
navLinks.addEventListener("click", event => {
  if (event.target.closest("a")) { navLinks.classList.remove("open"); menuToggle.setAttribute("aria-expanded", "false"); menuToggle.textContent = "☰"; }
});

// Supabase authentication
const authClient = window.skillLoopSupabase;
const authMessage = $("authMessage"), accountStatus = $("accountStatus"), authCard = $("authCard");
const loginForm = $("loginForm"), registerForm = $("registerForm"), logoutBtn = $("logoutBtn");
const showLogin = $("showLogin"), showRegister = $("showRegister");
function showAuthMessage(message, type = "info") {
  authMessage.textContent = message; authMessage.className = `auth-message ${type}`;
}
function switchAuthTab(tab) {
  const registering = tab === "register";
  loginForm.hidden = registering; registerForm.hidden = !registering;
  showLogin.classList.toggle("active", !registering); showRegister.classList.toggle("active", registering);
  showAuthMessage("");
}
showLogin.addEventListener("click", () => switchAuthTab("login"));
showRegister.addEventListener("click", () => switchAuthTab("register"));

function displayUser(user) {
  if (user) {
    const displayName = user.user_metadata?.full_name || user.email || "Student";
    accountStatus.textContent = `Welcome, ${displayName}! Your SkillLoop account is active.`;
    accountStatus.classList.add("signed-in"); authCard.hidden = true; logoutBtn.hidden = false;
    $("navAccountBtn").textContent = "My account ✓";
  } else {
    accountStatus.textContent = "You are not logged in yet.";
    accountStatus.classList.remove("signed-in"); authCard.hidden = false; logoutBtn.hidden = true;
    $("navAccountBtn").innerHTML = 'Join the loop <span>↗</span>';
  }
}

loginForm.addEventListener("submit", async event => {
  event.preventDefault();
  if (!authClient) { showAuthMessage("Supabase did not load. Refresh the page and try again.", "error"); return; }
  const button = $("loginBtn"); button.disabled = true; button.textContent = "Logging in..."; showAuthMessage("Signing you in...");
  try {
    const {data, error} = await authClient.auth.signInWithPassword({email:$ ("loginEmail").value.trim(), password:$("loginPassword").value});
    if (error) throw error;
    displayUser(data.user); showAuthMessage("Login successful. Welcome to SkillLoop!", "success"); loginForm.reset();
  } catch (error) { showAuthMessage(error.message || "Login failed. Please check your details.", "error"); }
  finally { button.disabled = false; button.innerHTML = 'Log in <span>↗</span>'; }
});

registerForm.addEventListener("submit", async event => {
  event.preventDefault();
  if (!authClient) { showAuthMessage("Supabase did not load. Refresh the page and try again.", "error"); return; }
  const button = $("registerBtn"); button.disabled = true; button.textContent = "Creating account..."; showAuthMessage("Creating your account...");
  const fullName = $("registerName").value.trim(), email = $("registerEmail").value.trim(), password = $("registerPassword").value;
  try {
    const {data, error} = await authClient.auth.signUp({
      email, password,
      options: {data:{full_name:fullName}, emailRedirectTo:window.location.origin}
    });
    if (error) throw error;
    registerForm.reset();
    if (data.session && data.user) {
      displayUser(data.user); showAuthMessage("Your account is ready. Welcome to SkillLoop!", "success");
    } else {
      showAuthMessage("Registration received! Check your email and click the verification link. Then return here and log in.", "success");
      switchAuthTab("login");
      showAuthMessage("Check your email for the verification link. After verifying, log in here.", "success");
    }
  } catch (error) { showAuthMessage(error.message || "Registration failed. Please try again.", "error"); }
  finally { button.disabled = false; button.innerHTML = 'Create account <span>↗</span>'; }
});

logoutBtn.addEventListener("click", async () => {
  if (!authClient) return;
  logoutBtn.disabled = true;
  try { const {error} = await authClient.auth.signOut(); if (error) throw error; displayUser(null); showAuthMessage("You have logged out.", "success"); }
  catch (error) { showAuthMessage(error.message || "Could not log out.", "error"); }
  finally { logoutBtn.disabled = false; }
});

async function initializeAuth() {
  if (!authClient) { accountStatus.textContent = "Supabase connection unavailable. Check the browser console."; showAuthMessage("Supabase did not initialize. Check the script files and internet connection.", "error"); return; }
  try {
    const {data, error} = await authClient.auth.getSession(); if (error) throw error;
    displayUser(data.session?.user || null);
    authClient.auth.onAuthStateChange((_event, session) => displayUser(session?.user || null));
  } catch (error) { accountStatus.textContent = "Could not check account status."; showAuthMessage(error.message, "error"); }
}

const storedTheme = localStorage.getItem(themeKey);
setTheme(storedTheme === "light" ? "light" : "dark");
renderSkills();
initializeAuth();
