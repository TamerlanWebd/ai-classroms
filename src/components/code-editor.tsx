"use client";

import Editor from "@monaco-editor/react";

export function CodeEditor({
  value,
  onChange,
  language,
  height = 320,
  readOnly = false,
}: {
  value: string;
  onChange?: (v: string) => void;
  language: string;
  height?: number;
  readOnly?: boolean;
}) {
  // Map our labels to Monaco language ids.
  const monacoLang =
    { cpp: "cpp", csharp: "csharp" }[language] ?? language;

  return (
    <div className="overflow-hidden rounded-lg border border-gray-300">
      <Editor
        height={height}
        language={monacoLang}
        theme="vs-dark"
        value={value}
        onChange={(v) => onChange?.(v ?? "")}
        options={{
          readOnly,
          minimap: { enabled: false },
          fontSize: 13,
          scrollBeyondLastLine: false,
          automaticLayout: true,
          tabSize: 2,
        }}
      />
    </div>
  );
}
