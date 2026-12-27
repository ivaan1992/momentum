import { useEffect, useState } from "react";
import { getMessage, send, type User } from "../api";
import AddTask from "../components/add-task";
import GoogleLogin from "../components/google-login";
import TaskItem from "../components/task-item";
import { categoryColors, toKey } from "../tasks";
import { useTasks } from "../use-tasks";
import { getWeekStart, type WeekStart } from "../week";

type CalendarEvent = {
  id: string;
  title: string;
  startDate: string;
  endDate: string;
  time: string;
};

const weekdays = ["do", "lu", "ma", "mi", "ju", "vi", "sá"];

// Los días que se ven en la cuadrícula, con los que sobran de otros meses
function getDays(year: number, month: number, weekStart: WeekStart) {
  const blanks = (new Date(year, month, 1).getDay() - weekStart + 7) % 7;
  const total = new Date(year, month + 1, 0).getDate();
  const cells = Math.ceil((blanks + total) / 7) * 7;

  return Array.from(
    { length: cells },
    (_, i) => new Date(year, month, 1 - blanks + i),
  );
}

function Calendar({ user }: { user: User }) {
  const [weekStart] = useState(getWeekStart);
  const [now] = useState(() => new Date());
  const today = toKey(now);

  const [month, setMonth] = useState({
    year: now.getFullYear(),
    index: now.getMonth(),
  });
  const [selected, setSelected] = useState(today);
  const { tasks, error, addTask, saveTask, deleteTask } = useTasks();
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [connected, setConnected] = useState(user.hasCalendar);
  const [eventsError, setEventsError] = useState("");

  useEffect(() => {
    // Si cambias de mes antes de que llegue la respuesta, se ignora
    let ignore = false;

    async function loadEvents() {
      const days = getDays(month.year, month.index, weekStart);
      const last = days[days.length - 1];
      const params = new URLSearchParams({
        from: days[0].toISOString(),
        to: new Date(
          last.getFullYear(),
          last.getMonth(),
          last.getDate() + 1,
        ).toISOString(),
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      });

      try {
        const response = await send(`/events?${params}`);
        const data = await response.json();
        if (ignore) return;
        setConnected(data.connected);
        setEvents(data.events);
        setEventsError("");
      } catch (error) {
        if (!ignore) setEventsError(getMessage(error));
      }
    }

    loadEvents();
    return () => {
      ignore = true;
    };
  }, [month, weekStart]);

  function changeMonth(amount: number) {
    const first = new Date(month.year, month.index + amount, 1);
    setMonth({ year: first.getFullYear(), index: first.getMonth() });
    setSelected(toKey(first));
  }

  function getTasks(day: string) {
    return tasks.filter((task) => task.date === day);
  }

  function getEvents(day: string) {
    return events.filter(
      (event) => event.startDate <= day && day <= event.endDate,
    );
  }

  const monthName = new Date(month.year, month.index).toLocaleDateString(
    "es-MX",
    { month: "long" },
  );
  const selectedName =
    selected === today
      ? "Hoy"
      : new Date(`${selected}T00:00`).toLocaleDateString("es-MX", {
          weekday: "long",
          day: "numeric",
          month: "long",
        });
  const dayTasks = getTasks(selected);
  const dayEvents = getEvents(selected);
  const doneCount = dayTasks.filter((task) => task.done).length;

  return (
    <div className="p-6">
      <header className="flex items-center">
        <h1 className="flex-1 text-4xl font-bold first-letter:uppercase">
          {monthName}{" "}
          <span className="text-xl font-normal text-suave">{month.year}</span>
        </h1>
        <button
          type="button"
          onClick={() => changeMonth(-1)}
          aria-label="Mes anterior"
          className="size-11 cursor-pointer text-2xl"
        >
          ‹
        </button>
        <button
          type="button"
          onClick={() => changeMonth(1)}
          aria-label="Mes siguiente"
          className="size-11 cursor-pointer text-2xl"
        >
          ›
        </button>
      </header>

      <div className="mt-3 grid grid-cols-7 text-center">
        {[...weekdays.slice(weekStart), ...weekdays.slice(0, weekStart)].map(
          (day) => (
            <span key={day} className="text-sm text-suave">
              {day}
            </span>
          ),
        )}

        {getDays(month.year, month.index, weekStart).map((date) => {
          const day = toKey(date);
          const isSelected = day === selected;
          const categories = [
            ...new Set(getTasks(day).map((task) => task.category)),
          ];
          const count = getTasks(day).length + getEvents(day).length;

          let color = "";
          if (isSelected) color = "bg-acento font-bold text-sobre-acento";
          else if (day === today) color = "font-bold text-acento";
          else if (date.getMonth() !== month.index) color = "text-suave";

          return (
            <button
              key={day}
              type="button"
              onClick={() => setSelected(day)}
              aria-pressed={isSelected}
              aria-label={`${date.toLocaleDateString("es-MX", { day: "numeric", month: "long" })}, ${count} pendientes o eventos`}
              className={`flex h-12 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl text-lg leading-none ${color}`}
            >
              {date.getDate()}
              <span className="flex h-1.5 gap-0.5">
                {categories.slice(0, 3).map((category) => (
                  <span
                    key={category}
                    className={`size-1.5 rounded-full ${isSelected ? "bg-sobre-acento" : categoryColors[category]}`}
                  />
                ))}
                {getEvents(day).length > 0 && (
                  <span
                    className={`h-1.5 w-3 rounded-full ${isSelected ? "bg-sobre-acento" : "bg-suave"}`}
                  />
                )}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-4 flex items-baseline justify-between border-t border-linea pt-4">
        <h2 className="text-2xl font-bold first-letter:uppercase">
          {selectedName}
        </h2>
        {dayTasks.length > 0 && (
          <span className="text-suave">
            {doneCount} de {dayTasks.length} hechas
          </span>
        )}
      </div>
      {error && <p className="py-2 text-error">{error}</p>}
      {eventsError && <p className="py-2 text-error">{eventsError}</p>}

      <AddTask key={selected} date={selected} onAdd={addTask} />

      <ul>
        {dayEvents.map((event) => (
          <li
            key={event.id}
            className="flex items-center min-h-16 gap-3.5 border-b border-linea py-2"
          >
            <span className="mx-0.5 h-3 w-5.5 shrink-0 rounded-full bg-suave" />
            <div className="min-w-0">
              <p className="text-lg leading-tight font-medium wrap-anywhere">
                {event.title}
              </p>
              <p className="text-sm text-suave">
                {event.time && event.startDate === selected
                  ? event.time
                  : "Todo el día"}
                {" · Google Calendar"}
              </p>
            </div>
          </li>
        ))}
        {dayTasks.map((task) => (
          <TaskItem
            key={task.id}
            task={task}
            onSave={saveTask}
            onDelete={deleteTask}
          />
        ))}
      </ul>
      {!connected && (
        <div className="mt-6">
          <GoogleLogin
            text="Conectar Google Calendar"
            href="/api/auth/google/calendar"
          />
        </div>
      )}
    </div>
  );
}

export default Calendar;
