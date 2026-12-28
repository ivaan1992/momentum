export type User = {
  id: number;
  name: string;
  email: string;
  hasGoogle: boolean;
  hasCalendar: boolean;
};

// Manda una petición a la API de Go
export async function send(path: string, method = "GET", body?: object) {
  const response = await fetch(`/api${path}`, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });

  if (!response.ok) {
    const message = (await response.text()).trim();
    throw new Error(message || "No se pudo conectar con el servidor.");
  }
  return response;
}

export function getMessage(error: unknown) {
  return error instanceof Error ? error.message : "Algo falló.";
}
