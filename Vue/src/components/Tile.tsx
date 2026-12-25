import chroma from "chroma-js";
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type HTMLAttributes,
  type ReactNode,
} from "react";
import { useTranslation } from "react-i18next";
import { DEFAULT_TILE_COLOR, normalizeTileColor } from "../features/settings/tileColor";
import { MarkdownPreview } from "../features/markdown/MarkdownPreview";

export interface TileProps extends Omit<
  HTMLAttributes<HTMLDivElement>,
  "color" | "content" | "title"
> {
  title?: string;
  content: string;
  color?: string;
  width?: number | string;
  rotation?: number;
  fontSize?: number;
  renderMarkdown?: boolean;
  opacity?: number;
  showActions?: boolean;
  onCopy?: () => void;
  onEdit?: () => void;
  onClose?: () => void;
  editable?: boolean;
  onContentChange?: (content: string) => void;
}

const MARK_SIZE = 8;
const MARK_OFFSET = 6;

const cornerPaths = [
  {
    pos: { top: MARK_OFFSET, left: MARK_OFFSET },
    d: `M0,${MARK_SIZE} L0,0 L${MARK_SIZE},0`,
  },
  {
    pos: { top: MARK_OFFSET, right: MARK_OFFSET },
    d: `M0,0 L${MARK_SIZE},0 L${MARK_SIZE},${MARK_SIZE}`,
  },
  {
    pos: { bottom: MARK_OFFSET, left: MARK_OFFSET },
    d: `M0,0 L0,${MARK_SIZE} L${MARK_SIZE},${MARK_SIZE}`,
  },
  {
    pos: { bottom: MARK_OFFSET, right: MARK_OFFSET },
    d: `M${MARK_SIZE},0 L${MARK_SIZE},${MARK_SIZE} L0,${MARK_SIZE}`,
  },
];

function CornerMarks({ color }: { color: string }) {
  return (
    <>
      {cornerPaths.map((mark, index) => (
        <svg
          key={index}
          className="absolute pointer-events-none"
          data-tile-corner-mark="true"
          style={mark.pos as CSSProperties}
          width={MARK_SIZE}
          height={MARK_SIZE}
          viewBox={`0 0 ${MARK_SIZE} ${MARK_SIZE}`}
        >
          <path
            d={mark.d}
            stroke={color}
            strokeWidth="0.8"
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      ))}
    </>
  );
}

interface TileActionButtonProps {
  label: string;
  color: string;
  onClick: () => void;
  children: ReactNode;
}

function TileActionButton({ label, color, onClick, children }: TileActionButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className="w-6 h-6 flex items-center justify-center rounded transition-colors cursor-pointer"
      style={{ color }}
    >
      {children}
    </button>
  );
}

function TileActionBar({
  color,
  onCopy,
  onEdit,
  onClose,
}: {
  color: string;
  onCopy?: () => void;
  onEdit?: () => void;
  onClose?: () => void;
}) {
  const { t } = useTranslation();
  const isLight = chroma(color).luminance() > 0.18;
  const btnColor = isLight ? "rgba(26,26,24,0.55)" : "rgba(255,255,255,0.6)";
  const btnHoverBg = isLight ? "rgba(26,26,24,0.08)" : "rgba(255,255,255,0.12)";
  const closeBtnColor = isLight ? "rgba(220,38,38,0.7)" : "rgba(248,113,113,0.8)";

  return (
    <div
      className="absolute top-2 right-2 z-10 flex items-center gap-0.5 opacity-0 group-hover/tile:opacity-100 transition-opacity duration-200"
      style={{ background: `${btnHoverBg}`, borderRadius: 6, padding: 2 }}
    >
      {onCopy && (
        <TileActionButton
          label={t("contextMenu.tile.copy", { defaultValue: "复制" })}
          color={btnColor}
          onClick={onCopy}
        >
          <svg
            width="12"
            height="12"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <rect x="9" y="9" width="13" height="13" rx="2" />
            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
          </svg>
        </TileActionButton>
      )}
      {onEdit && (
        <TileActionButton
          label={t("notepad.tooltip.openInEditor", { defaultValue: "在编辑器中打开" })}
          color={btnColor}
          onClick={onEdit}
        >
          <svg
            width="12"
            height="12"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
            <polyline points="15 3 21 3 21 9" />
            <line x1="10" y1="14" x2="21" y2="3" />
          </svg>
        </TileActionButton>
      )}
      {onClose && (
        <TileActionButton
          label={t("contextMenu.tile.close", { defaultValue: "取消钉屏" })}
          color={closeBtnColor}
          onClick={onClose}
        >
          <svg
            width="12"
            height="12"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
          >
            <path d="M18 6L6 18M6 6l12 12" />
          </svg>
        </TileActionButton>
      )}
    </div>
  );
}

