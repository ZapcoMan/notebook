import { t, type TFunction } from "i18next";
import { invoke } from "@tauri-apps/api/core";
import { open, save } from "@tauri-apps/plugin-dialog";
import type { Note } from "../notes/types";

const markdownFilters = [{ name: "Markdown", extensions: ["md"] }];

interface ExportableNote {
  id: string;
  title: string;
}

export interface ImportMarkdownFailure {
  path: string;
  message: string;
}

export interface ImportMarkdownResult {
  notes: Note[];
  failures: ImportMarkdownFailure[];
}

export async function importMarkdownNotes(category = ""): Promise<ImportMarkdownResult> {
  const selection = await open({
    multiple: true,
    directory: false,
    filters: markdownFilters,
  });

  const paths = selectedMarkdownPaths(selection);
  const result: ImportMarkdownResult = { notes: [], failures: [] };

  for (const path of paths) {
    try {
      const note = await invoke<Note>("notes_import_markdown", { path, category });
      result.notes.push(note);
    } catch (error) {
      result.failures.push({ path, message: describeImportError(error) });
    }
  }

  return result;
}

function selectedMarkdownPaths(selection: string | string[] | null): string[] {
  if (typeof selection === "string") {
    return selection ? [selection] : [];
  }

  if (!Array.isArray(selection)) {
    return [];
  }

  return selection.filter((path): path is string => typeof path === "string" && path.length > 0);
}

function describeImportError(error: unknown): string {
  if (error && typeof error === "object" && "message" in error) {
    return String((error as { message: unknown }).message);
  }

  return error instanceof Error ? error.message : String(error);
}

export async function exportMarkdownNote(note: ExportableNote): Promise<boolean> {
  const path = await save({
    defaultPath: markdownFileName(note.title),
    filters: markdownFilters,
  });

  if (typeof path !== "string") {
    return false;
  }

  await invoke("notes_export_markdown", { id: note.id, path });
  return true;
}

function markdownFileName(title: string, translate: TFunction = t): string {
  const safeTitle =
    safeFileStem(title) || translate("common.untitledNote", { defaultValue: "无标题笔记" });
  return `${safeTitle}.md`;
}

function safeFileStem(value: string): string {
  const sanitized = Array.from(value.trim(), (char) => {
    const code = char.codePointAt(0) ?? 0;

    if ('<>:"/\\|?*'.includes(char) || code < 0x20) {
      return "_";
    }

    return char;
  }).join("");

  const normalized = sanitized
    .replace(/\s+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_+|_+$/g, "");

  return Array.from(normalized).slice(0, 80).join("");
}
