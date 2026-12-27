// 0 es domingo y 1 es lunes, igual que getDay() de JavaScript
export type WeekStart = 0 | 1;

export function getWeekStart(): WeekStart {
  return localStorage.getItem("semana") === "1" ? 1 : 0;
}

export function saveWeekStart(day: WeekStart) {
  localStorage.setItem("semana", String(day));
}
