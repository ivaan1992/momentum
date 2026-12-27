import { useState } from "react";
import type { User } from "../api";
import AddTask from "../components/add-task";
import Landscape from "../components/landscape";
import TaskItem from "../components/task-item";
import { categoryNames, toKey, type Task } from "../tasks";
import { useTasks } from "../use-tasks";

type Filter = Task["category"] | "all";

const filters = Object.entries({ all: "Todas", ...categoryNames }) as [
  Filter,
  string,
][];

function Home({ user }: { user: User }) {
  const [now] = useState(() => new Date());
  const [filter, setFilter] = useState<Filter>("all");
  const { tasks, loading, error, addTask, saveTask, deleteTask } = useTasks();

  const today = toKey(now);
  const todayTasks = tasks.filter((task) => task.date === today);
  const doneCount = todayTasks.filter((task) => task.done).length;

  // La luna sube según lo que lleves hecho hoy, sin importar el filtro
  let progress = 0;
  let summary = "";
  if (!loading) {
    progress = todayTasks.length === 0 ? 1 : doneCount / todayTasks.length;
    summary =
      todayTasks.length === 0
        ? "Nada para hoy"
        : `${doneCount} de ${todayTasks.length} hechas`;
  }

  const visible = tasks.filter(
    (task) => filter === "all" || task.category === filter,
  );
  const late = visible.filter((task) => task.date < today && !task.done);
  const todayVisible = visible.filter((task) => task.date === today);
  const upcoming = visible.filter((task) => task.date > today);

  function renderList(list: Task[], showDay: boolean) {
    return (
      <ul>
        {list.map((task) => (
          <TaskItem
            key={task.id}
            task={task}
            showDay={showDay}
            onSave={saveTask}
            onDelete={deleteTask}
          />
        ))}
      </ul>
    );
  }

  return (
    <>
      <Landscape progress={progress}>
        <p className="first-letter:uppercase">
          {now.toLocaleDateString("es-MX", {
            weekday: "long",
            day: "numeric",
            month: "long",
          })}
        </p>
        <h1 className="my-2 max-w-60 truncate text-5xl leading-[0.95] font-bold tracking-tight">
          Hola,
          <br />
          {user.name.split(" ")[0]}
        </h1>
        <p>{summary}</p>
      </Landscape>

      <div
        role="group"
        aria-label="Filtrar por categoría"
        className="flex gap-5 overflow-x-auto px-6 [scrollbar-width:none]"
      >
        {filters.map(([key, name]) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            aria-pressed={key === filter}
            className={`h-11 shrink-0 cursor-pointer border-b-3 ${
              key === filter
                ? "border-acento font-bold"
                : "border-transparent text-suave"
            }`}
          >
            {name}
          </button>
        ))}
      </div>

      <div className="px-6 pb-6">
        <AddTask
          key={filter}
          date={today}
          category={filter === "all" ? undefined : filter}
          onAdd={addTask}
        />

        {error && (
          <p role="alert" className="pt-4 text-error">
            {error}
          </p>
        )}

        {renderList(todayVisible, false)}

        {late.length > 0 && (
          <>
            <h2 className="mt-7 text-2xl font-bold">Atrasadas</h2>
            {renderList(late, true)}
          </>
        )}

        {upcoming.length > 0 && (
          <>
            <h2 className="mt-7 text-2xl font-bold">Próximas</h2>
            {renderList(upcoming, true)}
          </>
        )}
      </div>
    </>
  );
}

export default Home;
