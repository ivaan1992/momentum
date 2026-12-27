import { useEffect, useState } from "react";
import { getMessage, send } from "../api";
import {
  addDays,
  categoryColors,
  categoryNames,
  toKey,
  type Task,
} from "../tasks";

type Bar = {
  name: string;
  count: number;
  inStreak: boolean;
};

const ranges = [
  { name: "7 días", bars: 7, daysPerBar: 1, barWidth: "w-6" },
  { name: "30 días", bars: 30, daysPerBar: 1, barWidth: "w-2" },
  { name: "13 semanas", bars: 13, daysPerBar: 7, barWidth: "w-4" },
];

const categories = Object.keys(categoryNames) as Task["category"][];

function countText(count: number) {
  return count === 1 ? "1 tarea" : `${count} tareas`;
}

// Cuántos días seguidos llevas. Si hoy no has hecho nada, cuenta hasta ayer.
function getStreak(counts: Map<string, number>, today: Date) {
  let day = counts.has(toKey(today)) ? today : addDays(today, -1);
  let streak = 0;
  while (counts.has(toKey(day))) {
    streak++;
    day = addDays(day, -1);
  }
  return streak;
}

function Statistics() {
  const [today] = useState(() => new Date());
  const [tasks, setTasks] = useState<Task[]>([]);
  const [rangeIndex, setRangeIndex] = useState(1);
  const [selected, setSelected] = useState<number | null>(null);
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

  if (loading) return null;

  // Cuántas tareas terminaste cada día: { "2026-12-26" => 3 }
  const counts = new Map<string, number>();
  for (const task of tasks) {
    if (task.done) counts.set(task.doneOn, (counts.get(task.doneOn) ?? 0) + 1);
  }

  const range = ranges[rangeIndex];
  const firstDay = addDays(today, 1 - range.bars * range.daysPerBar);

  const streak = getStreak(counts, today);
  const streakEnd = counts.has(toKey(today)) ? today : addDays(today, -1);
  const streakStart = toKey(addDays(streakEnd, 1 - streak));

  const bars: Bar[] = Array.from({ length: range.bars }, (_, i) => {
    const start = addDays(firstDay, i * range.daysPerBar);
    let count = 0;
    for (let d = 0; d < range.daysPerBar; d++) {
      count += counts.get(toKey(addDays(start, d))) ?? 0;
    }

    const date = start.toLocaleDateString("es-MX", {
      day: "numeric",
      month: "long",
    });
    let name = range.daysPerBar === 7 ? `Semana del ${date}` : date;
    if (i === range.bars - 1) {
      name = range.daysPerBar === 7 ? "Últimos 7 días" : "Hoy";
    }

    return {
      name,
      count,
      inStreak:
        range.daysPerBar === 1 && count > 0 && toKey(start) >= streakStart,
    };
  });

  const max = Math.max(1, ...bars.map((bar) => bar.count));
  const total = bars.reduce((sum, bar) => sum + bar.count, 0);
  const selectedIndex = selected ?? bars.length - 1;

  const byCategory = categories.map((category) => ({
    category,
    count: tasks.filter(
      (task) =>
        task.category === category &&
        task.done &&
        task.doneOn >= toKey(firstDay) &&
        task.doneOn <= toKey(today),
    ).length,
  }));
  const maxCategory = Math.max(1, ...byCategory.map((item) => item.count));

  return (
    <div className="p-6">
      <h1 className="text-4xl font-bold">Estadísticas</h1>

      <div className="mt-3 flex gap-6 border-b border-linea">
        {ranges.map((item, i) => (
          <button
            key={item.name}
            type="button"
            aria-pressed={i === rangeIndex}
            onClick={() => {
              setRangeIndex(i);
              setSelected(null);
            }}
            className={`h-11 cursor-pointer border-b-3 ${
              i === rangeIndex
                ? "border-acento font-bold"
                : "border-transparent text-suave"
            }`}
          >
            {item.name}
          </button>
        ))}
      </div>

      {error && (
        <p role="alert" className="pt-4 text-error">
          {error}
        </p>
      )}

      <div className="mt-6 grid grid-cols-2 gap-4">
        <p className="text-suave">
          <span className="block text-6xl leading-none font-bold text-tinta">
            {total}
          </span>
          {total === 1 ? "tarea hecha" : "tareas hechas"}
        </p>
        <p className="text-suave">
          <span className="block text-6xl leading-none font-bold text-tinta">
            {streak}
          </span>
          {streak === 1 ? "día de racha" : "días de racha"}
        </p>
      </div>

      <p aria-live="polite" className="mt-6 font-medium">
        {bars[selectedIndex].name}: {countText(bars[selectedIndex].count)}
      </p>
      <div className="flex h-32 border-b border-suave">
        {bars.map((bar, i) => (
          <button
            key={bar.name}
            type="button"
            onClick={() => setSelected(i)}
            onMouseEnter={() => setSelected(i)}
            onFocus={() => setSelected(i)}
            aria-label={`${bar.name}: ${countText(bar.count)}`}
            className={`flex min-w-0 flex-1 cursor-pointer items-end justify-center ${
              i === selectedIndex ? "bg-linea" : ""
            }`}
          >
            <span
              className={`rounded-t ${range.barWidth} ${bar.inStreak ? "bg-acento" : "bg-borde"}`}
              style={{
                height: bar.count === 0 ? "2px" : `${(bar.count / max) * 90}%`,
              }}
            />
          </button>
        ))}
      </div>
      <div className="mt-2 flex justify-between text-sm text-suave">
        <span>
          {firstDay.toLocaleDateString("es-MX", {
            day: "numeric",
            month: "short",
          })}
        </span>
        {bars.some((bar) => bar.inStreak) && (
          <span className="flex items-center gap-1.5">
            <span className="size-3 rounded-sm bg-acento" />
            Tu racha
          </span>
        )}
        <span>Hoy</span>
      </div>

      <h2 className="mt-7 mb-2 text-2xl font-bold">Por categoría</h2>
      {total === 0 ? (
        <p className="text-suave">
          Marca una tarea como hecha y aquí verás tu avance.
        </p>
      ) : (
        <ul>
          {byCategory.map(({ category, count }) => (
            <li key={category} className="flex h-9 items-center gap-3">
              <span className="w-24 shrink-0">{categoryNames[category]}</span>
              <span className="flex flex-1 items-center gap-2">
                <span
                  className={`h-3.5 rounded-r ${categoryColors[category]}`}
                  style={{ width: `${(count / maxCategory) * 85}%` }}
                />
                <span className="font-bold">{count}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default Statistics;
