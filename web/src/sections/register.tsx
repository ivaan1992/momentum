import { useState } from "react";
import { Link } from "react-router";
import { getMessage, send, type User } from "../api";
import Field from "../components/field";
import GoogleLogin from "../components/google-login";
import Landscape from "../components/landscape";

function Register({ onLogin }: { onLogin: (user: User) => void }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  async function register() {
    try {
      const response = await send("/register", "POST", {
        name,
        email,
        password,
      });
      onLogin(await response.json());
    } catch (error) {
      setError(getMessage(error));
    }
  }

  // La luna sube conforme llenas los campos
  const progress =
    [name.trim() !== "", email.includes("@"), password.length >= 8].filter(
      Boolean,
    ).length / 3;

  return (
    <main className="mx-auto max-w-md">
      <Landscape progress={progress}>
        <p className="text-[2.75rem] leading-tight font-bold tracking-tight">
          Momentum
        </p>
      </Landscape>

      <div className="px-6 pt-2 pb-6">
        <h1 className="mb-4 text-3xl font-bold">Crea tu cuenta</h1>

        <form
          noValidate
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            register();
          }}
        >
          <Field
            label="Nombre"
            type="text"
            autoComplete="name"
            value={name}
            onChange={setName}
          />
          <Field
            label="Correo"
            type="email"
            autoComplete="email"
            value={email}
            onChange={setEmail}
          />
          <Field
            label="Contraseña"
            hint="Usa 8 caracteres o más."
            type="password"
            autoComplete="new-password"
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
            Crear cuenta
          </button>
        </form>

        <p className="my-4 text-center text-suave">o</p>
        <GoogleLogin text="Continuar con Google" />

        <p className="mt-8 text-center text-suave">
          ¿Ya tienes cuenta?{" "}
          <Link to="/login" className="font-bold text-acento">
            Inicia sesión
          </Link>
        </p>
      </div>
    </main>
  );
}

export default Register;
