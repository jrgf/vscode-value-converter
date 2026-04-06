# Value Converter — VSCode Extension

Convierte literales numéricos y de texto entre **decimal, hexadecimal, binario y ASCII** directamente en el editor.

---

## Características

### 🔍 Hover Tooltip
Coloca el cursor sobre cualquier literal y verás un panel con todas las representaciones:

```
| Format        | Value         |
|---------------|---------------|
| Decimal       | 42            | ◀
| Hexadecimal   | 0x2A          |
| Binary        | 0b101010      |
| ASCII / String| "* "          |
```

### ⚡ CodeLens
Encima de cada línea que contiene literales aparece una pista inline:

```
⇄ 0xFF  →  dec: 255  |  bin: 0b11111111  |  str: "ÿ"
const MAX = 0xFF;
```

### 🔄 Comando: Convert Selection
Abre un Quick Pick para **reemplazar** el token seleccionado con cualquier forma:

- Atajo sugerido: `Ctrl+Shift+V` / `Cmd+Shift+V`  
- O desde Command Palette: `Value Converter: Convert Selection`

---

## Formatos soportados

| Input | Ejemplo |
|-------|---------|
| Decimal | `255`, `-42`, `3.14` |
| Hexadecimal | `0xFF`, `0x1A3C` |
| Binario | `0b11001010` |
| String/ASCII | `"hello"`, `'A'` |

---

## Instalación (desarrollo)

```bash
# 1. Instalar dependencias
pnpm install

# 2. Compilar
npm run compile

# 3. Abrir en VSCode y presionar F5 para Extension Development Host
```

## Configuración

| Setting | Default | Descripción |
|---------|---------|-------------|
| `valueConverter.enableHover` | `true` | Mostrar tooltip de conversión al hacer hover |
| `valueConverter.enableCodeLens` | `true` | Mostrar hints de CodeLens inline |

---

## Ejemplos rápidos

```js
const a = 0b1010;    // hover → dec: 10, hex: 0xA
const b = 0xFF;      // hover → dec: 255, bin: 0b11111111, str: "ÿ"
const c = 65;        // hover → hex: 0x41, bin: 0b1000001, str: "A"
const d = "hello";   // hover → dec: 104 101 108 108 111, hex: 0x68 0x65…
```
