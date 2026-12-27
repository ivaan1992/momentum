import { useState } from "react";
import { Link } from "react-router";
import { getMessage, send } from "../api";
import Field from "../components/field";
import Landscape from "../components/landscape";

function Forgot() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  async function askLink() {
    if (!email.includes("@")) {
      setError("Escribe tu correo completo.");
      return;
    }

    try {
      await send("/forgot", "POST", { email });
      setSent(true);
    } catch (error) {
      setError(getMessage(error));
    }
  }

  return (
    <main className="mx-auto max-w-md">
      <Landscape progress={sent ? 1 : 0}>
        <p className="text-[2.75rem] leading-tight font-bold tracking-tight">
          Momentum
        </p>
      </Landscape>

      <div className="px-6 pt-2 pb-6">
        {sent ? (
          <>
            <h1 className="mb-3 text-3xl font-bold">Revisa tu correo</h1>
            <p className="text-lg wrap-anywhere">
              Si {email.trim()} tiene una cuenta, te llegará un enlace para
              cambiar tu contraseña. Vence en 30 minutos.
            </p>
            <p className="mt-3 text-suave">
              ¿No lo ves? Busca también en spam.
            </p>
          </>
        ) : (
          <>
            <h1 className="mb-4 text-3xl font-bold">Recupera tu contraseña</h1>
            <form
              noValidate
              className="flex flex-col gap-4"
              onSubmit={(e) => {
                e.preventDefault();
                askLink();
              }}
            >
              <Field
                label="Correo"
                type="email"
                autoComplete="email"
                value={email}
                onChange={setEmail}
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
                Enviarme un enlace
              </button>
            </form>
          </>
        )}

        <p className="mt-8 text-center">
          <Link to="/login" className="font-bold text-acento">
            Volver a iniciar sesión
          </Link>
        </p>
      </div>
    </main>
  );
}

export default Forgot;
