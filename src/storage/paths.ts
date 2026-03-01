import { appDataDir, join } from "@tauri-apps/api/path";

export const DB_FILE_NAME = "app-data.json";

export async function getDbPath(): Promise<string> {
  const dir = await appDataDir();      // carpeta segura de datos de la app
  return await join(dir, DB_FILE_NAME); // arma la ruta correcta (Windows/macOS/Linux)
}