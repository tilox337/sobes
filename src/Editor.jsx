import React, { useMemo, useRef } from "react";
import CodeMirror from "@uiw/react-codemirror";
import { oneDark } from "@codemirror/theme-one-dark";
import { javascript } from "@codemirror/lang-javascript";
import { cpp } from "@codemirror/lang-cpp";
import { java } from "@codemirror/lang-java";
import { sql } from "@codemirror/lang-sql";
export default function Editor({ language, value, onChange }) {
  const editor = useRef();
  const extensions = useMemo(
    () =>
      language === "cpp"
        ? [cpp()]
        : language === "java"
          ? [java()]
          : language === "sql"
            ? [sql()]
            : language === "text"
              ? []
              : [
                  javascript({
                    typescript: language === "typescript",
                    jsx: language === "jsx",
                  }),
                ],
    [language],
  );
  function insert(text) {
    const view = editor.current?.view;
    if (!view) return;
    if (text === "↹") {
      view.dispatch(view.state.replaceSelection("  "));
      view.focus();
      return;
    }
    const { from, to } = view.state.selection.main;
    const pair = {
      "{": "{}",
      "(": "()",
      "[": "[]",
      '"': '""',
      "'": "''",
      "`": "``",
    }[text];
    const selected = view.state.sliceDoc(from, to);
    const insertion = pair ? pair[0] + selected + pair[1] : text;
    view.dispatch({
      changes: { from, to, insert: insertion },
      selection: {
        anchor: from + (pair ? 1 + selected.length : insertion.length),
      },
    });
    view.focus();
  }
  return (
    <div className="code-editor">
      <div className="symbol-toolbar" aria-label="Символы для кода">
        {[
          "↹",
          "{",
          "}",
          "(",
          ")",
          "[",
          "]",
          '"',
          "'",
          "`",
          ";",
          ":",
          "=",
          "<",
          ">",
          "/",
        ].map((s) => (
          <button
            type="button"
            key={s}
            onPointerDown={(e) => e.preventDefault()}
            onClick={() => insert(s)}
            aria-label={`Вставить ${s}`}
          >
            {s}
          </button>
        ))}
      </div>
      <CodeMirror
        ref={editor}
        value={value}
        onChange={onChange}
        extensions={extensions}
        theme={oneDark}
        minHeight="290px"
        maxHeight="60vh"
        basicSetup={{
          lineNumbers: true,
          foldGutter: true,
          closeBrackets: true,
          autocompletion: true,
          highlightActiveLine: true,
          tabSize: 2,
        }}
        aria-label="Редактор решения"
      />
      <div className="editor-hint">
        Скобки и кавычки закрываются автоматически. Код сохраняется, но не
        запускается.
      </div>
    </div>
  );
}
