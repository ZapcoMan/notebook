import { invoke } from "@tauri-apps/api/core";
import { open, save } from "@tauri-apps/plugin-dialog";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { exportMarkdownNote, importMarkdownNotes } from "./api";

vi.mock("@tauri-apps/api/core", () => ({
  invoke: vi.fn(),
}));

vi.mock("@tauri-apps/plugin-dialog", () => ({
  open: vi.fn(),
  save: vi.fn(),
}));

const mockedInvoke = vi.mocked(invoke);
const mockedOpen = vi.mocked(open);
const mockedSave = vi.mocked(save);

describe("importExport api", () => {
  beforeEach(() => {
    mockedInvoke.mockReset();
    mockedOpen.mockReset();
    mockedSave.mockReset();
  });

  const sampleNote = (id: string, title: string) => ({
    id,
    title,
    fileName: `${id}.md`,
    createdAt: "2026-04-28T00:00:00Z",
    updatedAt: "2026-04-28T00:00:00Z",
    wordCount: 4,
    content: "# 标题\n正文",
  });

  test("imports every selected markdown path through Rust", async () => {
    mockedOpen.mockResolvedValue(["D:\\notes\\外部笔记.md", "D:\\notes\\第二篇.md"]);
    mockedInvoke
      .mockResolvedValueOnce(sampleNote("note-1", "外部笔记"))
      .mockResolvedValueOnce(sampleNote("note-2", "第二篇"));

    const result = await importMarkdownNotes("工作");

    expect(open).toHaveBeenCalledWith({
      multiple: true,
      directory: false,
      filters: [{ name: "Markdown", extensions: ["md"] }],
    });
    expect(invoke).toHaveBeenNthCalledWith(1, "notes_import_markdown", {
      path: "D:\\notes\\外部笔记.md",
      category: "工作",
    });
    expect(invoke).toHaveBeenNthCalledWith(2, "notes_import_markdown", {
      path: "D:\\notes\\第二篇.md",
      category: "工作",
    });
    expect(result.notes.map((note) => note.id)).toEqual(["note-1", "note-2"]);
    expect(result.failures).toEqual([]);
  });

  test("returns an empty result when the file picker is cancelled", async () => {
    mockedOpen.mockResolvedValue(null);

    await expect(importMarkdownNotes()).resolves.toEqual({ notes: [], failures: [] });
    expect(invoke).not.toHaveBeenCalled();
  });

  test("keeps successful imports and reports the failed files", async () => {
    mockedOpen.mockResolvedValue(["D:\\notes\\外部笔记.md", "D:\\notes\\损坏.md"]);
    mockedInvoke
      .mockResolvedValueOnce(sampleNote("note-1", "外部笔记"))
      .mockRejectedValueOnce({ code: "io", message: "读取失败" });

    const result = await importMarkdownNotes("");

    expect(result.notes.map((note) => note.id)).toEqual(["note-1"]);
    expect(result.failures).toEqual([{ path: "D:\\notes\\损坏.md", message: "读取失败" }]);
  });

  test("exports a note to the selected markdown path", async () => {
    mockedSave.mockResolvedValue("D:\\exports\\读书笔记.md");
    mockedInvoke.mockResolvedValue(undefined);

    await expect(exportMarkdownNote({ id: "note-1", title: "读书笔记" })).resolves.toBe(true);

    expect(save).toHaveBeenCalledWith({
      defaultPath: "读书笔记.md",
      filters: [{ name: "Markdown", extensions: ["md"] }],
    });
    expect(invoke).toHaveBeenCalledWith("notes_export_markdown", {
      id: "note-1",
      path: "D:\\exports\\读书笔记.md",
    });
  });

  test("uses a safe markdown file name for export", async () => {
    mockedSave.mockResolvedValue(null);

    await exportMarkdownNote({ id: "note-1", title: "A/B:Test" });
    await exportMarkdownNote({ id: "note-2", title: "" });
    await exportMarkdownNote({ id: "note-3", title: `${"x".repeat(79)}😀` });

    expect(save).toHaveBeenNthCalledWith(1, {
      defaultPath: "A_B_Test.md",
      filters: [{ name: "Markdown", extensions: ["md"] }],
    });
    expect(save).toHaveBeenNthCalledWith(2, {
      defaultPath: "无标题笔记.md",
      filters: [{ name: "Markdown", extensions: ["md"] }],
    });
    expect(save).toHaveBeenNthCalledWith(3, {
      defaultPath: `${"x".repeat(79)}😀.md`,
      filters: [{ name: "Markdown", extensions: ["md"] }],
    });
    expect(invoke).not.toHaveBeenCalled();
  });
});
