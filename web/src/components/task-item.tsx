import { useState } from "react";
import {
  addDays,
  categoryNames,
  categoryText,
  formatDay,
  toKey,
  type Task,
} from "../tasks";
import TaskForm from "./task-form";

type TaskItemProps = {
  task: Task;
  showDay?: boolean;
  onSave: (id: number, changes: Partial<Task>) => Promise<boolean>;
  onDelete: (id: number) => void;
};

const actionStyle = "h-11 cursor-pointer font-bold text-acento";

function TaskItem({ task, showDay = false, onSave, onDelete }: TaskItemProps) {
  const [now] = useState(() => new Date());
  const [menuOpen, setMenuOpen] = useState(false);
  const [editing, setEditing] = useState(false);

  const details = [
    showDay && formatDay(task.date),
    task.time,
    categoryNames[task.category],
  ].filter(Boolean);

  function toggle() {
    onSave(task.id, { done: !task.done, doneOn: toKey(new Date()) });
  }

  function moveTo(date: string) {
    setMenuOpen(false);
    onSave(task.id, { date, time: task.time, timeZone: task.timeZone });
  }

  if (editing) {
    return (
      <li className="border-b border-linea py-4">
        <TaskForm
          date={task.date}
          task={task}
          onSave={async (data) => {
            const saved = await onSave(task.id, data);
            if (saved) setEditing(false);
            return saved;
          }}
          onCancel={() => setEditing(false)}
        />
      </li>
    );
  }

  const today = toKey(now);
  const tomorrow = toKey(addDays(now, 1));

  return (
    <li className="border-b border-linea">
      <div className="flex min-h-16 items-center">
        <button
          type="button"
          onClick={toggle}
          aria-pressed={task.done}
          className="flex min-w-0 flex-1 cursor-pointer items-center gap-3.5 py-2 text-left"
        >
          <svg
            width="26"
            height="26"
            viewBox="0 0 26 26"
            strokeWidth="3"
            aria-hidden="true"
            className={`shrink-0 ${categoryText[task.category]}`}
          >
            <rect
              x="1.5"
              y="1.5"
              width="23"
              height="23"
              rx="8"
              stroke="currentColor"
              fill={task.done ? "currentColor" : "none"}
            />
            {task.done && (
              <path
                d="M7.5 13.5l4 4 7-8"
                fill="none"
                stroke="white"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
          </svg>
          <span className="min-w-0">
            <span
              className={`block text-lg leading-tight font-medium wrap-anywhere ${
                task.done ? "text-suave line-through" : ""
              }`}
            >
              {task.title}
            </span>
            <span className="block text-sm text-suave">
              {details.join(" · ")}
            </span>
          </span>
        </button>

        <button
          type="button"
          onClick={() => setMenuOpen(!menuOpen)}
          aria-expanded={menuOpen}
          aria-label={`Opciones de ${task.title}`}
          className="-mr-3 grid size-11 shrink-0 cursor-pointer place-items-center text-suave"
        >
          <svg
            width="20"
            height="4"
            viewBox="0 0 20 4"
            fill="currentColor"
            aria-hidden="true"
          >
            <circle cx="2" cy="2" r="2" />
            <circle cx="10" cy="2" r="2" />
            <circle cx="18" cy="2" r="2" />
          </svg>
        </button>
      </div>

      {menuOpen && (
        <div className="flex flex-wrap gap-x-6 pb-2 pl-10">
          <button
            type="button"
            className={actionStyle}
            onClick={() => {
              setMenuOpen(false);
              setEditing(true);
            }}
          >
            Editar
          </button>
          {!task.done && task.date < today && (
            <button
              type="button"
              className={actionStyle}
              onClick={() => moveTo(today)}
            >
              Pasar a hoy
            </button>
          )}
          {!task.done && task.date <= today && (
            <button
              type="button"
              className={actionStyle}
              onClick={() => moveTo(tomorrow)}
            >
              Pasar a mañana
            </button>
          )}
          <button
            type="button"
            className={actionStyle}
            onClick={() => onDelete(task.id)}
          >
            Borrar
          </button>
        </div>
      )}
    </li>
  );
}

export default TaskItem;
