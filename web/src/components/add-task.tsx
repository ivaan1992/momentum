import { useState } from "react";
import type { Task, TaskData } from "../tasks";
import TaskForm from "./task-form";

type AddTaskProps = {
  date: string;
  category?: Task["category"];
  onAdd: (data: TaskData) => Promise<boolean>;
};

function AddTask({ date, category, onAdd }: AddTaskProps) {
  const [open, setOpen] = useState(false);

  async function add(data: TaskData) {
    const saved = await onAdd(data);
    if (saved) setOpen(false);
    return saved;
  }

  if (open) {
    return (
      <div className="border-b border-linea py-4">
        <TaskForm
          date={date}
          category={category}
          onSave={add}
          onCancel={() => setOpen(false)}
        />
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => setOpen(true)}
      className="flex h-15 w-full cursor-pointer items-center gap-3.5 border-b border-linea text-lg text-suave"
    >
      <svg
        width="26"
        height="26"
        viewBox="0 0 26 26"
        strokeWidth="3"
        strokeLinecap="round"
        aria-hidden="true"
        className="stroke-acento"
      >
        <path d="M13 5v16M5 13h16" />
      </svg>
      Agregar tarea
    </button>
  );
}

export default AddTask;
