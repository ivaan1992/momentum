import { useEffect, useState } from "react";
import { getMessage, send } from "./api";
import { sortTasks, type Task, type TaskData } from "./tasks";

// Todo lo de cargar y guardar tareas. Lo usan Inicio y Calendario.
export function useTasks() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadTasks() {
      try {
        const response = await send("/tasks");
        setTasks(await response.json());
      } catch (error) {
        setError(getMessage(error));
      } finally {
        setLoading(false);
      }
    }

    loadTasks();
  }, []);

  // Las dos regresan true si se guardó, para que el formulario sepa cerrarse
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

  async function saveTask(id: number, changes: Partial<Task>) {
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

  async function deleteTask(id: number) {
    try {
      await send(`/tasks/${id}`, "DELETE");
      setTasks((current) => current.filter((task) => task.id !== id));
      setError("");
    } catch (error) {
      setError(getMessage(error));
    }
  }

  return { tasks, loading, error, addTask, saveTask, deleteTask };
}
