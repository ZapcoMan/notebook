import { useCallback, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import { openUrl } from "@tauri-apps/plugin-opener";
import type { Components } from "react-markdown";
import "katex/dist/katex.min.css";

function CodeBlock({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(() => {
    const text = extractText(children);
    void navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  }, [children]);

  return (
    <pre className="my-3 px-4 py-3 rounded bg-paper-warm/80 overflow-x-auto relative group">
      <button
        type="button"
        onClick={handleCopy}
        className="absolute top-2 right-2 px-1.5 py-0.5 rounded text-[10px] font-mono bg-paper-deep/30 text-ink-ghost opacity-0 group-hover:opacity-100 hover:bg-paper-deep/50 hover:text-ink-soft transition-all cursor-pointer"
      >
        {copied
          ? t("markdown.copied", { defaultValue: "已复制" })
          : t("markdown.copy", { defaultValue: "复制" })}
      </button>
      {children}
    </pre>
  );
}

function extractText(node: React.ReactNode): string {
  if (typeof node === "string") return node;
  if (typeof node === "number") return String(node);
  if (node == null || typeof node === "boolean") return "";
  if (Array.isArray(node)) return node.map(extractText).join("");
  if (typeof node === "object" && "props" in node) {
    return extractText((node as React.ReactElement<{ children?: React.ReactNode }>).props.children);
  }
  return "";
}

/**
 * Toggle a GFM task checkbox line in markdown content.
 * Searches for a line matching the task text and flips [ ] <-> [x].
 */
function toggleTaskLine(content: string, taskText: string): string {
  const lines = content.split("\n");
  const normalizedText = taskText.trim();

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    // Match common task list patterns: - [ ], - [x], * [ ], * [x]
    const unchecked = trimmed.match(/^[-*]\s+\[ \]\s+(.+)$/);
    const checked = trimmed.match(/^[-*]\s+\[x\]\s+(.+)$/);

    const match = unchecked || checked;
    if (match && match[1].trim() === normalizedText) {
      if (unchecked) {
        lines[i] = lines[i].replace(/\[ \]/, "[x]");
      } else {
        lines[i] = lines[i].replace(/\[x\]/, "[ ]");
      }
      return lines.join("\n");
    }
  }

  return content;
}

export interface MarkdownPreviewProps {
  content: string;
  fontSize?: number;
  /** When true, GFM task checkboxes are clickable and trigger onCheckboxChange. */
  interactive?: boolean;
  /** Called with the updated content when a checkbox is toggled. Only used when interactive=true. */
  onCheckboxChange?: (newContent: string) => void;
}

const remarkPlugins = [remarkGfm, remarkMath];
const rehypePlugins = [rehypeKatex];

function useComponents(interactive: boolean, onToggle: (text: string) => void): Components {
  const contentRef = useRef<{ onToggle: (text: string) => void }>({ onToggle });
  contentRef.current = { onToggle };

  return {
    h1: ({ children }) => (
      <h1 className="text-[1.57em] font-display font-bold text-ink mt-6 mb-4 tracking-wide">
        {children}
      </h1>
    ),
    h2: ({ children }) => (
      <h2 className="text-[1.21em] font-display font-bold text-ink mt-7 mb-3 tracking-wide">
        {children}
      </h2>
    ),
    h3: ({ children }) => (
      <h3 className="text-[1.07em] font-display font-bold text-ink mt-5 mb-2 tracking-wide">
        {children}
      </h3>
    ),
    h4: ({ children }) => (
      <h4 className="text-[1em] font-display font-semibold text-ink mt-4 mb-2 tracking-wide">
        {children}
      </h4>
    ),
    p: ({ children }) => <p className="text-ink-soft leading-[1.9]">{children}</p>,
    strong: ({ children }) => <strong className="font-semibold text-ink">{children}</strong>,
    em: ({ children }) => <em className="italic text-bamboo-light">{children}</em>,
    blockquote: ({ children }) => (
      <blockquote className="border-l-2 border-bamboo/40 pl-4 my-3 text-ink-soft/80 italic leading-[1.9]">
        {children}
      </blockquote>
    ),
    ul: ({ children }) => (
      <ul className="ml-4 text-ink-soft leading-[1.9] list-disc list-outside marker:text-bamboo/40">
        {children}
      </ul>
    ),
    ol: ({ children }) => (
      <ol className="ml-4 text-ink-soft leading-[1.9] list-decimal list-outside marker:text-bamboo/50 marker:font-mono marker:text-[0.85em]">
        {children}
      </ol>
    ),
    li: ({ children }) => {
      // When interactive, find the checkbox text and add click handler on the <li>
      if (interactive) {
        return (
          <li
            className="text-ink-soft leading-[1.9] cursor-pointer group/task-li"
            onClick={(e) => {
              // Only toggle when clicking on the checkbox or the text next to it
              const target = e.target as HTMLElement;
              if (target.tagName === "INPUT" || target.closest("input")) return; // let onChange handle it
              // Find the text content (excluding the checkbox)
              const li = e.currentTarget;
              const checkbox = li.querySelector('input[type="checkbox"]');
              if (checkbox) {
                const label = (checkbox as HTMLInputElement).getAttribute("data-task-text") ?? "";
                if (label) contentRef.current.onToggle(label);
              }
            }}
          >
            {children}
          </li>
        );
      }
      return <li className="text-ink-soft leading-[1.9]">{children}</li>;
    },
    hr: () => (
      <hr className="my-6 border-none h-px bg-gradient-to-r from-transparent via-paper-deep to-transparent" />
    ),
    code: ({ className, children }) => {
      const isBlock = className?.startsWith("language-") || String(children).includes("\n");
      if (isBlock) {
        return (
          <code className="text-[0.85em] font-mono text-ink-soft leading-[1.8] whitespace-pre">
            {children}
          </code>
        );
      }
      return (
        <code className="px-1.5 py-0.5 text-[0.85em] font-mono bg-paper-warm rounded text-bamboo">
          {children}
        </code>
      );
    },
    pre: ({ children }) => <CodeBlock>{children}</CodeBlock>,
    a: ({ href, children }) => (
      <a
        href={href}
        onClick={(e) => {
          e.preventDefault();
          if (href) openUrl(href);
        }}
        className="text-bamboo hover:text-bamboo-light underline underline-offset-2 cursor-pointer"
      >
        {children}
      </a>
    ),
    table: ({ children }) => (
      <div className="my-3 overflow-x-auto">
        <table className="w-full text-[0.93em] border-collapse border border-paper-deep/50">
          {children}
        </table>
      </div>
    ),
    th: ({ children }) => (
      <th className="text-left px-3 py-1.5 border border-paper-deep/40 font-semibold text-ink text-[0.85em] bg-paper-warm/50">
        {children}
      </th>
    ),
    td: ({ children }) => (
      <td className="px-3 py-1.5 border border-paper-deep/35 text-ink-soft">{children}</td>
    ),
    input: ({ checked, children, ...props }) => {
      if (!interactive) {
        return <input {...props} checked={checked} disabled className="mr-1.5 accent-bamboo" />;
      }

      // Extract task text from the surrounding li node
      // react-markdown with remarkGfm renders task list as:
      //   <li><input checked={...} /> task text</li>
      // We need to get the task text to later find the source line.
      // The text follows the input as a sibling text node.
      const handleCheckboxRef = (el: HTMLInputElement | null) => {
        if (el) {
          const li = el.closest("li");
          if (li && !el.getAttribute("data-task-text")) {
            // Get the text after the checkbox input
            let text = "";
            for (const child of li.childNodes) {
              if (child.nodeType === Node.TEXT_NODE) {
                text += child.textContent ?? "";
              }
            }
            el.setAttribute("data-task-text", text.trim());
          }
        }
      };

      return (
        <input
          {...props}
          type="checkbox"
          checked={checked}
          ref={handleCheckboxRef}
          onChange={(e) => {
            const label = (e.target as HTMLInputElement).getAttribute("data-task-text") ?? "";
            if (label) contentRef.current.onToggle(label);
          }}
          className="mr-1.5 accent-bamboo cursor-pointer"
        />
      );
    },
  };
}

export function MarkdownPreview({
  content,
  fontSize = 14,
  interactive = false,
  onCheckboxChange,
}: MarkdownPreviewProps) {
  const { t } = useTranslation();

  const handleToggle = useCallback(
    (taskText: string) => {
      if (!onCheckboxChange) return;
      const updated = toggleTaskLine(content, taskText);
      if (updated !== content) {
        onCheckboxChange(updated);
      }
    },
    [content, onCheckboxChange],
  );

  const components = useComponents(interactive, handleToggle);

  return (
    <div className="font-body" style={{ fontSize: `${fontSize}px` }}>
      {content.trim() ? (
        <Markdown
          remarkPlugins={remarkPlugins}
          rehypePlugins={rehypePlugins}
          components={components}
        >
          {content}
        </Markdown>
      ) : (
        <p className="text-ink-ghost leading-[1.9]">
          {t("markdown.emptyHint", { defaultValue: "预览区会显示当前笔记内容" })}
        </p>
      )}
    </div>
  );
}
