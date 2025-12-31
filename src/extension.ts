import * as vscode from "vscode";

export function activate(context: vscode.ExtensionContext) {
  console.log("[unicode-preview] activated");
  const decoType = vscode.window.createTextEditorDecorationType({
    after: {
      // 尽量使用“灰字”语义色，兼容浅色/深色主题
      color: new vscode.ThemeColor("editorCodeLens.foreground"),
      margin: "0 0 0 12px",
    },
    rangeBehavior: vscode.DecorationRangeBehavior.ClosedClosed,
  });

  let timer: NodeJS.Timeout | undefined;

  function scheduleUpdate(editor?: vscode.TextEditor) {
    if (!editor) {return;}
    if (timer) {clearTimeout(timer);}
    timer = setTimeout(() => updateDecorations(editor), 150);
  }

  function updateDecorations(editor: vscode.TextEditor) {
    const doc = editor.document;

    // 你可以按需限制语言：YAML/JSON/纯文本都可
    // if (!["yaml", "json", "plaintext"].includes(doc.languageId)) return;

    const decorations: vscode.DecorationOptions[] = [];
    const text = doc.getText();
    const lines = text.split(/\r?\n/);

    for (let lineNo = 0; lineNo < lines.length; lineNo++) {
      const line = lines[lineNo];

      // 匹配：key: "value" 或 key: 'value'
      // 允许 key 前有缩进；value 中允许出现转义字符
      // 允许键名包含中文等 Unicode 字母数字
      const m = line.match(/^\s*(?:-\s*)?([\p{L}\p{N}_]+)\s*:\s*(['"])(.*?)\2(?:\s+#.*)?\s*$/u);
      if (!m) {continue;}

      const rawValue = m[3];
      const decoded = decodeUnicodeEscapes(rawValue);

      // 如果解码后没有变化，就不显示（避免噪音）
      if (!decoded || decoded === rawValue) {continue;}

      // 行尾位置（用“最后一个字符”的位置作为range即可，after会显示在其后）
      const vscodeLine = doc.lineAt(lineNo);
      const endPos = vscodeLine.range.end;

      decorations.push({
        range: new vscode.Range(endPos, endPos),
        renderOptions: {
          after: {
            contentText: `  ⇢ ${decoded}`,
          },
        },
      });
    }

    editor.setDecorations(decoType, decorations);
  }

  /**
   * 将字符串中的 \uXXXX / \UXXXXXXXX / \xNN 转义还原为字符
   * 注意：输入是“文件里引号内的内容”，它可能包含 \\uXXXX（双反斜杠）
   */
  function decodeUnicodeEscapes(input: string): string {
    if (!input) {return input;}

    // 先处理双反斜杠：把 \\uXXXX 变成 \uXXXX，\\xNN 变成 \xNN 等
    // 但不要把所有 \\ 都吞掉，避免影响诸如 \\n 的语义；这里仅针对 u/U/x
    let s = input.replace(/\\\\([uUxX])/g, "\\$1");

    // 处理常见转义（可选）：\" \\' \\n \\t
    // 这里只做“显示用途”的最小还原
    s = s
      .replace(/\\"/g, '"')
      .replace(/\\'/g, "'")
      .replace(/\\n/g, "\n")
      .replace(/\\t/g, "\t")
      .replace(/\\\\/g, "\\");

    // 替换 \uXXXX
    s = s.replace(/\\u([0-9a-fA-F]{4})/g, (_, hex) =>
      String.fromCharCode(parseInt(hex, 16))
    );

    // 替换 \UXXXXXXXX（如果你的数据里可能出现）
    s = s.replace(/\\U([0-9a-fA-F]{8})/g, (_, hex) => {
      const cp = parseInt(hex, 16);
      try {
        return String.fromCodePoint(cp);
      } catch {
        return _;
      }
    });

    // 替换 \xNN
    s = s.replace(/\\x([0-9a-fA-F]{2})/g, (_, hex) =>
      String.fromCharCode(parseInt(hex, 16))
    );

    return s;
  }

  // 初次激活时，对当前编辑器生效
  if (vscode.window.activeTextEditor) {
    scheduleUpdate(vscode.window.activeTextEditor);
  }

  context.subscriptions.push(
    decoType,
    vscode.window.onDidChangeActiveTextEditor((ed) => scheduleUpdate(ed)),
    vscode.workspace.onDidOpenTextDocument(() => {
      if (vscode.window.activeTextEditor) {scheduleUpdate(vscode.window.activeTextEditor);}
    }),
    vscode.workspace.onDidChangeTextDocument((e) => {
      const ed = vscode.window.activeTextEditor;
      if (ed && e.document === ed.document) {scheduleUpdate(ed);}
    })
  );
}

export function deactivate() {}
