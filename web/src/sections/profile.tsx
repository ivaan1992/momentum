import { useState } from "react";
import { getMessage, send, type User } from "../api";
import GoogleLogin from "../components/google-login";
import Landscape from "../components/landscape";
import { getTheme, saveTheme, type Theme } from "../theme";
import { getWeekStart, saveWeekStart, type WeekStart } from "../week";

const themes: { value: Theme; name: string }[] = [
  { value: "auto", name: "Automático" },
  { value: "claro", name: "Claro" },
  { value: "oscuro", name: "Oscuro" },
];

const weekStarts: { value: WeekStart; name: string }[] = [
  { value: 0, name: "Domingo" },
  { value: 1, name: "Lunes" },
];

function choiceStyle(active: boolean) {
  return `h-12 cursor-pointer rounded-xl border-2 font-medium ${
    active ? "border-acento bg-acento text-sobre-acento" : "border-linea"
  }`;
}

type ProfileProps = {
  user: User;
  onUserChange: (user: User) => void;
  onLogout: () => void;
};

function Profile({ user, onUserChange, onLogout }: ProfileProps) {
  const [theme, setTheme] = useState(getTheme);
  const [weekStart, setWeekStart] = useState(getWeekStart);
  const [error, setError] = useState("");

  const initials = user.name
    .split(" ")
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();

  async function logout() {
    try {
      await send("/logout", "POST");
      onLogout();
    } catch (error) {
      setError(getMessage(error));
    }
  }

  async function disconnectCalendar() {
    try {
      await send("/calendar", "DELETE");
      onUserChange({ ...user, hasCalendar: false });
    } catch (error) {
      setError(getMessage(error));
    }
  }

  return (
    <>
      <Landscape progress={1}>
        <span
          aria-hidden="true"
          className="grid size-16 place-items-center rounded-full bg-tinta text-2xl font-bold text-cielo"
        >
          {initials}
        </span>
        <h1 className="mt-3 max-w-60 truncate text-4xl leading-tight font-bold tracking-tight">
          {user.name}
        </h1>
      </Landscape>

      <div className="px-6 pb-6">
        <p className="border-b border-linea pt-1 pb-4 text-suave">
          {user.email}
        </p>

        <section className="border-b border-linea py-4">
          <h2 className="mb-2.5 text-lg font-medium">Tema</h2>
          <div className="grid grid-cols-3 gap-2">
            {themes.map(({ value, name }) => (
              <button
                key={value}
                type="button"
                aria-pressed={value === theme}
                onClick={() => {
                  saveTheme(value);
                  setTheme(value);
                }}
                className={choiceStyle(value === theme)}
              >
                {name}
              </button>
            ))}
          </div>
        </section>

        <section className="border-b border-linea py-4">
          <h2 className="mb-2.5 text-lg font-medium">La semana empieza en</h2>
          <div className="grid grid-cols-2 gap-2">
            {weekStarts.map(({ value, name }) => (
              <button
                key={value}
                type="button"
                aria-pressed={value === weekStart}
                onClick={() => {
                  saveWeekStart(value);
                  setWeekStart(value);
                }}
                className={choiceStyle(value === weekStart)}
              >
                {name}
              </button>
            ))}
          </div>
        </section>

        <section className="border-b border-linea py-4">
          <h2 className="mb-1 text-lg font-medium">Google</h2>
          {user.hasGoogle ? (
            <p className="text-suave">Cuenta conectada</p>
          ) : (
            <GoogleLogin text="Conectar con Google" />
          )}
          {user.hasCalendar && (
            <p className="flex items-center justify-between text-suave">
              Calendario conectado
              <button
                type="button"
                onClick={disconnectCalendar}
                className="h-11 cursor-pointer font-bold text-acento"
              >
                Desconectar
              </button>
            </p>
          )}
        </section>

        <button
          type="button"
          onClick={logout}
          className="h-15 cursor-pointer text-lg font-bold text-acento"
        >
          Cerrar sesión
        </button>
        {error && <p className="text-error">{error}</p>}
      </div>
    </>
  );
}

export default Profile;
