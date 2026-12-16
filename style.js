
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

let skills = JSON.parse(localStorage.getItem(storageKey)) || defaultSkills;
let saved = JSON.parse(localStorage.getItem(savedKey)) || [];
let savedOnly = false;

const cards = document.getElementById("cards");
const search = document.getElementById("search");
const filter = document.getElementById("filter");
const savedBtn = document.getElementById("savedBtn");
const count = document.getElementById("count");

function renderSkills() {
  const query = search.value.toLowerCase().trim();
  const category = filter.value;

  const results = skills.filter(person => {
    const matchesSearch =
      [person.name, person.teach, person.learn, person.category]
        .some(value => value.toLowerCase().includes(query));

    const matchesCategory =
      category === "All" || person.category === category;

    const matchesSaved = !savedOnly || saved.includes(person.id);

    return matchesSearch && matchesCategory && matchesSaved;
  });

  count.textContent = `${results.length} opportunities`;

  if (!results.length) {
    cards.innerHTML = '<div class="empty">No skills found. Try another search!</div>';
    return;
  }

  cards.innerHTML = results.map(person => `
    <article class="skill-card">
      <div class="card-top">
        <div class="avatar">${escapeHTML(person.initials)}</div>
        <span class="category">${escapeHTML(person.category)}</span>
        <button class="save-btn ${saved.includes(person.id) ? "saved" : ""}"
          data-save="${person.id}" aria-label="Save ${escapeHTML(person.name)}">
          ${saved.includes(person.id) ? "♥" : "♡"}
        </button>
      </div>
      <h3>${escapeHTML(person.teach)}</h3>
      <p class="card-name">Shared by ${escapeHTML(person.name)}</p>
      <div class="exchange">
        <div>TEACHING: <strong>${escapeHTML(person.teach)}</strong></div>
        <div>WANTS TO LEARN: <strong>${escapeHTML(person.learn)}</strong></div>
      </div>
      <a class="connect-btn"
        href="mailto:?subject=${encodeURIComponent("SkillLoop connection")}&body=${encodeURIComponent("Hi, I found your SkillLoop listing and would love to connect!")}">
        Connect ↗
      </a>
    </article>
  `).join("");
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&":"&amp;", "<":"&lt;", ">":"&gt;",
    '"':"&quot;", "'":"&#39;"
  })[char]);
}

search.addEventListener("input", renderSkills);
filter.addEventListener("change", renderSkills);

savedBtn.addEventListener("click", () => {
  savedOnly = !savedOnly;
  savedBtn.classList.toggle("active", savedOnly);
  savedBtn.textContent = savedOnly ? "♥ Saved only" : "♡ Saved";
  renderSkills();
});

cards.addEventListener("click", event => {
  const button = event.target.closest("[data-save]");
  if (!button) return;

  const id = Number(button.dataset.save);

  saved = saved.includes(id)
    ? saved.filter(item => item !== id)
    : [...saved, id];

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
    initials: name.split(/\s+/).map(word => word[0]).join("").slice(0,2).toUpperCase(),
    teach,
    learn,
    category
  };

  skills.unshift(newPerson);
  localStorage.setItem(storageKey, JSON.stringify(skills));

  event.target.reset();
  document.getElementById("formMessage").textContent =
    "Your skill listing has been published successfully!";

  savedOnly = false;
  savedBtn.classList.remove("active");
  savedBtn.textContent = "♡ Saved";
  search.value = "";
  filter.value = "All";

  renderSkills();
});

renderSkills();
