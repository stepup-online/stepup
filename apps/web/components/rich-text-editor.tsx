"use client";

import { useEffect, useRef, useState } from "react";

type RichTextEditorProps = {
  name: string;
  initialValue?: string;
  placeholder?: string;
  minHeight?: number;
};

const toolbarActions: Array<{ label: string; command: string; title: string; value?: string }> = [
  { label: "B", command: "bold", title: "Bold" },
  { label: "I", command: "italic", title: "Italic" },
  { label: "H2", command: "formatBlock", title: "Heading 2", value: "<h2>" },
  { label: "H3", command: "formatBlock", title: "Heading 3", value: "<h3>" },
  { label: "• List", command: "insertUnorderedList", title: "Bulleted List" },
  { label: "1. List", command: "insertOrderedList", title: "Numbered List" },
  { label: "Code", command: "formatBlock", title: "Code Block", value: "<pre>" }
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
            title={action.title}
            aria-label={action.title}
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
        dangerouslySetInnerHTML={{ __html: initialValue }}
        data-placeholder={placeholder}
        aria-label={placeholder}
        onInput={(event) => setValue((event.target as HTMLDivElement).innerHTML)}
        style={{ minHeight }}
        suppressContentEditableWarning
      />
    </div>
  );
}
