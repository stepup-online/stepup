"use client";

import { useEffect, useRef, useState } from "react";

type RichTextEditorProps = {
  name: string;
  initialValue?: string;
  placeholder?: string;
  minHeight?: number;
};

const toolbarActions: Array<{ label: string; ariaLabel: string; command: string; value?: string }> = [
  { label: "B", ariaLabel: "Format text as bold", command: "bold" },
  { label: "I", ariaLabel: "Format text as italic", command: "italic" },
  { label: "H2", ariaLabel: "Format text as heading 2", command: "formatBlock", value: "<h2>" },
  { label: "H3", ariaLabel: "Format text as heading 3", command: "formatBlock", value: "<h3>" },
  { label: "• List", ariaLabel: "Insert bulleted list", command: "insertUnorderedList" },
  { label: "1. List", ariaLabel: "Insert numbered list", command: "insertOrderedList" },
  { label: "Code", ariaLabel: "Format text as code block", command: "formatBlock", value: "<pre>" }
];

export function RichTextEditor({
  name,
  initialValue = "",
  placeholder = "Start writing...",
  minHeight = 220
}: RichTextEditorProps) {
  const editorRef = useRef<HTMLDivElement | null>(null);
  const [value, setValue] = useState(initialValue);

  useEffect(() => {
    setValue(initialValue);
    if (editorRef.current && editorRef.current.innerHTML !== initialValue) {
      editorRef.current.innerHTML = initialValue;
    }
  }, [initialValue]);

  function runCommand(command: string, commandValue?: string) {
    editorRef.current?.focus();
    document.execCommand(command, false, commandValue);
    setValue(editorRef.current?.innerHTML ?? "");
  }

  return (
    <div className="rich-editor">
      <div className="rich-editor-toolbar">
        {toolbarActions.map((action) => (
          <button
            key={`${action.command}-${action.label}`}
            className="button button-secondary rich-editor-button"
            type="button"
            aria-label={action.ariaLabel}
            onClick={() => runCommand(action.command, action.value)}
          >
            {action.label}
          </button>
        ))}
      </div>
      <input type="hidden" name={name} value={value} />
      <div
        ref={editorRef}
        className="rich-editor-surface"
        contentEditable
        role="textbox"
        aria-multiline="true"
        aria-label={placeholder ?? "Rich text editor"}
        dangerouslySetInnerHTML={{ __html: initialValue }}
        data-placeholder={placeholder}
        onInput={(event) => setValue((event.target as HTMLDivElement).innerHTML)}
        style={{ minHeight }}
        suppressContentEditableWarning
      />
    </div>
  );
}
