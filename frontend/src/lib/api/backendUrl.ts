// The FastAPI address of a backend path. The browser calls the backend directly (D-17).
export function backendUrl(path: string): string {
  const baseUrl = process.env.NEXT_PUBLIC_API_URL;
  if (!baseUrl) throw new Error("NEXT_PUBLIC_API_URL must be set.");
  return `${baseUrl.replace(/\/+$/, "")}${path}`;
}
