import * as vscode from "vscode";
import { convert, ConversionResult } from "./converter";

export function createStatusBarItem(): vscode.StatusBarItem {
  const item = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
  item.command = "valueConverter.openPanel";
  item.tooltip = "Click to open Value Converter panel";
  item.text = "$(symbol-numeric) Value Converter";
  item.show();
  return item;
}

export function updateStatusBar(item: vscode.StatusBarItem, result: ConversionResult | null): void {
  if (!result || result.kind === "unknown") {
    item.text = "$(symbol-numeric) Value Converter";
    item.backgroundColor = undefined;
    return;
  }

  const parts: string[] = [];
  if (result.decimal && result.kind !== "decimal") parts.push(`dec:${result.decimal}`);
  if (result.hex && result.kind !== "hex") parts.push(`hex:${result.hex}`);
  if (result.binary && result.kind !== "binary") {
    const bin = result.binary.replace("0b", "");
    parts.push(`bin:0b${bin.length > 12 ? bin.slice(0, 12) + "…" : bin}`);
  }
  if (result.ascii && result.kind !== "string") parts.push(`str:${result.ascii}`);

  item.text = parts.length > 0 ? `$(symbol-numeric) ${parts.join("  ")}` : "$(symbol-numeric) Value Converter";
}

export class ConversionPanel {
  static current: ConversionPanel | undefined;
  private readonly _panel: vscode.WebviewPanel;
  private _disposables: vscode.Disposable[] = [];

  static createOrShow(extensionUri: vscode.Uri): ConversionPanel {
    const column = vscode.ViewColumn.Beside;

    if (ConversionPanel.current) {
      ConversionPanel.current._panel.reveal(column);
      return ConversionPanel.current;
    }

    const panel = vscode.window.createWebviewPanel(
      "valueConverter",
      "Value Converter",
      column,
      {
        enableScripts: true,
        retainContextWhenHidden: true,
        localResourceRoots: [extensionUri],
      }
    );

    ConversionPanel.current = new ConversionPanel(panel);
    return ConversionPanel.current;
  }

  private constructor(panel: vscode.WebviewPanel) {
    this._panel = panel;
    this._panel.webview.html = this._getHtml();

    this._panel.onDidDispose(() => this.dispose(), null, this._disposables);
  }

  update(result: ConversionResult | null, selectedText: string): void {
    this._panel.webview.postMessage({ type: "update", result, selectedText });
  }

  dispose(): void {
    ConversionPanel.current = undefined;
    this._panel.dispose();
    this._disposables.forEach((d) => d.dispose());
    this._disposables = [];
  }

