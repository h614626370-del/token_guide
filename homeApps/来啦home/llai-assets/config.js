window.LLAI_HOME_CONFIG = Object.freeze({
  // Themes: original, coral-teal, apricot-blue, yellow-forest, glacier-blue, mist-indigo.
  theme: "mist-indigo",
  siteUrl: "https://llai.pro",
  apiBaseUrl: "https://llai.pro/v1",
  guideUrl: "https://guide.llai.pro",
  routes: {
    login: "/login",
    register: "/register",
    dashboard: "/dashboard",
    keys: "/keys",
    pricing: "/model-pricing",
  },
});

// Apply before styles load so navigation never flashes a different theme.
(() => {
  const themes = ["original", "coral-teal", "apricot-blue", "yellow-forest", "glacier-blue", "mist-indigo"];
  let theme = window.LLAI_HOME_CONFIG.theme;
  try {
    const saved = localStorage.getItem("llai-home-theme");
    if (themes.includes(saved)) theme = saved;
  } catch {
    // Private browsing or embedded pages may not allow storage.
  }
  document.documentElement.dataset.theme = themes.includes(theme) ? theme : "mist-indigo";
})();
