import { useSearchParams } from "react-router";

const messages: Record<string, string> = {
  google: "No se pudo entrar con Google. Inténtalo otra vez.",
  email:
    "Ese correo ya tiene una cuenta. Entra con tu contraseña y conecta Google desde Perfil.",
  calendar:
    "No se conectó tu calendario. Acepta el permiso para ver tus eventos.",
  taken: "Esa cuenta de Google ya está conectada, o tu perfil ya tiene otra.",
};

type GoogleLoginProps = {
  text: string;
  href?: string;
};

function GoogleLogin({ text, href = "/api/auth/google" }: GoogleLoginProps) {
  const [params] = useSearchParams();
  const message = messages[params.get("error") ?? ""];

  return (
    <div>
      <a
        href={href}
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
