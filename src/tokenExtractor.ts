import * as vscode from "vscode";

export interface TokenResult {
  token: string | null;
  range: vscode.Range | null;
}

export function extractTokenAt(
  document: vscode.TextDocument,
  position: vscode.Position
): TokenResult {
  const line = document.lineAt(position.line).text;
  const col = position.character;

  const patterns: RegExp[] = [
    /0b[01]+/gi,                        // binary literals
    /0x[0-9a-fA-F]+/g,                  // hex literals
    /-?\d+(\.\d+)?([eE][+-]?\d+)?/g,   // decimal / float / scientific
    /["'`][^"'`\n]*["'`]/g,             // quoted strings
  ];

  for (const pattern of patterns) {
    pattern.lastIndex = 0;
    let match: RegExpExecArray | null;

    while ((match = pattern.exec(line)) !== null) {
      const start = match.index;
      const end = start + match[0].length;

      if (col >= start && col <= end) {
        const range = new vscode.Range(
          new vscode.Position(position.line, start),
          new vscode.Position(position.line, end)
        );
        return { token: match[0], range };
      }
    }
  }

  const wordRange = document.getWordRangeAtPosition(position, /[^\s,;:()\[\]{}"'`]+/);
  if (!wordRange) return { token: null, range: null };

  const word = document.getText(wordRange);
  return { token: word, range: wordRange };
}

export interface LineToken {
  token: string;
  range: vscode.Range;
  line: number;
}

export function extractAllTokens(document: vscode.TextDocument): LineToken[] {
  const results: LineToken[] = [];

  const patterns: RegExp[] = [
    /0b[01]+/gi,
    /0x[0-9a-fA-F]+/g,
    /-?\b\d+(\.\d+)?([eE][+-]?\d+)?\b/g,
  ];

  for (let lineIdx = 0; lineIdx < document.lineCount; lineIdx++) {
    const lineText = document.lineAt(lineIdx).text;

    const trimmed = lineText.trimStart();
    if (trimmed.startsWith("//") || trimmed.startsWith("#") || trimmed.startsWith("*")) {
      continue;
    }

    const seen = new Set<string>();

    for (const pattern of patterns) {
      pattern.lastIndex = 0;
      let match: RegExpExecArray | null;

      while ((match = pattern.exec(lineText)) !== null) {
        const key = `${lineIdx}:${match.index}`;
        if (seen.has(key)) continue;
        seen.add(key);

        const range = new vscode.Range(
          new vscode.Position(lineIdx, match.index),
          new vscode.Position(lineIdx, match.index + match[0].length)
        );

        results.push({ token: match[0], range, line: lineIdx });
      }
    }
  }

  return results;
}
