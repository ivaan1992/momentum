import { useState } from "react";
import { Link } from "react-router";
import { getMessage, send, type User } from "../api";
import Field from "../components/field";

function Login({ onLogin }: { onLogin: (user: User) => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  async function login() {
    try {
      const response = await send("/login", "POST", { email, password });
      onLogin(await response.json());
    } catch (error) {
      setError(getMessage(error));
    }
  }

  return (
    <main className="mx-auto max-w-md p-6">
      <p className="mt-10 text-4xl font-bold">Momentum</p>
      <h1 className="mt-10 mb-5 text-3xl font-bold">Inicia sesión</h1>

      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          login();
        }}
      >
        <Field
          label="Correo"
          type="email"
          autoComplete="email"
          value={email}
          onChange={setEmail}
        />
        <Field
          label="Contraseña"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={setPassword}
        />
        {error && (
          <p role="alert" className="text-error">
            {error}
          </p>
        )}
        <button
          type="submit"
          className="h-14 cursor-pointer rounded-xl bg-acento text-lg font-bold text-sobre-acento"
        >
          Entrar
        </button>
      </form>

      <p className="mt-8 text-center text-suave">
        ¿No tienes cuenta?{" "}
        <Link to="/register" className="font-bold text-acento">
          Regístrate
        </Link>
      </p>
    </main>
  );
}

export default Login;
