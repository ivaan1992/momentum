import { useState } from "react";
import { categoryNames, type Task, type TaskData } from "../tasks";

type TaskFormProps = {
  date: string; // el día que sale elegido al abrir
  category?: Task["category"];
  task?: Task; // solo al editar
  onSave: (data: TaskData) => Promise<boolean>;
  onCancel?: () => void;
};

const fieldStyle =
  "mt-1 block h-12 w-full rounded-xl border-2 border-borde bg-fondo px-3 text-base text-tinta outline-none focus:border-acento";

function TaskForm({
  date,
  category: startCategory = "work",
  task,
  onSave,
  onCancel,
}: TaskFormProps) {
  const [title, setTitle] = useState(task?.title ?? "");
  const [day, setDay] = useState(task?.date ?? date);
  const [time, setTime] = useState(task?.time ?? "");
  const [category, setCategory] = useState(task?.category ?? startCategory);
  const [saving, setSaving] = useState(false);

  async function save() {
    if (title.trim() === "" || day === "") return;

    setSaving(true);
    const saved = await onSave({
      title: title.trim(),
      category,
      date: day,
      time,
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    });
    setSaving(false);

    // Al agregar, se limpia para escribir la siguiente
    if (saved && !task) {
      setTitle("");
      setTime("");
    }
  }

  return (
    <form
      className="flex w-full flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") onCancel?.();
      }}
    >
      <label className="text-sm text-suave">
        Tarea
        <input
          required
          autoFocus
          maxLength={200}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className={fieldStyle}
        />
      </label>

      <div className="grid grid-cols-2 gap-3">
        <label className="text-sm text-suave">
          Día
          <input
            required
            type="date"
            value={day}
            onChange={(e) => setDay(e.target.value)}
            className={fieldStyle}
          />
        </label>
        <label className="text-sm text-suave">
          Hora (opcional)
          <input
            type="time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
            className={fieldStyle}
          />
        </label>
      </div>

      <label className="text-sm text-suave">
        Categoría
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value as Task["category"])}
          className={fieldStyle}
        >
          {Object.entries(categoryNames).map(([key, name]) => (
            <option key={key} value={key}>
              {name}
            </option>
          ))}
        </select>
      </label>

      <div className="flex gap-3">
        <button
          type="submit"
          disabled={saving}
          className="h-12 flex-1 cursor-pointer rounded-xl bg-acento font-bold text-sobre-acento"
        >
          {task ? "Guardar" : "Agregar tarea"}
        </button>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="h-12 cursor-pointer px-4 text-suave"
          >
            Cancelar
          </button>
        )}
      </div>
    </form>
  );
}

export default TaskForm;
