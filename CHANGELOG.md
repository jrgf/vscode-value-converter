# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.2.0] — 2026-04-06

### Added
- Hover tooltip showing all representations (decimal, hex, binary, ASCII) for numeric and string literals
- CodeLens inline hints above lines containing literals
- `Convert Selection` command with Quick Pick to replace selected token with any format
- Support for decimal, hexadecimal (`0x`), binary (`0b`), and string/ASCII literals
- Configurable `valueConverter.enableHover` and `valueConverter.enableCodeLens` settings
