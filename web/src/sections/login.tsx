import { useState } from "react";
import { Link, useLocation } from "react-router";
import { getMessage, send, type User } from "../api";
import Field from "../components/field";
import GoogleLogin from "../components/google-login";
import Landscape from "../components/landscape";

function Login({ onLogin }: { onLogin: (user: User) => void }) {
  // El aviso que manda la pantalla de contraseña nueva
  const message: string | undefined = useLocation().state?.message;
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

  // La luna sube conforme llenas los campos
  const progress = (Number(email !== "") + Number(password !== "")) / 2;

  return (
    <main className="mx-auto max-w-md">
      <Landscape progress={progress}>
        <p className="text-[2.75rem] leading-tight font-bold tracking-tight">
          Momentum
        </p>
      </Landscape>

      <div className="px-6 pt-2 pb-6">
        <h1 className="mb-4 text-3xl font-bold">Inicia sesión</h1>
        {message && (
          <p role="status" className="mb-4 text-lg">
            {message}
          </p>
        )}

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
          <Link
            to="/forgot"
            className="-my-1 self-start py-1 font-medium text-acento"
          >
            ¿Olvidaste tu contraseña?
          </Link>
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

        <p className="my-4 text-center text-suave">o</p>
        <GoogleLogin text="Continuar con Google" />

        <p className="mt-8 text-center text-suave">
          ¿No tienes cuenta?{" "}
          <Link to="/register" className="font-bold text-acento">
            Regístrate
          </Link>
        </p>
      </div>
    </main>
  );
}

export default Login;
