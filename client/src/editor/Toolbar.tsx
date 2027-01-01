/** Formatting controls for the editor. Each one shows the format at the cursor. */
import { useEditorState, type Editor } from "@tiptap/react";
import { Bold, Italic, List, ListOrdered, Redo2, Underline, Undo2, type LucideIcon } from "lucide-react";

interface ToolbarAction {
  label: string;
  shortcut: string;
  icon: LucideIcon;
  run: (editor: Editor) => void;
  isActive?: (editor: Editor) => boolean;
  isDisabled?: (editor: Editor) => boolean;
}

const HISTORY_ACTIONS: ToolbarAction[] = [
  {
    label: "Undo",
    shortcut: "Ctrl+Z",
    icon: Undo2,
    run: (editor) => editor.chain().focus().undo().run(),
    isDisabled: (editor) => !editor.can().undo(),
  },
  {
    label: "Redo",
    shortcut: "Ctrl+Y",
    icon: Redo2,
    run: (editor) => editor.chain().focus().redo().run(),
    isDisabled: (editor) => !editor.can().redo(),
  },
];

const TEXT_ACTIONS: ToolbarAction[] = [
  {
    label: "Bold",
    shortcut: "Ctrl+B",
    icon: Bold,
    run: (editor) => editor.chain().focus().toggleBold().run(),
    isActive: (editor) => editor.isActive("bold"),
  },
  {
    label: "Italic",
    shortcut: "Ctrl+I",
    icon: Italic,
    run: (editor) => editor.chain().focus().toggleItalic().run(),
    isActive: (editor) => editor.isActive("italic"),
  },
  {
    label: "Underline",
    shortcut: "Ctrl+U",
    icon: Underline,
    run: (editor) => editor.chain().focus().toggleUnderline().run(),
    isActive: (editor) => editor.isActive("underline"),
  },
];

const LIST_ACTIONS: ToolbarAction[] = [
  {
    label: "Bulleted list",
    shortcut: "Ctrl+Shift+8",
    icon: List,
    run: (editor) => editor.chain().focus().toggleBulletList().run(),
    isActive: (editor) => editor.isActive("bulletList"),
  },
  {
    label: "Numbered list",
    shortcut: "Ctrl+Shift+7",
    icon: ListOrdered,
    run: (editor) => editor.chain().focus().toggleOrderedList().run(),
    isActive: (editor) => editor.isActive("orderedList"),
  },
];

const HEADING_LEVELS = [1, 2, 3] as const;

export function Toolbar({ editor }: { editor: Editor }) {
  return (
    <div className="toolbar" role="toolbar" aria-label="Formatting">
      <ActionGroup editor={editor} actions={HISTORY_ACTIONS} />
      <ParagraphStyle editor={editor} />
      <ActionGroup editor={editor} actions={TEXT_ACTIONS} />
      <ActionGroup editor={editor} actions={LIST_ACTIONS} />
    </div>
  );
}

/** Menu that shows and sets the style of the current paragraph. */
function ParagraphStyle({ editor }: { editor: Editor }) {
  const currentLevel = useEditorState({
    editor,
    selector: ({ editor: current }) => HEADING_LEVELS.find((level) => current.isActive("heading", { level })),
  });

  /** An empty value means normal text. */
  function applyStyle(value: string) {
    const level = HEADING_LEVELS.find((candidate) => String(candidate) === value);
    const chain = editor.chain().focus();
    (level ? chain.setHeading({ level }) : chain.setParagraph()).run();
  }

  return (
    <div className="toolbar-group">
      <select
        aria-label="Paragraph style"
        title="Paragraph style (Ctrl+Alt+1 to 3 for headings)"
        value={currentLevel ?? ""}
        onChange={(event) => applyStyle(event.target.value)}
      >
        <option value="">Normal text</option>
        {HEADING_LEVELS.map((level) => (
          <option key={level} value={level}>
            Heading {level}
          </option>
        ))}
      </select>
    </div>
  );
}

/** A set of related buttons. */
function ActionGroup({ editor, actions }: { editor: Editor; actions: ToolbarAction[] }) {
  // Re-renders only when a button's state changes, not on every keystroke.
  const buttonStates = useEditorState({
    editor,
    selector: ({ editor: current }) =>
      actions.map((action) => ({
        isActive: action.isActive?.(current) ?? false,
        isDisabled: action.isDisabled?.(current) ?? false,
      })),
  });

  return (
    <div className="toolbar-group">
      {actions.map((action, index) => (
        <button
          key={action.label}
          type="button"
          className="icon-button"
          title={`${action.label} (${action.shortcut})`}
          aria-label={action.label}
          aria-pressed={action.isActive ? buttonStates[index].isActive : undefined}
          disabled={buttonStates[index].isDisabled}
          // Keeps the text selection, which a normal press would clear.
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => action.run(editor)}
        >
          <action.icon aria-hidden />
        </button>
      ))}
    </div>
  );
}
