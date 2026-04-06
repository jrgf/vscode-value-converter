import * as vscode from "vscode";
import { ValueConverterHoverProvider } from "./hoverProvider";
import { ValueConverterCodeLensProvider } from "./codeLensProvider";
import { ConversionPanel, createStatusBarItem, updateStatusBar } from "./selectionPanel";
import { convert, ConversionResult } from "./converter";
import { extractTokenAt } from "./tokenExtractor";

const ALL_LANGUAGES: vscode.DocumentSelector = { scheme: "file", language: "*" };

function debounce<T extends (...args: any[]) => void>(fn: T, ms: number): T {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return ((...args: unknown[]) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), ms);
  }) as T;
}

export function activate(context: vscode.ExtensionContext): void {
  const codeLensProvider = new ValueConverterCodeLensProvider();

  context.subscriptions.push(
    vscode.languages.registerHoverProvider(ALL_LANGUAGES, new ValueConverterHoverProvider()),
    vscode.languages.registerCodeLensProvider(ALL_LANGUAGES, codeLensProvider),
    vscode.workspace.onDidSaveTextDocument(() => codeLensProvider.refresh()),
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration("valueConverter")) codeLensProvider.refresh();
    })
  );

  const statusBar = createStatusBarItem();
  context.subscriptions.push(statusBar);

  let lastResult: ConversionResult | null = null;

  const handleSelectionChange = debounce((event: vscode.TextEditorSelectionChangeEvent) => {
    const editor = event.textEditor;
    const selection = editor.selection;

    let token: string | null = null;

    if (!selection.isEmpty) {
      token = editor.document.getText(selection).trim();
    } else {
      const extracted = extractTokenAt(editor.document, selection.active);
      token = extracted.token;
    }

    if (!token) {
      lastResult = null;
      updateStatusBar(statusBar, null);
      if (ConversionPanel.current) {
        ConversionPanel.current.update(null, "");
      }
      return;
    }

    const result = convert(token);
    lastResult = result;

    updateStatusBar(statusBar, result.kind !== "unknown" ? result : null);

    if (ConversionPanel.current) {
      ConversionPanel.current.update(result, token);
    }
  }, 80);

  context.subscriptions.push(
    vscode.window.onDidChangeTextEditorSelection(handleSelectionChange)
  );

  context.subscriptions.push(
    vscode.commands.registerCommand("valueConverter.openPanel", () => {
      const panel = ConversionPanel.createOrShow(context.extensionUri);
      if (lastResult) {
        panel.update(lastResult, lastResult.original);
      }
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand(
      "valueConverter.convertSelection",
      async (preloadedToken?: string, preloadedRange?: vscode.Range) => {
        const editor = vscode.window.activeTextEditor;
        if (!editor) return;

        let token: string;
        let range: vscode.Range;

        if (preloadedToken && preloadedRange) {
          token = preloadedToken;
          range = preloadedRange;
        } else {
          const selection = editor.selection;
          if (!selection.isEmpty) {
            token = editor.document.getText(selection);
            range = selection;
          } else {
            const extracted = extractTokenAt(editor.document, selection.active);
            if (!extracted.token || !extracted.range) {
              vscode.window.showWarningMessage(
                "Value Converter: Place the cursor over a number, hex, binary, or string."
              );
              return;
            }
            token = extracted.token;
            range = extracted.range;
          }
        }

        const result = convert(token.trim());

        if (result.kind === "unknown") {
          vscode.window.showWarningMessage(`Value Converter: Could not parse "${token}".`);
          return;
        }

        const items = buildQuickPickItems(result);
        if (items.length === 0) {
          vscode.window.showInformationMessage(`No alternative representations for "${token}".`);
          return;
        }

        const picked = await vscode.window.showQuickPick(items, {
          title: `Convert "${token}" (${result.kind})`,
          placeHolder: "Select a representation to replace in the editor",
          matchOnDescription: true,
        });

        if (!picked) return;

        await editor.edit((eb) => eb.replace(range, picked.detail!));
      }
    )
  );
}

export function deactivate(): void {}

interface ConvertQuickPickItem extends vscode.QuickPickItem {
  detail: string;
}

function buildQuickPickItems(result: ConversionResult): ConvertQuickPickItem[] {
  const items: ConvertQuickPickItem[] = [];

  const add = (label: string, value: string | null, isCurrent: boolean) => {
    if (!value) return;
    items.push({
      label,
      description: isCurrent ? "(current)" : undefined,
      detail: value,
    });
  };

  add("Decimal", result.decimal, result.kind === "decimal");
  add("Hexadecimal", result.hex, result.kind === "hex");
  add("Binary", result.binary, result.kind === "binary");
  add("ASCII / String", result.ascii, result.kind === "string");
  add("Float32 bits (hex)", result.float32Hex, false);

  return items;
}
