export type Theme = "auto" | "claro" | "oscuro";

const systemDark = window.matchMedia("(prefers-color-scheme: dark)");

export function getTheme(): Theme {
  const saved = localStorage.getItem("tema");
  return saved === "claro" || saved === "oscuro" ? saved : "auto";
}

// Pone data-tema en <html>, y con eso index.css cambia todos los colores
function applyTheme() {
  const theme = getTheme();
  const dark = theme === "oscuro" || (theme === "auto" && systemDark.matches);
  document.documentElement.dataset.tema = dark ? "oscuro" : "claro";
}

export function saveTheme(theme: Theme) {
  localStorage.setItem("tema", theme);
  applyTheme();
}

// Se aplica al abrir la app, y otra vez si cambias el tema de tu sistema
applyTheme();
systemDark.addEventListener("change", applyTheme);
