/* ============================================================================
 * Loop Alpha — Local persistence layer (IndexedDB via Dexie)
 * Files (blobs) + serialised app state. Survives refresh; explicit reset.
 * ========================================================================== */
import Dexie, { type Table } from "dexie";
import type { CompanyDoc } from "./domain";

export interface FileRow {
  id: string;
  name: string;
  mime: string;
  size: number;
  blob: Blob;
  at: number;
  companyId: string;
}

export interface StateRow {
  id: string; // "root"
  state: unknown;
  at: number;
}

export interface MetaRow {
  id: string;
  value: unknown;
}

class LoopDB extends Dexie {
  files!: Table<FileRow, string>;
  state!: Table<StateRow, string>;
  meta!: Table<MetaRow, string>;

  constructor() {
    // Unique name: an older prototype revision left a same-named database at a
    // higher schema version whose open always fails (VersionError), silently
    // disabling persistence. A fresh, uniquely-named DB avoids that entirely.
    super("loop-alpha-v2-app");
    this.version(1).stores({
      files: "id, companyId",
      state: "id",
      meta: "id",
    });
  }
}

export const db = new LoopDB();

export async function putFile(row: FileRow) {
  await db.files.put(row);
}

export async function getFile(id: string): Promise<FileRow | undefined> {
  return db.files.get(id);
}

export async function deleteFileForDoc(docId: string) {
  await db.files.delete(docId);
}

export async function listFileRows() {
  return db.files.toArray();
}

export async function saveRootState(state: unknown) {
  try {
    await db.state.put({ id: "root", state, at: Date.now() });
  } catch (e) {
    // Quota errors are non-fatal; schema/version problems deserve visibility.
    console.warn("[LoopAlpha] persistence skipped:", e instanceof Error ? e.message : e);
  }
}

export async function loadRootState<T>(): Promise<T | null> {
  try {
    const row = await db.state.get("root");
    return (row?.state as T) ?? null;
  } catch {
    return null;
  }
}

export async function wipeAll() {
  await db.files.clear();
  await db.state.clear();
  await db.meta.clear();
}

export function downloadStoredFile(doc: CompanyDoc): void {
  if (!doc.fileId) return;
  const fid = doc.fileId;
  void (async () => {
    const row = await getFile(fid);
    if (!row) return;
    const url = URL.createObjectURL(row.blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = doc.fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  })();
}
