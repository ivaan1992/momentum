export type Task = {
  id: number;
  title: string;
  category: "work" | "learning" | "health" | "home";
  date: string;
  done: boolean;
};

export const categoryNames = {
  work: "Trabajo",
  learning: "Aprendizaje",
  health: "Salud",
  home: "Hogar",
};

export const categoryColors = {
  work: "bg-trabajo",
  learning: "bg-aprendizaje",
  health: "bg-salud",
  home: "bg-hogar",
};
