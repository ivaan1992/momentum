import { useSearchParams } from "react-router";

const messages: Record<string, string> = {
  google: "No se pudo entrar con Google. Inténtalo otra vez.",
  email:
    "Ese correo ya tiene una cuenta. Entra con tu contraseña y conecta Google desde Perfil.",
  taken: "Esa cuenta de Google ya está conectada, o tu perfil ya tiene otra.",
};

function GoogleLogin({ text }: { text: string }) {
  const [params] = useSearchParams();
  const message = messages[params.get("error") ?? ""];

  return (
    <div>
      <a
        href="/api/auth/google"
        className="flex h-14 items-center justify-center rounded-xl border-2 border-borde text-lg font-medium"
      >
        {text}
      </a>
      {message && (
        <p role="alert" className="mt-3 text-error">
          {message}
        </p>
      )}
    </div>
  );
}

export default GoogleLogin;
