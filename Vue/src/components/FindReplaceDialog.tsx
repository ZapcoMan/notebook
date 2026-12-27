import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { useTranslation } from "react-i18next";

export interface FindMatchRange {
  start: number;
  end: number;
}

export function findMatchRanges(content: string, query: string): FindMatchRange[] {
  if (!query) return [];

  const ranges: FindMatchRange[] = [];
  let fromIndex = 0;
  while (fromIndex <= content.length) {
    const index = content.indexOf(query, fromIndex);
    if (index === -1) break;
    ranges.push({ start: index, end: index + query.length });
    fromIndex = index + query.length;
  }
  return ranges;
}

export function replaceAllMatches(
  content: string,
  query: string,
  replacement: string,
): { content: string; count: number } {
  const ranges = findMatchRanges(content, query);
  if (ranges.length === 0) return { content, count: 0 };

  let nextContent = "";
  let cursor = 0;
  for (const range of ranges) {
    nextContent += content.slice(cursor, range.start) + replacement;
    cursor = range.end;
  }
  nextContent += content.slice(cursor);
  return { content: nextContent, count: ranges.length };
}

export interface FindReplaceDialogProps {
  open: boolean;
  content: string;
  onChangeContent: (nextContent: string) => void;
  onClose: () => void;
  textareaRef?: RefObject<HTMLTextAreaElement | null>;
}

