import { useEffect, useState } from "react";
import { getMessage, send } from "../api";
import TaskForm from "../components/task_form";
import {
  categoryNames,
  formatWhen,
  sortTasks,
  toKey,
  type Task,
  type TaskData,
} from "../tasks";

function Home() {
  const [today] = useState(() => toKey(new Date()));
  const [tasks, setTasks] = useState<Task[]>([]);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadTasks() {
      try {
        const response = await send("/tasks");
        setTasks(await response.json());
      } catch (error) {
        setError(getMessage(error));
      }
    }

    loadTasks();
  }, []);

  // Regresa true si se guardó, para que el formulario sepa si limpiarse
  async function addTask(data: TaskData) {
    try {
      const response = await send("/tasks", "POST", data);
      const newTask: Task = await response.json();
      setTasks((current) => sortTasks([...current, newTask]));
      setError("");
      return true;
    } catch (error) {
      setError(getMessage(error));
      return false;
    }
  }

  // La usan marcar y editar
  async function saveChanges(id: number, changes: Partial<Task>) {
    try {
      const response = await send(`/tasks/${id}`, "PATCH", changes);
      const updated: Task = await response.json();
      setTasks((current) =>
        sortTasks(current.map((task) => (task.id === id ? updated : task))),
      );
      setError("");
      return true;
    } catch (error) {
      setError(getMessage(error));
      return false;
    }
  }

  async function updateTask(id: number, data: TaskData) {
    const saved = await saveChanges(id, data);
    if (saved) setEditingId(null);
    return saved;
  }

  async function deleteTask(id: number) {
    try {
      await send(`/tasks/${id}`, "DELETE");
      setTasks((current) => current.filter((task) => task.id !== id));
      setError("");
    } catch (error) {
      setError(getMessage(error));
    }
  }

  return (
    <div className="p-6">
      <TaskForm date={today} onSave={addTask} />

      {error && (
        <p role="alert" className="pt-4 text-error">
          {error}
        </p>
      )}

      <ul className="mt-6 border-t border-linea">
        {tasks.map((task) => (
          <li
            key={task.id}
            className="flex items-center border-b border-linea py-4"
          >
            {editingId === task.id ? (
              <TaskForm
                date={task.date}
                task={task}
                onSave={(data) => updateTask(task.id, data)}
                onCancel={() => setEditingId(null)}
              />
            ) : (
              <>
                <button
                  type="button"
                  onClick={() =>
                    saveChanges(task.id, {
                      done: !task.done,
                      doneOn: toKey(new Date()),
                    })
                  }
                  className="min-w-0 flex-1 cursor-pointer text-left"
                >
                  <span
                    className={`block text-lg font-medium wrap-anywhere ${
                      task.done ? "text-suave line-through" : ""
                    }`}
                  >
                    {task.title}
                  </span>
                  <span className="block text-sm text-suave">
                    {formatWhen(task)} · {categoryNames[task.category]}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setEditingId(task.id)}
                  aria-label={`Editar ${task.title}`}
                  className="cursor-pointer px-3 py-2 text-suave"
                >
                  Editar
                </button>
                <button
                  type="button"
                  onClick={() => deleteTask(task.id)}
                  aria-label={`Borrar ${task.title}`}
                  className="cursor-pointer py-2 pl-3 text-suave"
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

export default Home;
