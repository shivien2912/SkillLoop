(function () {
  var theme = "dark";

  try {
    theme = localStorage.getItem("skillloop-theme") === "light" ? "light" : "dark";
  } catch (error) {
    console.warn("Could not read the saved SkillLoop theme.", error);
  }

  document.documentElement.setAttribute("data-theme", theme);

  var themeColor = document.querySelector('meta[name="theme-color"]');
  if (themeColor) {
    themeColor.setAttribute(
      "content",
      theme === "light" ? "#f3efe4" : "#171715"
    );
  }
})();