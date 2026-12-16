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

function readStorage(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

let skills = readStorage(storageKey, defaultSkills);
let saved = readStorage(savedKey, []);
let savedOnly = false;

const cards = document.getElementById("cards");
const search = document.getElementById("search");
const filter = document.getElementById("filter");
const savedBtn = document.getElementById("savedBtn");
const count = document.getElementById("count");
const savedCount = document.getElementById("savedCount");
const themeToggle = document.getElementById("themeToggle");
const menuToggle = document.getElementById("menuToggle");
const navLinks = document.getElementById("navLinks");

function normalize(value) {
  return String(value || "").trim().toLowerCase().replace(/\s+/g, " ");
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
  })[char]);
}

function isPotentialMatch(person) {
  const theirTeach = normalize(person.teach);
  const theirLearn = normalize(person.learn);
  return skills.some(other =>
    other.id !== person.id &&
    normalize(other.teach) === theirLearn &&
    normalize(other.learn) === theirTeach
  );
}

function renderSkills() {
  const query = search.value.toLowerCase().trim();
  const category = filter.value;

  const results = skills.filter(person => {
    const values = [person.name, person.teach, person.learn, person.category];
    const matchesSearch = values.some(value => String(value).toLowerCase().includes(query));
    const matchesCategory = category === "All" || person.category === category;
    const matchesSaved = !savedOnly || saved.includes(person.id);
    return matchesSearch && matchesCategory && matchesSaved;
  });

  count.textContent = results.length;
  savedCount.textContent = saved.length;

  if (!results.length) {
    cards.innerHTML = '<div class="empty">No listings found. Try another search or add your own skill.</div>';
    return;
  }

  cards.innerHTML = results.map(person => {
    const match = isPotentialMatch(person);
    const safeName = escapeHTML(person.name);
    const subject = encodeURIComponent("Let's connect on SkillLoop");
    const body = encodeURIComponent(`Hi ${person.name}, I found your SkillLoop listing. I'd love to connect and discuss a skill exchange.`);
    return `
      <article class="skill-card">
        <div class="card-top">
          <div class="avatar">${escapeHTML(person.initials)}</div>
          <span class="category">${escapeHTML(person.category)}</span>
          <button class="save-btn ${saved.includes(person.id) ? "saved" : ""}"
            data-save="${Number(person.id)}" aria-label="${saved.includes(person.id) ? "Unsave" : "Save"} ${safeName}">
            ${saved.includes(person.id) ? "♥" : "♡"}
          </button>
        </div>
        ${match ? '<span class="match-badge">✦ TWO-WAY SKILL FIT</span>' : ""}
        <h3>${escapeHTML(person.teach)}</h3>
        <p class="card-name">Shared by ${safeName}</p>
        <div class="exchange">
          <div>CAN TEACH: <strong>${escapeHTML(person.teach)}</strong></div>
          <div>WANTS TO LEARN: <strong>${escapeHTML(person.learn)}</strong></div>
        </div>
        <a class="connect-btn" href="mailto:?subject=${subject}&body=${body}">Start a conversation ↗</a>
      </article>`;
  }).join("");
}

search.addEventListener("input", renderSkills);
filter.addEventListener("change", renderSkills);

savedBtn.addEventListener("click", () => {
  savedOnly = !savedOnly;
  savedBtn.classList.toggle("active", savedOnly);
  savedBtn.firstChild.textContent = savedOnly ? "♥ Saved " : "♡ Saved ";
  renderSkills();
});

cards.addEventListener("click", event => {
  const button = event.target.closest("[data-save]");
  if (!button) return;
  const id = Number(button.dataset.save);
  saved = saved.includes(id) ? saved.filter(item => item !== id) : [...saved, id];
  localStorage.setItem(savedKey, JSON.stringify(saved));
  renderSkills();
});

document.getElementById("skillForm").addEventListener("submit", event => {
  event.preventDefault();
  const name = document.getElementById("person").value.trim();
  const teach = document.getElementById("skill").value.trim();
  const learn = document.getElementById("wanted").value.trim();
  const category = document.getElementById("category").value;
  if (!name || !teach || !learn || !category) return;

  const newPerson = {
    id: Date.now(),
    name,
    initials: name.split(/\s+/).map(word => word[0]).join("").slice(0, 2).toUpperCase(),
    teach, learn, category
  };

  skills.unshift(newPerson);
  localStorage.setItem(storageKey, JSON.stringify(skills));
  event.target.reset();
  document.getElementById("formMessage").textContent = "Your listing has been added on this browser.";
  savedOnly = false;
  savedBtn.classList.remove("active");
  search.value = "";
  filter.value = "All";
  renderSkills();
});

function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  themeToggle.textContent = theme === "light" ? "☾" : "☼";
  themeToggle.setAttribute("aria-label", theme === "light" ? "Switch to dark theme" : "Switch to light theme");
  localStorage.setItem(themeKey, theme);
}

themeToggle.addEventListener("click", () => {
  const next = document.documentElement.dataset.theme === "light" ? "dark" : "light";
  setTheme(next);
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

const storedTheme = localStorage.getItem(themeKey);
setTheme(storedTheme === "light" ? "light" : "dark");
renderSkills();
