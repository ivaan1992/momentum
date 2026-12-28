export type Task = {
  id: number;
  title: string;
  category: "work" | "learning" | "health" | "home" | "personal";
  date: string;
  time: string;
  timeZone: string;
  done: boolean;
  doneOn: string;
};

// Lo que se llena en el formulario
export type TaskData = Pick<
  Task,
  "title" | "category" | "date" | "time" | "timeZone"
>;

export const categoryNames = {
  work: "Trabajo",
  learning: "Aprendizaje",
  health: "Salud",
  home: "Hogar",
  personal: "Personal",
};

export const categoryColors = {
  work: "bg-trabajo",
  learning: "bg-aprendizaje",
  health: "bg-salud",
  home: "bg-hogar",
  personal: "bg-personal",
};

export const categoryText = {
  work: "text-trabajo",
  learning: "text-aprendizaje",
  health: "text-salud",
  home: "text-hogar",
  personal: "text-personal",
};

// 2026-12-26
export function toKey(date: Date) {
  return date.toLocaleDateString("en-CA");
}

export function addDays(date: Date, days: number) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

// Por día y luego por hora. Las que no tienen hora van primero.
export function sortTasks(tasks: Task[]) {
  return [...tasks].sort((a, b) =>
    `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`),
  );
}

// "Hoy" o "lun 28 de dic"
export function formatDay(day: string) {
  if (day === toKey(new Date())) return "Hoy";
  return new Date(`${day}T00:00`).toLocaleDateString("es-MX", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}