export function FindReplaceDialog({
  open,
  content,
  onChangeContent,
  onClose,
  textareaRef,
}: FindReplaceDialogProps) {
  const { t } = useTranslation();
  const [query, setQuery] = useState("");
  const [replacement, setReplacement] = useState("");
  const [activeIndex, setActiveIndex] = useState(-1);
  const [replacedCount, setReplacedCount] = useState<number | null>(null);
  const [pendingCursor, setPendingCursor] = useState<number | null>(null);
  const queryInputRef = useRef<HTMLInputElement>(null);

  const matches = useMemo(() => findMatchRanges(content, query), [content, query]);

  const showMatchInEditor = useCallback(
    (range: FindMatchRange) => {
      const textarea = textareaRef?.current;
      if (!textarea) return;

      textarea.setSelectionRange(range.start, range.end);
      const lineIndex = content.slice(0, range.start).split("\n").length - 1;
      const computedLineHeight = Number.parseFloat(
        window.getComputedStyle(textarea).lineHeight,
      );
      const lineHeight = Number.isFinite(computedLineHeight) ? computedLineHeight : 24;
      textarea.scrollTop = Math.max(0, lineIndex * lineHeight - textarea.clientHeight / 3);
    },
    [content, textareaRef],
  );

  useEffect(() => {
    if (!open) return;

    setActiveIndex(-1);
    setReplacedCount(null);
    setPendingCursor(null);

    const textarea = textareaRef?.current;
    if (textarea) {
      const selected = content.slice(textarea.selectionStart, textarea.selectionEnd);
      if (selected && !selected.includes("\n") && selected.trim()) {
        setQuery(selected);
      }
    }

    const timer = window.setTimeout(() => {
      queryInputRef.current?.focus();
      queryInputRef.current?.select();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    if (!open) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        onClose();
        return;
      }
      if (
        (event.ctrlKey || event.metaKey) &&
        !event.altKey &&
        event.key.toLowerCase() === "f"
      ) {
        event.preventDefault();
        event.stopPropagation();
        queryInputRef.current?.focus();
        queryInputRef.current?.select();
      }
    }

    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, [open, onClose]);

  const focusMatch = useCallback(
    (index: number) => {
      const range = matches[index];
      if (!range) return;
      setActiveIndex(index);
      showMatchInEditor(range);
    },
    [matches, showMatchInEditor],
  );

  const goToNextMatch = useCallback(() => {
    if (matches.length === 0) return;
    const nextIndex =
      activeIndex >= 0 && activeIndex < matches.length ? (activeIndex + 1) % matches.length : 0;
    focusMatch(nextIndex);
  }, [activeIndex, focusMatch, matches.length]);

  const goToPreviousMatch = useCallback(() => {
    if (matches.length === 0) return;
    const previousIndex =
      activeIndex > 0 && activeIndex < matches.length ? activeIndex - 1 : matches.length - 1;
    focusMatch(previousIndex);
  }, [activeIndex, focusMatch, matches.length]);

  const replaceCurrentMatch = useCallback(() => {
    if (matches.length === 0) return;
    if (activeIndex < 0 || activeIndex >= matches.length) {
      goToNextMatch();
      return;
    }

    const range = matches[activeIndex];
    const nextContent = content.slice(0, range.start) + replacement + content.slice(range.end);
    onChangeContent(nextContent);
    setReplacedCount(null);
    setPendingCursor(range.start + replacement.length);
  }, [activeIndex, content, goToNextMatch, matches, onChangeContent, replacement]);

  useEffect(() => {
    if (pendingCursor === null) return;

    const nextMatches = findMatchRanges(content, query);
    setPendingCursor(null);
    if (nextMatches.length === 0) {
      setActiveIndex(-1);
      return;
    }

    const nextIndex = nextMatches.findIndex((range) => range.start >= pendingCursor);
    const index = nextIndex === -1 ? 0 : nextIndex;
    setActiveIndex(index);
    showMatchInEditor(nextMatches[index]);
  }, [pendingCursor, content, query, showMatchInEditor]);

  const replaceAll = useCallback(() => {
    if (matches.length === 0) return;
    const result = replaceAllMatches(content, query, replacement);
    if (result.count === 0) return;

    onChangeContent(result.content);
    setActiveIndex(-1);
    setPendingCursor(null);
    setReplacedCount(result.count);
  }, [content, matches.length, onChangeContent, query, replacement]);

  if (!open) return null;

  let statusText = "";
  if (query) {
    if (matches.length === 0) {
      statusText = t("findReplace.noMatches", { defaultValue: "无匹配" });
    } else if (replacedCount !== null) {
      statusText = t("findReplace.replacedCount", {
        count: replacedCount,
        defaultValue: "已替换 {{count}} 处",
      });
    } else if (activeIndex >= 0 && activeIndex < matches.length) {
      statusText = t("findReplace.matchPosition", {
        current: activeIndex + 1,
        total: matches.length,
        defaultValue: "第 {{current}} / {{total}} 处",
      });
    } else {
      statusText = t("findReplace.matchCount", {
        count: matches.length,
        defaultValue: "共 {{count}} 处",
      });
    }
  }

  const canNavigate = query.length > 0 && matches.length > 0;
  const inputClassName =
    "flex-1 min-w-0 h-8 px-2.5 rounded-lg border border-paper-deep/50 bg-paper-warm/60 text-[12px] font-body text-ink placeholder:text-ink-ghost/60 outline-none focus:border-bamboo/40 focus:bg-cloud transition-colors";
  const secondaryButtonClassName =
    "h-7 px-2.5 rounded-lg text-[11px] font-body text-ink-soft bg-paper-warm/70 hover:bg-bamboo-mist/60 hover:text-bamboo border border-paper-deep/30 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-paper-warm/70 disabled:hover:text-ink-soft";
  const primaryButtonClassName =
    "h-7 px-2.5 rounded-lg text-[11px] font-body text-cloud bg-bamboo hover:bg-bamboo/90 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed";

  return (
    <div
      className="fixed inset-0 z-[10000] flex items-start justify-center bg-[rgba(26,26,24,0.12)] px-4 pt-[14vh]"
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t("findReplace.title", { defaultValue: "查找和替换" })}
        className="w-full max-w-[470px] rounded-xl border border-paper-deep/50 bg-cloud shadow-[0_16px_48px_rgba(26,26,24,0.18)] overflow-hidden animate-menu-enter"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 pt-3 pb-2">
          <span className="text-[13px] font-display font-medium text-ink">
            {t("findReplace.title", { defaultValue: "查找和替换" })}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("findReplace.close", { defaultValue: "关闭" })}
            title={t("findReplace.close", { defaultValue: "关闭" })}
            className="w-6 h-6 flex items-center justify-center rounded text-ink-ghost hover:text-ink-faint hover:bg-paper-warm transition-colors cursor-pointer"
          >
            <svg
              width="11"
              height="11"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
            >
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <form
          className="px-4 pb-4 space-y-2.5"
          onSubmit={(event) => {
            event.preventDefault();
            goToNextMatch();
          }}
        >
          <label className="flex items-center gap-2">
            <span className="w-[56px] shrink-0 text-[12px] text-ink-faint">
              {t("findReplace.findLabel", { defaultValue: "查找内容" })}
            </span>
            <input
              ref={queryInputRef}
              type="text"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setActiveIndex(-1);
                setReplacedCount(null);
              }}
              onKeyDown={(event) => {
                if (event.key !== "Enter") return;
                event.preventDefault();
                if (event.shiftKey) {
                  goToPreviousMatch();
                } else {
                  goToNextMatch();
                }
              }}
              placeholder={t("findReplace.findPlaceholder", { defaultValue: "输入要查找的文字" })}
              className={inputClassName}
            />
          </label>
          <label className="flex items-center gap-2">
            <span className="w-[56px] shrink-0 text-[12px] text-ink-faint">
              {t("findReplace.replaceLabel", { defaultValue: "替换为" })}
            </span>
            <input
              type="text"
              value={replacement}
              onChange={(event) => {
                setReplacement(event.target.value);
                setReplacedCount(null);
              }}
              onKeyDown={(event) => {
                if (event.key !== "Enter") return;
                event.preventDefault();
                replaceCurrentMatch();
              }}
              placeholder={t("findReplace.replacePlaceholder", {
                defaultValue: "输入替换后的文字",
              })}
              className={inputClassName}
            />
          </label>

          <div className="flex items-center justify-between gap-2 pt-1">
            <span className="min-w-0 truncate text-[11px] text-ink-ghost font-mono tabular-nums">
              {statusText}
            </span>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={goToPreviousMatch}
                disabled={!canNavigate}
                className={secondaryButtonClassName}
              >
                {t("findReplace.findPrevious", { defaultValue: "查找上一个" })}
              </button>
              <button
                type="submit"
                disabled={!canNavigate}
                className={primaryButtonClassName}
              >
                {t("findReplace.findNext", { defaultValue: "查找下一个" })}
              </button>
              <button
                type="button"
                onClick={replaceCurrentMatch}
                disabled={!canNavigate}
                className={secondaryButtonClassName}
              >
                {t("findReplace.replace", { defaultValue: "替换" })}
              </button>
              <button
                type="button"
                onClick={replaceAll}
                disabled={!canNavigate}
                className={secondaryButtonClassName}
              >
                {t("findReplace.replaceAll", { defaultValue: "全部替换" })}
              </button>
              <button
                type="button"
                onClick={onClose}
                className={secondaryButtonClassName}
              >
                {t("findReplace.close", { defaultValue: "关闭" })}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
