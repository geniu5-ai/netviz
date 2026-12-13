// Pasta local de salvamento (File System Access API).
// Funciona só em contexto seguro (HTTPS ou localhost) e em navegadores Chromium.
import type { FlowSnapshot } from "@/lib/storage";

type DirHandle = FileSystemDirectoryHandle & {
  queryPermission?: (d: { mode: "readwrite" }) => Promise<PermissionState>;
  requestPermission?: (d: { mode: "readwrite" }) => Promise<PermissionState>;
};

const DB = "netviz-prefs";
const STORE = "kv";
const KEY = "saveFolder";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGet(): Promise<DirHandle | null> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const r = db.transaction(STORE).objectStore(STORE).get(KEY);
    r.onsuccess = () => resolve((r.result as DirHandle) ?? null);
    r.onerror = () => reject(r.error);
  });
}

async function idbSet(value: DirHandle | null): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    if (value) tx.objectStore(STORE).put(value, KEY);
    else tx.objectStore(STORE).delete(KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export const folderSaveSupported = () =>
  typeof window !== "undefined" && "showDirectoryPicker" in window;

export const getSaveFolder = () => idbGet();

export async function chooseSaveFolder(): Promise<DirHandle> {
  const picker = (window as unknown as {
    showDirectoryPicker: (o: object) => Promise<DirHandle>;
  }).showDirectoryPicker;
  const dir = await picker({ mode: "readwrite", id: "netviz-saves" });
  await idbSet(dir);
  return dir;
}

export async function clearSaveFolder(): Promise<void> {
  await idbSet(null);
}

export async function writeSnapshotToFolder(
  snapshot: FlowSnapshot,
  name: string
): Promise<string> {
  const dir = await idbGet();
  if (!dir) throw new Error("Nenhuma pasta escolhida");
  if (dir.queryPermission && dir.requestPermission) {
    let perm = await dir.queryPermission({ mode: "readwrite" });
    if (perm !== "granted") perm = await dir.requestPermission({ mode: "readwrite" });
    if (perm !== "granted") throw new Error("Permissão de escrita negada");
  }
  const base =
    (name || "netviz").replace(/[\\/:*?"<>|]+/g, "-").trim() || "netviz";
  const fileName = base.endsWith(".json") ? base : `${base}.json`;
  const fh = await dir.getFileHandle(fileName, { create: true });
  const w = await fh.createWritable();
  await w.write(JSON.stringify(snapshot, null, 2));
  await w.close();
  return fileName;
}
