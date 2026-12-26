import { useState } from "react";
import { getMessage, send, type User } from "../api";
import GoogleLogin from "../components/google_login";

type ProfileProps = {
  user: User;
  onLogout: () => void;
};

function Profile({ user, onLogout }: ProfileProps) {
  const [error, setError] = useState("");

  async function logout() {
    try {
      await send("/logout", "POST");
      onLogout();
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
