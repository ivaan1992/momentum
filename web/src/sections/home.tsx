import { useState, useEffect } from "react";
import { send } from "../api";

type Task = {
  id: number;
  title: string;
  category: "work" | "learning" | "health" | "home";
  date: string;
  done: boolean;
};

const categoryNames = {
  work: "Trabajo",
  learning: "Aprendizaje",
  health: "Salud",
  home: "Hogar",
};

function Home() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [error, setError] = useState("");

  // Tarea nueva
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<Task["category"]>("work");

  // Tarea que se está editando
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editCategory, setEditCategory] = useState<Task["category"]>("work");

  useEffect(() => {
    async function loadTasks() {
      try {
        const response = await fetch("/api/tasks");
        if (!response.ok) throw new Error();
        setTasks(await response.json());
      } catch {
        setError("No se pudieron cargar las tareas.");
      }
    }

    loadTasks();
  }, []);

  async function addTask() {
    if (title.trim() === "") return;

    try {
      const response = await send("/tasks", "POST", {
        title: title.trim(),
        category,
        date: new Date().toLocaleDateString("en-CA"),
      });
      const newTask: Task = await response.json();
      setTasks((current) => [...current, newTask]);
      setTitle("");
      setError("");
    } catch {
      setError("No se pudo agregar la tarea.");
    }
  }

  // La usan marcar y editar
  async function saveChanges(id: number, changes: Partial<Task>) {
    try {
      const response = await send(`/tasks/${id}`, "PATCH", changes);
      const updated: Task = await response.json();
      setTasks((current) =>
        current.map((task) => (task.id === id ? updated : task)),
      );
      setError("");
      return true;
    } catch {
      setError("No se pudo guardar el cambio.");
      return false;
    }
  }

  function toggleTask(task: Task) {
    saveChanges(task.id, { done: !task.done });
  }

  function startEdit(task: Task) {
    setEditingId(task.id);
    setEditTitle(task.title);
    setEditCategory(task.category);
  }

  async function updateTask(id: number) {
    if (editTitle.trim() === "") return;

    const saved = await saveChanges(id, {
      title: editTitle.trim(),
      category: editCategory,
    });
    if (saved) setEditingId(null);
  }

  async function deleteTask(id: number) {
    try {
      await send(`/tasks/${id}`, "DELETE");
      setTasks((current) => current.filter((task) => task.id !== id));
      setError("");
    } catch {
      setError("No se pudo borrar la tarea.");
    }
  }

  return (
    <div className="p-6">
      <form
        className="flex items-center gap-3 border-b border-linea focus-within:border-acento"
        onSubmit={(e) => {
          e.preventDefault();
          addTask();
        }}
      >
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Agregar tarea"
          aria-label="Agregar tarea"
          className="min-w-0 flex-1 py-4 text-lg outline-none"
        />
        <CategorySelect value={category} onChange={setCategory} />
        <button
          type="submit"
          className="cursor-pointer px-3 py-2 font-bold text-acento"
        >
          Agregar
        </button>
      </form>

      {error && <p className="py-4">{error}</p>}

      <ul>
        {tasks.map((task) => (
          <li
            key={task.id}
            className="flex items-center border-b border-linea py-4"
          >
            {editingId === task.id ? (
              <form
                className="flex flex-1 items-center gap-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  updateTask(task.id);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Escape") setEditingId(null);
                }}
              >
                <input
                  autoFocus
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  aria-label="Editar tarea"
                  className="min-w-0 flex-1 border-b border-acento text-lg outline-none"
                />
                <CategorySelect
                  value={editCategory}
                  onChange={setEditCategory}
                />
                <button
                  type="submit"
                  className="cursor-pointer px-3 py-2 font-bold text-acento"
                >
                  Guardar
                </button>
                <button
                  type="button"
                  onClick={() => setEditingId(null)}
                  className="cursor-pointer px-3 py-2 text-suave"
                >
                  Cancelar
                </button>
              </form>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => toggleTask(task)}
                  className="min-w-0 flex-1 cursor-pointer text-left"
                >
                  <span
                    className={`block text-lg font-medium ${
                      task.done ? "text-suave line-through" : ""
                    }`}
                  >
                    {task.title}
                  </span>
                  <span className="block text-sm text-suave">
                    {categoryNames[task.category]}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => startEdit(task)}
                  aria-label={`Editar ${task.title}`}
                  className="cursor-pointer px-3 py-2 text-suave"
                >
                  Editar
                </button>
                <button
                  type="button"
                  onClick={() => deleteTask(task.id)}
                  aria-label={`Borrar ${task.title}`}
                  className="cursor-pointer px-3 py-2 text-suave"
                >
                  Borrar
                </button>
              </>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

type CategorySelectProps = {
  value: Task["category"];
  onChange: (category: Task["category"]) => void;
};

function CategorySelect({ value, onChange }: CategorySelectProps) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value as Task["category"])}
      aria-label="Categoría"
      className="py-2 text-suave"
    >
      {Object.entries(categoryNames).map(([key, name]) => (
        <option key={key} value={key}>
          {name}
        </option>
      ))}
    </select>
  );
}

export default Home;
