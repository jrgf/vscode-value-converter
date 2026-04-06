/**
 * hoverProvider.ts
 * Shows a conversion table when the user hovers over a numeric/hex/binary/string literal.
 */

import * as vscode from "vscode";
import { convert, toMarkdown } from "./converter";
import { extractTokenAt } from "./tokenExtractor";

export class ValueConverterHoverProvider implements vscode.HoverProvider {
  provideHover(
    document: vscode.TextDocument,
    position: vscode.Position
  ): vscode.ProviderResult<vscode.Hover> {
    const config = vscode.workspace.getConfiguration("valueConverter");
    if (!config.get<boolean>("enableHover", true)) return null;

    const { token, range } = extractTokenAt(document, position);
    if (!token) return null;

    const result = convert(token);
    if (result.kind === "unknown") return null;

    const md = new vscode.MarkdownString(toMarkdown(result));
    md.isTrusted = true;
    md.supportHtml = true;
    return new vscode.Hover(md, range ?? undefined);
  }
}
