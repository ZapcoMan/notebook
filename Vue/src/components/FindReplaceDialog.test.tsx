import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { FindReplaceDialog, findMatchRanges, replaceAllMatches } from "./FindReplaceDialog";

describe("find and replace helpers", () => {
  test("finds every non-overlapping match in order", () => {
    expect(findMatchRanges("abc abc ABC", "abc")).toEqual([
      { start: 0, end: 3 },
      { start: 4, end: 7 },
    ]);
    expect(findMatchRanges("abc", "")).toEqual([]);
    expect(findMatchRanges("abc", "zzz")).toEqual([]);
    expect(findMatchRanges("aaaa", "aa")).toEqual([
      { start: 0, end: 2 },
      { start: 2, end: 4 },
    ]);
  });

  test("replaces all occurrences without altering other text", () => {
    expect(replaceAllMatches("foo bar foo", "foo", "baz")).toEqual({
      content: "baz bar baz",
      count: 2,
    });
    expect(replaceAllMatches("foo", "foo", "")).toEqual({ content: "", count: 1 });
    expect(replaceAllMatches("foo", "missing", "x")).toEqual({ content: "foo", count: 0 });
  });
});

describe("FindReplaceDialog", () => {
  test("renders the basic find and replace controls when open", () => {
    const markup = renderToStaticMarkup(
      <FindReplaceDialog
        open
        content="第一段 关键词"
        onChangeContent={() => undefined}
        onClose={() => undefined}
      />,
    );

    expect(markup).toContain('role="dialog"');
    expect(markup).toContain("查找和替换");
    expect(markup).toContain("查找内容");
    expect(markup).toContain("替换为");
    expect(markup).toContain("查找下一个");
    expect(markup).toContain("查找上一个");
    expect(markup).toContain("全部替换");
    expect(markup).toContain("关闭");
  });

  test("renders nothing while closed", () => {
    const markup = renderToStaticMarkup(
      <FindReplaceDialog
        open={false}
        content=""
        onChangeContent={() => undefined}
        onClose={() => undefined}
      />,
    );

    expect(markup).toBe("");
  });
});
