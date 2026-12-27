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

// "Hoy, 17:30"
export function formatWhen(task: Task) {
  const day =
    task.date === toKey(new Date())
      ? "Hoy"
      : new Date(`${task.date}T00:00`).toLocaleDateString("es-MX", {
          weekday: "short",
          day: "numeric",
          month: "short",
        });
  return task.time ? `${day}, ${task.time}` : day;
}