  private _getHtml(): string {
    return /* html */ `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Value Converter</title>
  <style>
    :root {
      --bg: var(--vscode-editor-background);
      --fg: var(--vscode-editor-foreground);
      --border: var(--vscode-panel-border, #333);
      --accent: var(--vscode-focusBorder, #007acc);
      --header-bg: var(--vscode-sideBarSectionHeader-background, #1e1e1e);
      --row-hover: var(--vscode-list-hoverBackground, #2a2d2e);
      --code-bg: var(--vscode-textCodeBlock-background, #1e1e1e);
      --tag-dec: #4ec9b0;
      --tag-hex: #ce9178;
      --tag-bin: #9cdcfe;
      --tag-str: #c586c0;
      --tag-f32: #dcdcaa;
      --tag-ieee: #569cd6;
      font-size: 13px;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }

    body {
      background: var(--bg);
      color: var(--fg);
      font-family: var(--vscode-font-family, 'Segoe UI', sans-serif);
      padding: 16px;
      line-height: 1.5;
    }

    #header {
      display: flex;
      align-items: center;
      gap: 10px;
      margin-bottom: 16px;
      padding-bottom: 12px;
      border-bottom: 1px solid var(--border);
    }
    #header h2 { font-size: 15px; font-weight: 600; }
    #header .badge {
      margin-left: auto;
      font-size: 11px;
      padding: 2px 8px;
      border-radius: 10px;
      background: var(--accent);
      color: white;
      opacity: 0.85;
    }

    #input-display {
      background: var(--code-bg);
      border: 1px solid var(--border);
      border-radius: 6px;
      padding: 10px 14px;
      margin-bottom: 16px;
      font-family: var(--vscode-editor-font-family, 'Consolas', monospace);
      font-size: 15px;
      display: flex;
      align-items: center;
      gap: 10px;
      min-height: 42px;
    }
    #input-display .kind-badge {
      font-size: 10px;
      padding: 2px 7px;
      border-radius: 4px;
      font-weight: 600;
      letter-spacing: 0.05em;
      text-transform: uppercase;
      flex-shrink: 0;
    }
    #input-display .value-text {
      word-break: break-all;
    }

    .kind-decimal { background: rgba(78,201,176,0.2); color: var(--tag-dec); }
    .kind-float   { background: rgba(220,220,170,0.2); color: var(--tag-f32); }
    .kind-hex     { background: rgba(206,145,120,0.2); color: var(--tag-hex); }
    .kind-binary  { background: rgba(156,220,254,0.2); color: var(--tag-bin); }
    .kind-string  { background: rgba(197,134,192,0.2); color: var(--tag-str); }
    .kind-unknown { background: rgba(128,128,128,0.2); color: #888; }

    #conversions { display: flex; flex-direction: column; gap: 6px; margin-bottom: 20px; }

    .row {
      display: grid;
      grid-template-columns: 110px 1fr auto;
      align-items: center;
      gap: 10px;
      padding: 9px 12px;
      border-radius: 6px;
      border: 1px solid var(--border);
      cursor: pointer;
      transition: background 0.12s, border-color 0.12s;
    }
    .row:hover { background: var(--row-hover); border-color: var(--accent); }
    .row.current { border-color: var(--accent); background: rgba(0,122,204,0.08); }

    .row-label {
      font-size: 11px;
      font-weight: 600;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      opacity: 0.7;
    }
    .row-value {
      font-family: var(--vscode-editor-font-family, 'Consolas', monospace);
      font-size: 13px;
      word-break: break-all;
    }
    .row-copy {
      font-size: 11px;
      opacity: 0;
      transition: opacity 0.1s;
      color: var(--accent);
      white-space: nowrap;
    }
    .row:hover .row-copy { opacity: 1; }

    .copy-hint {
      font-size: 11px;
      opacity: 0.5;
      margin-bottom: 14px;
    }

    /* IEEE 754 section */
    #ieee-section {
      margin-top: 6px;
      border: 1px solid var(--border);
      border-radius: 6px;
      overflow: hidden;
    }
    #ieee-section h3 {
      background: var(--header-bg);
      padding: 8px 12px;
      font-size: 12px;
      font-weight: 600;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      color: var(--tag-ieee);
      border-bottom: 1px solid var(--border);
    }
    #ieee-bits {
      padding: 12px;
      font-family: var(--vscode-editor-font-family, 'Consolas', monospace);
      font-size: 12px;
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
      align-items: center;
      border-bottom: 1px solid var(--border);
    }
    .bit-group {
      display: inline-flex;
      gap: 0;
    }
    .bit {
      width: 14px;
      height: 22px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 11px;
      border-radius: 2px;
      border: 1px solid transparent;
      transition: background 0.1s;
    }
    .bit.one { background: rgba(86,156,214,0.25); color: var(--tag-ieee); border-color: rgba(86,156,214,0.4); }
    .bit.zero { opacity: 0.5; }
    .bit-label {
      font-size: 10px;
      opacity: 0.6;
      letter-spacing: 0.04em;
      padding: 0 2px;
    }
    .bit-sep { width: 8px; }
    #ieee-table { padding: 10px 12px; }
    .ieee-row {
      display: grid;
      grid-template-columns: 90px 1fr 1fr;
      gap: 6px;
      padding: 4px 0;
      font-size: 12px;
    }
    .ieee-row .field { opacity: 0.7; }
    .ieee-row .bits { font-family: monospace; color: var(--tag-bin); }
    .ieee-row .val { color: var(--tag-f32); font-weight: 600; }

    #empty-state {
      text-align: center;
      opacity: 0.5;
      padding: 30px 10px;
      font-size: 13px;
    }

    .toast {
      position: fixed;
      bottom: 20px;
      right: 20px;
      background: var(--accent);
      color: white;
      padding: 7px 14px;
      border-radius: 5px;
      font-size: 12px;
      opacity: 0;
      transition: opacity 0.2s;
      pointer-events: none;
    }
    .toast.show { opacity: 1; }
  </style>
</head>
<body>
  <div id="header">
    <h2>Value Converter</h2>
    <span id="live-badge" class="badge">live</span>
  </div>

  <div id="input-display">
    <span class="kind-badge kind-unknown" id="kind-badge">—</span>
    <span class="value-text" id="input-text">Select a value in the editor…</span>
  </div>

  <div id="conversions"></div>

  <div id="ieee-section" style="display:none">
    <h3>IEEE 754 — Float32</h3>
    <div id="ieee-bits"></div>
    <div id="ieee-table"></div>
  </div>

  <div id="empty-state">
    Select a number, hex, binary, or string in the editor to see all conversions here.
  </div>

  <div id="toast" class="toast">Copied!</div>

  <script>
    const vscode = acquireVsCodeApi();

    const convDiv = document.getElementById('conversions');
    const ieeeSection = document.getElementById('ieee-section');
    const ieeeBits = document.getElementById('ieee-bits');
    const ieeeTable = document.getElementById('ieee-table');
    const emptyState = document.getElementById('empty-state');
    const kindBadge = document.getElementById('kind-badge');
    const inputText = document.getElementById('input-text');
    const toast = document.getElementById('toast');

    const LABELS = {
      decimal: 'Decimal',
      hex: 'Hexadecimal',
      binary: 'Binary',
      ascii: 'ASCII / String',
      float32Hex: 'Float32 (hex)',
    };
    const COLORS = {
      decimal: 'var(--tag-dec)',
      hex: 'var(--tag-hex)',
      binary: 'var(--tag-bin)',
      ascii: 'var(--tag-str)',
      float32Hex: 'var(--tag-f32)',
    };

    function copyText(text) {
      navigator.clipboard.writeText(text).catch(() => {});
      toast.classList.add('show');
      setTimeout(() => toast.classList.remove('show'), 1400);
    }

    function renderBit(b, colorClass) {
      const el = document.createElement('span');
      el.className = 'bit ' + (b === '1' ? 'one' : 'zero') + (colorClass ? ' ' + colorClass : '');
      el.textContent = b;
      return el;
    }

    function renderIEEE(ieee) {
      ieeeBits.innerHTML = '';
      ieeeTable.innerHTML = '';
      if (!ieee) { ieeeSection.style.display = 'none'; return; }

      if (ieee.isSpecial) {
        ieeeSection.style.display = 'block';
        ieeeBits.textContent = 'Special value: ' + ieee.specialName;
        return;
      }

      ieeeSection.style.display = 'block';

      // Bit visualization
      const label = (t) => { const s = document.createElement('span'); s.className = 'bit-label'; s.textContent = t; return s; };
      const sep = () => { const s = document.createElement('span'); s.className = 'bit-sep'; return s; };

      ieeeBits.appendChild(label('S'));
      ieeeBits.appendChild(renderBit(ieee.signBit, 'sign'));
      ieeeBits.appendChild(sep());
      ieeeBits.appendChild(label('Exp(8)'));
      const expGroup = document.createElement('span');
      expGroup.className = 'bit-group';
      ieee.exponentBits.split('').forEach(b => expGroup.appendChild(renderBit(b)));
      ieeeBits.appendChild(expGroup);
      ieeeBits.appendChild(sep());
      ieeeBits.appendChild(label('Mantissa(23)'));
      const mantGroup = document.createElement('span');
      mantGroup.className = 'bit-group';
      ieee.mantissaBits.split('').forEach(b => mantGroup.appendChild(renderBit(b)));
      ieeeBits.appendChild(mantGroup);

      // Table
      const rows = [
        ['Sign', ieee.signBit, ieee.sign === 0 ? '+' : '−'],
        ['Exponent', ieee.exponentBits, ieee.biasedExponent + ' − 127 = ' + ieee.actualExponent],
        ['Mantissa', ieee.mantissaBits.slice(0, 10) + '…', '1.mantissa'],
      ];
      rows.forEach(([field, bits, val]) => {
        const row = document.createElement('div');
        row.className = 'ieee-row';
        row.innerHTML = \`<span class="field">\${field}</span><span class="bits">\${bits}</span><span class="val">\${val}</span>\`;
        ieeeTable.appendChild(row);
      });
    }

    window.addEventListener('message', (event) => {
      const { type, result, selectedText } = event.data;
      if (type !== 'update') return;

      if (!result || result.kind === 'unknown') {
        emptyState.style.display = 'block';
        convDiv.innerHTML = '';
        ieeeSection.style.display = 'none';
        kindBadge.textContent = result ? result.kind : '—';
        kindBadge.className = 'kind-badge kind-unknown';
        inputText.textContent = selectedText || 'Select a value in the editor…';
        return;
      }

      emptyState.style.display = 'none';
      kindBadge.textContent = result.kind;
      kindBadge.className = 'kind-badge kind-' + result.kind;
      inputText.textContent = result.original;

      const fields = [
        ['decimal', result.decimal],
        ['hex', result.hex],
        ['binary', result.binary],
        ['ascii', result.ascii],
        ['float32Hex', result.float32Hex],
      ];

      convDiv.innerHTML = '';
      fields.forEach(([key, val]) => {
        if (!val) return;
        const isCurrent = (
          (key === 'decimal' && result.kind === 'decimal') ||
          (key === 'hex' && result.kind === 'hex') ||
          (key === 'binary' && result.kind === 'binary') ||
          (key === 'ascii' && result.kind === 'string')
        );
        const row = document.createElement('div');
        row.className = 'row' + (isCurrent ? ' current' : '');
        row.innerHTML = \`
          <span class="row-label" style="color:\${COLORS[key]}">\${LABELS[key]}</span>
          <span class="row-value">\${val}</span>
          <span class="row-copy">Copy</span>
        \`;
        row.addEventListener('click', () => copyText(val));
        convDiv.appendChild(row);
      });

      renderIEEE(result.ieee754);
    });
  </script>
</body>
</html>`;
  }
}
