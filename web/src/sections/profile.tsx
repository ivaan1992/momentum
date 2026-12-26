import { useState } from "react";
import { getMessage, send, type User } from "../api";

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
      <p className="text-suave">{user.email}</p>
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
