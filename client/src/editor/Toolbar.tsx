/** Formatting buttons for the editor. Each button shows whether its format is active. */
import { useEditorState, type Editor } from "@tiptap/react";
import {
  Bold,
  Heading1,
  Heading2,
  Heading3,
  Italic,
  List,
  ListOrdered,
  Redo2,
  Underline,
  Undo2,
  type LucideIcon,
} from "lucide-react";

interface ToolbarAction {
  label: string;
  icon: LucideIcon;
  run: (editor: Editor) => void;
  isActive?: (editor: Editor) => boolean;
  isDisabled?: (editor: Editor) => boolean;
}

/** Builds the action for one heading level. */
const heading = (level: 1 | 2 | 3, icon: LucideIcon): ToolbarAction => ({
  label: `Heading ${level}`,
  icon,
  run: (editor) => editor.chain().focus().toggleHeading({ level }).run(),
  isActive: (editor) => editor.isActive("heading", { level }),
});

const ACTION_GROUPS: ToolbarAction[][] = [
  [
    {
      label: "Undo",
      icon: Undo2,
      run: (editor) => editor.chain().focus().undo().run(),
      isDisabled: (editor) => !editor.can().undo(),
    },
    {
      label: "Redo",
      icon: Redo2,
      run: (editor) => editor.chain().focus().redo().run(),
      isDisabled: (editor) => !editor.can().redo(),
    },
  ],
  [
    {
      label: "Bold",
      icon: Bold,
      run: (editor) => editor.chain().focus().toggleBold().run(),
      isActive: (editor) => editor.isActive("bold"),
    },
    {
      label: "Italic",
      icon: Italic,
      run: (editor) => editor.chain().focus().toggleItalic().run(),
      isActive: (editor) => editor.isActive("italic"),
    },
    {
      label: "Underline",
      icon: Underline,
      run: (editor) => editor.chain().focus().toggleUnderline().run(),
      isActive: (editor) => editor.isActive("underline"),
    },
  ],
  [heading(1, Heading1), heading(2, Heading2), heading(3, Heading3)],
  [
    {
      label: "Bulleted list",
      icon: List,
      run: (editor) => editor.chain().focus().toggleBulletList().run(),
      isActive: (editor) => editor.isActive("bulletList"),
    },
    {
      label: "Numbered list",
      icon: ListOrdered,
      run: (editor) => editor.chain().focus().toggleOrderedList().run(),
      isActive: (editor) => editor.isActive("orderedList"),
    },
  ],
];

export function Toolbar({ editor }: { editor: Editor }) {
  // Re-renders the toolbar only when a button's state changes, not on every keystroke.
  const buttonStates = useEditorState({
    editor,
    selector: ({ editor: current }) =>
      ACTION_GROUPS.flat().map((action) => ({
        active: action.isActive?.(current) ?? false,
        disabled: action.isDisabled?.(current) ?? false,
      })),
  });
  const actions = ACTION_GROUPS.flat();

  return (
    <div className="toolbar" role="toolbar" aria-label="Formatting">
      {ACTION_GROUPS.map((group) => (
        <div key={group[0].label} className="toolbar-group">
          {group.map((action) => {
            const { active, disabled } = buttonStates[actions.indexOf(action)];
            return (
              <button
                key={action.label}
                type="button"
                className="icon-button"
                title={action.label}
                aria-label={action.label}
                aria-pressed={action.isActive ? active : undefined}
                disabled={disabled}
                // Keeps the text selection, which a normal press would clear.
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => action.run(editor)}
              >
                <action.icon aria-hidden />
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}
