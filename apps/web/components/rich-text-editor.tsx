"use client";

import { useEffect, useRef, useState } from "react";

type RichTextEditorProps = {
  name: string;
  initialValue?: string;
  placeholder?: string;
  minHeight?: number;
};

const toolbarActions: Array<{
  label: string;
  command: string;
  value?: string;
}> = [
  { label: "B", command: "bold" },
  { label: "I", command: "italic" },
  { label: "H2", command: "formatBlock", value: "<h2>" },
  { label: "H3", command: "formatBlock", value: "<h3>" },
  { label: "• List", command: "insertUnorderedList" },
  { label: "1. List", command: "insertOrderedList" },
  { label: "Code", command: "formatBlock", value: "<pre>" },
];

export function RichTextEditor({
  name,
  initialValue = "",
  placeholder = "Start writing...",
  minHeight = 220,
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
      <div
        className="rich-editor-toolbar"
        role="toolbar"
        aria-label="Text formatting"
      >
        {toolbarActions.map((action) => (
          <button
            key={`${action.command}-${action.label}`}
            className="button button-secondary rich-editor-button"
            type="button"
            onClick={() => runCommand(action.command, action.value)}
            aria-label={`Format as ${action.label}`}
            title={`Format as ${action.label}`}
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
        aria-label={placeholder || "Rich text editor"}
        dangerouslySetInnerHTML={{ __html: initialValue }}
        data-placeholder={placeholder}
        onInput={(event) =>
          setValue((event.target as HTMLDivElement).innerHTML)
        }
        style={{ minHeight }}
        suppressContentEditableWarning
      />
    </div>
  );
}
