import * as vscode from "vscode";
import { convert } from "./converter";
import { extractAllTokens } from "./tokenExtractor";

export class ValueConverterCodeLensProvider implements vscode.CodeLensProvider {
  private _onDidChangeCodeLenses = new vscode.EventEmitter<void>();
  readonly onDidChangeCodeLenses = this._onDidChangeCodeLenses.event;

  refresh(): void {
    this._onDidChangeCodeLenses.fire();
  }

  provideCodeLenses(document: vscode.TextDocument): vscode.CodeLens[] {
    const config = vscode.workspace.getConfiguration("valueConverter");
    if (!config.get<boolean>("enableCodeLens", true)) return [];

    const lenses: vscode.CodeLens[] = [];
    const tokens = extractAllTokens(document);

    const byLine = new Map<number, typeof tokens>();
    for (const t of tokens) {
      if (!byLine.has(t.line)) byLine.set(t.line, []);
      byLine.get(t.line)!.push(t);
    }

    for (const [, lineTokens] of byLine) {
      const first = lineTokens[0];
      const result = convert(first.token);
      if (result.kind === "unknown") continue;

      const parts: string[] = [];
      if (result.decimal && result.kind !== "decimal") parts.push(`dec: ${result.decimal}`);
      if (result.hex && result.kind !== "hex") parts.push(`hex: ${result.hex}`);
      if (result.binary && result.kind !== "binary") parts.push(`bin: ${result.binary}`);
      if (result.ascii && result.kind !== "string") parts.push(`str: ${result.ascii}`);

      if (parts.length === 0) continue;

      lenses.push(new vscode.CodeLens(first.range, {
        title: `${first.token} -> ${parts.join("  |  ")}`,
        command: "valueConverter.convertSelection",
        arguments: [first.token, first.range],
        tooltip: "Click to open full conversion panel",
      }));
    }

    return lenses;
  }
}