// ------------------------------------------------------------------
// Todo tile: native, markdown-free interactive checklist
// ------------------------------------------------------------------

interface TodoItem {
  checked: boolean;
  text: string;
}

const TODO_LINE_RE = /^- \[([ xX])\] (.*)$/;

function parseTodoContent(content: string): TodoItem[] | null {
  const lines = content.split("\n");
  const items: TodoItem[] = [];
  for (const raw of lines) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const match = trimmed.match(TODO_LINE_RE);
    if (!match) return null;
    items.push({ checked: match[1].toLowerCase() === "x", text: match[2] });
  }
  return items.length > 0 ? items : null;
}

function stringifyTodoItems(items: TodoItem[]): string {
  return items.map((item) => `- [${item.checked ? "x" : " "}] ${item.text}`).join("\n");
}

function isTodoContent(content: string): boolean {
  const trimmed = content.trim();
  if (!trimmed) return false;
  const lines = trimmed.split("\n");
  return (
    lines.every((line) => !line.trim() || TODO_LINE_RE.test(line.trim())) &&
    lines.some((line) => TODO_LINE_RE.test(line.trim()))
  );
}

interface TodoTileContentProps {
  content: string;
  fontSize?: number;
  contentColor: string;
  onContentChange?: (content: string) => void;
}

function TodoTileContent({
  content,
  fontSize = 14,
  contentColor,
  onContentChange,
}: TodoTileContentProps) {
  const { t } = useTranslation();
  const [items, setItems] = useState<TodoItem[]>(() => parseTodoContent(content) ?? []);
  const [newText, setNewText] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const parsed = parseTodoContent(content);
    if (parsed) setItems(parsed);
  }, [content]);

  const updateItems = (next: TodoItem[]) => {
    setItems(next);
    onContentChange?.(stringifyTodoItems(next));
  };

  const toggleItem = (index: number) => {
    const next = items.map((item, i) => (i === index ? { ...item, checked: !item.checked } : item));
    updateItems(next);
  };

  const removeItem = (index: number) => {
    const next = items.filter((_, i) => i !== index);
    updateItems(next);
  };

  const handleAddKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && newText.trim()) {
      e.preventDefault();
      updateItems([...items, { checked: false, text: newText.trim() }]);
      setNewText("");
    }
  };

  const handleRowPointerDown = (e: React.PointerEvent, index: number) => {
    const target = e.target as HTMLElement;
    // Let delete button and checkbox handle themselves.
    if (target.closest("button") || target.closest('input[type="checkbox"]')) return;
    e.preventDefault();
    e.stopPropagation();
    toggleItem(index);
  };

  return (
    <div
      className="h-full flex flex-col font-body"
      style={{ fontSize: `${fontSize}px`, color: contentColor }}
      onMouseDown={(e) => e.stopPropagation()}
    >
      <ul className="flex-1 overflow-y-auto scrollbar-hidden space-y-1 pr-1">
        {items.map((item, index) => (
          <li
            key={index}
            className="flex items-start gap-2 group/todo leading-relaxed select-none"
            onPointerDown={(e) => handleRowPointerDown(e, index)}
          >
            <input
              type="checkbox"
              checked={item.checked}
              onChange={() => toggleItem(index)}
              className="mt-[0.28em] shrink-0 w-3.5 h-3.5 accent-bamboo cursor-pointer pointer-events-auto"
              onMouseDown={(e) => {
                e.stopPropagation();
              }}
              onClick={(e) => e.stopPropagation()}
            />
            <span
              className={`flex-1 break-words cursor-pointer ${item.checked ? "line-through opacity-45" : ""}`}
            >
              {item.text}
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                removeItem(index);
              }}
              onMouseDown={(e) => e.stopPropagation()}
              className="opacity-0 group-hover/todo:opacity-100 shrink-0 w-4 h-4 flex items-center justify-center rounded hover:bg-red-400/20 transition-all cursor-pointer pointer-events-auto"
              title={t("todo.remove", { defaultValue: "删除" })}
              style={{ color: contentColor }}
            >
              ×
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-2 flex items-center gap-1.5">
        <input
          ref={inputRef}
          type="text"
          value={newText}
          onChange={(e) => setNewText(e.target.value)}
          onKeyDown={handleAddKeyDown}
          placeholder={t("todo.addPlaceholder", { defaultValue: "添加待办…" })}
          className="flex-1 min-w-0 bg-transparent border-b border-current/20 outline-none placeholder:opacity-40 py-0.5 pointer-events-auto"
          style={{ color: contentColor }}
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
        />
      </div>
    </div>
  );
}

