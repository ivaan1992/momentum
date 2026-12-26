import { useState } from "react";
import { getMessage, send, type User } from "../api";
import GoogleLogin from "../components/google_login";

type ProfileProps = {
  user: User;
  onUserChange: (user: User) => void;
  onLogout: () => void;
};

function Profile({ user, onUserChange, onLogout }: ProfileProps) {
  const [error, setError] = useState("");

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
    <div className="p-6">
      <h1 className="text-4xl font-bold">{user.name}</h1>
      <p className="mb-6 text-suave">{user.email}</p>
      {user.hasGoogle ? (
        <p>Google conectado</p>
      ) : (
        <GoogleLogin text="Conectar con Google" />
      )}
      {user.hasCalendar && (
        <p className="mt-3">
          Google Calendar conectado.{" "}
          <button
            type="button"
            onClick={disconnectCalendar}
            className="cursor-pointer py-2 font-bold text-acento"
          >
            Desconectar
          </button>
        </p>
      )}
      <button
        type="button"
        onClick={logout}
        className="mt-6 cursor-pointer py-3 font-bold text-acento"
      >
        Cerrar sesión
      </button>
      {error && <p className="text-error">{error}</p>}
    </div>
  );
}

export default Profile;
