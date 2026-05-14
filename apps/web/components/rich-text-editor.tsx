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
  title: string;
  command: string;
  value?: string;
}> = [
  { label: "B", title: "Bold", command: "bold" },
  { label: "I", title: "Italic", command: "italic" },
  { label: "H2", title: "Heading 2", command: "formatBlock", value: "<h2>" },
  { label: "H3", title: "Heading 3", command: "formatBlock", value: "<h3>" },
  { label: "• List", title: "Bulleted List", command: "insertUnorderedList" },
  { label: "1. List", title: "Numbered List", command: "insertOrderedList" },
  {
    label: "Code",
    title: "Code Block",
    command: "formatBlock",
    value: "<pre>",
  },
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
        role="textbox"
        aria-multiline="true"
        aria-label={placeholder}
        contentEditable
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