export function Tile({
  title,
  content,
  color = DEFAULT_TILE_COLOR,
  width = 260,
  rotation = 0,
  fontSize = 14,
  renderMarkdown = false,
  opacity = 1.0,
  showActions = false,
  onCopy,
  onEdit,
  onClose,
  editable = false,
  onContentChange,
  className = "",
  style,
  children,
  ...divProps
}: TileProps) {
  const { t } = useTranslation();
  const tileColor = normalizeTileColor(color);
  const isLightBg = chroma(tileColor).luminance() > 0.18;
  const mixTarget = isLightBg ? "#1a1a18" : "#ffffff";
  const borderColor = chroma.mix(tileColor, mixTarget, 0.18).alpha(0.55).css();
  const cornerColor = chroma.mix(tileColor, mixTarget, 0.3).alpha(0.26).css();
  const titleColor = chroma.mix(tileColor, mixTarget, 0.4).alpha(0.5).css();
  const contentColor = chroma.mix(tileColor, mixTarget, 0.65).alpha(0.85).css();
  const emptyColor = chroma.mix(tileColor, mixTarget, 0.25).alpha(0.4).css();
  const mergedStyle: CSSProperties = {
    width,
    backgroundColor: tileColor,
    borderColor,
    opacity,
    transition: "box-shadow 0.3s ease",
    ...(rotation ? { transform: `rotate(${rotation}deg)` } : {}),
    ...style,
  };

  const [isEditing, setIsEditing] = useState(false);
  const editAreaRef = useRef<HTMLTextAreaElement>(null);

  const handleDoubleClick = () => {
    if (editable && !isEditing) {
      setIsEditing(true);
    }
  };

  useEffect(() => {
    if (isEditing && editAreaRef.current) {
      editAreaRef.current.focus();
      editAreaRef.current.setSelectionRange(content.length, content.length);
    }
  }, [isEditing, content.length]);

  const showAsTodo = isTodoContent(content);

  return (
    <div
      {...divProps}
      className={`app-surface-frame group/tile relative border overflow-hidden select-none shadow-[0_1px_8px_rgba(26,26,24,0.04)] hover:shadow-[0_6px_24px_rgba(26,26,24,0.07)] ${className}`}
      style={mergedStyle}
      onDoubleClick={handleDoubleClick}
    >
      {isEditing ? (
        <textarea
          ref={editAreaRef}
          value={content}
          onChange={(e) => onContentChange?.(e.target.value)}
          onBlur={() => setIsEditing(false)}
          onKeyDown={(e) => {
            if (e.key === "Escape") setIsEditing(false);
          }}
          className="w-full h-full px-4 pt-4 pb-4 font-body leading-[1.8] bg-transparent resize-none"
          style={{ color: contentColor, fontSize: `${fontSize}px`, outline: "none" }}
        />
      ) : (
        <div className="px-4 pt-4 pb-4 h-full overflow-y-auto scrollbar-hidden">
          {title && (
            <div
              className="font-display tracking-wide mb-3 leading-snug"
              style={{ color: titleColor, fontSize: `${fontSize + 1}px` }}
            >
              {title}
            </div>
          )}
          {content ? (
            showAsTodo ? (
              <TodoTileContent
                content={content}
                fontSize={fontSize}
                contentColor={contentColor}
                onContentChange={onContentChange}
              />
            ) : renderMarkdown ? (
              <div style={{ color: contentColor }}>
                <MarkdownPreview content={content} fontSize={fontSize} />
              </div>
            ) : (
              <div
                className="leading-[1.8] whitespace-pre-wrap font-body"
                style={{ color: contentColor, fontSize: `${fontSize}px` }}
              >
                {content}
              </div>
            )
          ) : (
            <div
              className="font-body text-center py-6"
              style={{ color: emptyColor, fontSize: `${fontSize}px` }}
            >
              {t("tile.empty", { defaultValue: "空" })}
            </div>
          )}
        </div>
      )}

      {showActions && (onCopy || onEdit || onClose) && (
        <TileActionBar color={tileColor} onCopy={onCopy} onEdit={onEdit} onClose={onClose} />
      )}
      <CornerMarks color={cornerColor} />
      {children}
    </div>
  );
}
