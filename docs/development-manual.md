# 開發人員手冊

本文件的閱讀對象是 `ollama-cli` 的開發人員與維護者。

開始修改 CLI 行為、API 對應、互動流程或發版流程前，請直接閱讀 `design/` 底下的設計文件。

## 必讀設計文件

實作前請依任務類型閱讀對應文件。

### 設計索引

[design/DESIGN.md](../design/DESIGN.md)

用途：

- AI Agent / 開發人員的設計索引
- 跨 command 的共通規則
- 技術選型與實作檢查點
- 需要細節時應導向 `DESIGN.commander.md` 與 `DESIGN.service.md`

### CLI 與 Commander 設計

[design/DESIGN.commander.md](../design/DESIGN.commander.md)

修改下列內容前必讀：

- command tree
- Commander 註冊方式
- argv rewrite
- instance alias 規則
- config command 行為
- help / option / argument 設計
- reserved command name

### Ollama REST API 對應

[design/DESIGN.service.md](../design/DESIGN.service.md)

修改下列內容前必讀：

- Ollama CLI 與 REST API 對應
- `/api/tags`、`/api/ps`、`/api/chat`、`/api/pull` 等呼叫方式
- streaming / blocking response 行為
- `run`、`pull`、`show`、`create`、`version` 等 service command 實作規則
- 錯誤處理與測試案例方向

## 專案目標

`ollama-cli` 是以 TypeScript 實作的 npm global CLI。

套件名稱：

```text
@developers-homelab/ollama-cli
```

目標：

- 使用 Ollama REST API 實作多 instance CLI
- 支援以 alias 操作不同 Ollama server
- 盡量維持原生 Ollama CLI 的使用體驗
- 支援正體中文、英文、日文 help 與主要訊息

## 技術使用

- `commander`：CLI command、argument、option、help parsing
- `@clack/core`、`@clack/prompts`：config、confirm、select 等表單式互動流程
- `ink`、`react`：`run` chat shell / TUI 輸入
- TypeScript：主要實作語言

注意：`run` chat shell 不是表單式 prompt，不應使用 `@clack/prompts` 實作。

## Source Layout

```text
src/
  main.ts              CLI process entry
  commands/            Commander command registration
  config/              config file and instance validation
  core/                argv rewrite, shared constants, errors, types
  i18n/                multilingual command/help strings
  ollama/              Ollama REST API client and API helpers
  ui/                  table formatters, Ink chat input, prompts, progress UI
```

## Config 與語系

正式使用的 config path：

```text
~/.ollama-cli/config.json
```

測試可以透過 `OLLAMA_CLI_CONFIG` 覆寫 config path。

語系支援：

- `zh-TW`
- `en`
- `ja`

語系解析與持久化規則請讀 [design/DESIGN.md](../design/DESIGN.md)。

## 開發指令

安裝依賴：

```bash
npm install
```

建置：

```bash
npm run build
```

測試：

```bash
npm test
```

本機連結：

```bash
npm link
```

## 測試要求

修改下列行為時，必須同步新增或更新測試：

- command parsing / alias
- config schema / persistence
- 多語 help 與主要輸出
- Ollama API request body
- destructive confirmation
- list / table rendering
- `run` 互動式會話
- `pull` streaming progress rendering
- `version` 輸出格式

完整測試：

```bash
npm test
```

## 本機 Smoke Test

建置後可用：

```bash
node bin/ollama-cli.js version
node bin/ollama-cli.js --help
```

若本機有 Ollama server：

```bash
node bin/ollama-cli.js config add localhost --url http://localhost:11434
node bin/ollama-cli.js localhost version
node bin/ollama-cli.js localhost ls
```

## 1.0.0 發版前檢查

本段只描述檢查流程，不代表可以直接 publish。

發版前請確認：

1. `package.json` 與 `package-lock.json` 版本一致。
2. `LICENSE` 存在且與 `package.json` 的 license 欄位一致。
3. 開發人員手冊導向 `design/` 文件。
4. `npm test` 通過。
5. `npm pack --dry-run --json` 檢查通過。
6. 發佈包應包含執行與 npm registry 說明所需內容：
   - `bin/`
   - `dist/`
   - `README.md`
   - `docs/readme/`
   - `LICENSE`
   - `package.json`
7. 發佈包不應包含：
   - `src/`
   - `test/`
   - `.workflow/`
   - `.codex/`
   - `design/`
   - `docs/development-manual.md`
   - local config
   - npm debug logs
8. 不要留下未預期的 `.tgz` 檔。

檢查指令：

```bash
npm test
npm pack --dry-run --json
```

## Publish

本文件不自動執行 publish。

確認發版後才執行：

```bash
npm publish --access public
```
