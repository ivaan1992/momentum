import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { getMessage, send } from "../api";
import Field from "../components/field";
import Landscape from "../components/landscape";

function Reset({ onReset }: { onReset: () => void }) {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  async function changePassword() {
    try {
      await send("/reset", "POST", { token: params.get("token"), password });
      onReset();
      navigate("/login", {
        replace: true,
        state: { message: "Listo. Entra con tu contraseña nueva." },
      });
    } catch (error) {
      setError(getMessage(error));
    }
  }

  return (
    <main className="mx-auto max-w-md">
      <Landscape progress={Math.min(password.length / 8, 1)}>
        <p className="text-[2.75rem] leading-tight font-bold tracking-tight">
          Momentum
        </p>
      </Landscape>

      <div className="px-6 pt-2 pb-6">
        <h1 className="mb-4 text-3xl font-bold">Contraseña nueva</h1>
        <form
          noValidate
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            changePassword();
          }}
        >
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
            Cambiar contraseña
          </button>
        </form>

        <p className="mt-8 text-center">
          <Link to="/forgot" className="font-bold text-acento">
            Pedir otro enlace
          </Link>
        </p>
      </div>
    </main>
  );
}

export default Reset;
