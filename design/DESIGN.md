# ollama-cli 設計索引

## 1. 文件目的

本文件是 AI Agent 實作 `ollama-cli` 時的設計入口索引。

實作細節不在本文件展開；需要 CLI 解析、command 行為、API 對應、streaming、錯誤處理或測試案例時，請依下列文件為準：

| 文件 | 用途 |
| --- | --- |
| `DESIGN.commander.md` | CLI command tree、Commander 設計、argv rewrite、config command、instance alias 規則 |
| `DESIGN.service.md` | Ollama CLI 與 REST API 對應、service/API 呼叫策略、streaming、錯誤處理、實作階段 |

---

## 2. 實作總目標

`ollama-cli` 是一個多 Ollama instance CLI wrapper。

使用者介面目標：

```bash
ollama-cli <instance> <command> [options]
```

範例：

```bash
ollama-cli localhost ps
ollama-cli cloud ls --json
ollama-cli config list
```

AI Agent 實作時應同時滿足：

1. CLI 使用體驗接近原生 `ollama` 常用指令。
2. 可透過 config 管理多個 Ollama instance。
3. 實際模型與 runtime 操作優先呼叫 Ollama REST API。
4. Commander help 必須保持乾淨，不得把 instance alias 顯示成 command。

---

## 3. 技術使用內容

### 3.1 套件與發佈方式

CLI 以 npm global tool 方式實作與安裝。

套件名稱：

```txt
@developers-homelab/ollama-cli
```

預期安裝方式：

```bash
npm install -g @developers-homelab/ollama-cli
```

安裝後提供可執行指令：

```bash
ollama-cli
```

### 3.2 Git repository

原始碼 repository：

[cymondez/ollama-cli](https://github.com/cymondez/ollama-cli)

### 3.3 主要技術選型

| 套件 | 用途 |
| --- | --- |
| `commander` | CLI command、option、help、argument parsing |
| `@clack/core` | 互動式會話底層元件 |
| `@clack/prompts` | 互動式 prompt、confirm、select、spinner 等使用者互動 |

設計分工：

1. 一般 CLI 指令與 help 由 `commander` 負責。
2. 需要互動式會話的流程使用 `@clack/core` 與 `@clack/prompts`。
3. 非互動式 command 必須仍可用於 script / CI，不應強制進入 prompt。

---

## 4. 文件閱讀順序

### 4.1 先讀 CLI 架構

實作 CLI 入口、command 註冊、參數解析、config 管理前，先讀：

```txt
DESIGN.commander.md
```

重點章節：

1. 核心設計結論
2. argv rewrite 規格
3. Command 設計規格
4. Config command 規格
5. Error handling 規格
6. AI agent 實作要求
7. 測試案例

### 4.2 再讀服務/API 對應

實作 `ps`、`ls`、`run`、`pull`、`show`、`rm`、`stop` 等 Ollama 操作前，讀：

```txt
DESIGN.service.md
```

重點章節：

1. 設計原則
2. CLI 與 REST API 對應總表
3. 可直接 API 化的 CLI 行為
4. Streaming 設計
5. 錯誤處理設計
6. 實作優先順序

---

## 5. 核心設計決策摘要

### 5.1 CLI 解析方式

採用：

```txt
Commander + argv rewrite + hidden root global --instance option
```

使用者輸入：

```bash
ollama-cli localhost ps --json
```

內部改寫為：

```bash
ollama-cli --instance localhost ps --json
```

細節請讀 `DESIGN.commander.md`。

### 5.2 Commander command tree

Commander 只註冊真正的 command，例如：

```txt
ps
ls
config
```

不得將 `localhost`、`cloud` 這類 config instance alias 註冊成 Commander command。

### 5.3 Instance 來源

instance alias 由 config 管理。

預設 config 路徑：

```txt
~/.ollama-cli/config.json
```

config 格式、alias 命名規則、reserved names 請讀 `DESIGN.commander.md`。

### 5.4 Ollama 操作方式

模型查詢、推理、下載、刪除、停止等操作應優先呼叫 Ollama REST API，不應 shell out 到 `ollama` binary。

核心對應：

| CLI 行為 | Ollama REST API |
| --- | --- |
| `ls` / `list` | `GET /api/tags` |
| `ps` | `GET /api/ps` |
| `run` | `POST /api/chat` |
| `show` | `POST /api/show` |
| `pull` | `POST /api/pull` |
| `rm` | `DELETE /api/delete` |
| `stop` | `POST /api/chat` + `keep_alive: 0` |
| `version` | `GET /api/version` |

完整對應請讀 `DESIGN.service.md`。

---

## 6. 第一版實作範圍

第一版建議優先完成：

1. Config 管理：`config add`、`config list` / `config ls`、`config remove` / `config rm`
2. Instance argv rewrite：`<instance> <command>` 轉成 `--instance <instance> <command>`
3. 查詢型 command：`ls`、`ps`
4. 基礎 API client：依 instance URL 呼叫 Ollama REST API
5. `--json` 輸出模式
6. 明確錯誤訊息：missing instance、unknown instance、unknown command、invalid alias、reserved alias

第一版可先不實作：

1. default instance
2. shell completion
3. plugin system
4. auth/token 管理
5. 完整 `create` / blob upload
6. `serve`、`launch`、`signin`、`signout`

---

## 7. AI Agent 實作檢查點

實作前確認：

1. 已讀 `DESIGN.commander.md` 的 AI agent 實作要求。
2. 已讀 `DESIGN.service.md` 的 API 對應總表與實作優先順序。
3. npm package name 使用 `@developers-homelab/ollama-cli`。
4. CLI command parsing 使用 `commander`。
5. 互動式流程使用 `@clack/core` 與 `@clack/prompts`。
6. 沒有把 config instance 註冊成 Commander subcommand。
7. 每個 command 沒有重複宣告 `--instance` option。
8. command 透過 `command.optsWithGlobals()` 取得 instance。
9. top-level help 不會顯示 instance alias。
10. `config` command 不受 argv rewrite 影響。
11. Ollama 操作透過 REST API client 完成。
12. streaming API 不應被設計成只能 blocking response。
13. 測試覆蓋 help、rewrite、config、錯誤處理與至少 `ls` / `ps` API 對應。

---

## 8. 測試索引

CLI 解析與 config 測試請依：

```txt
DESIGN.commander.md
```

API 對應與服務層測試請依：

```txt
DESIGN.service.md
```

第一版最低測試集合：

1. `ollama-cli --help` 不顯示 instance alias。
2. `ollama-cli localhost ps` 會 rewrite 為 `--instance localhost ps`。
3. `ollama-cli localhost ps --json` 保留 command option。
4. `ollama-cli config list` 不會 rewrite。
5. `config add` 拒絕 invalid alias。
6. `config add` 拒絕 reserved alias。
7. unknown instance 有明確錯誤。
8. unknown command 有明確錯誤。
9. `ls` 對應 `GET /api/tags`。
10. `ps` 對應 `GET /api/ps`。

---

## 9. 後續擴充方向

後續擴充項目不在本文件展開。

CLI 擴充請優先讀 `DESIGN.commander.md`：

1. default instance
2. environment variable override
3. shell completion
4. command alias
5. command plugin system

Service/API 擴充請優先讀 `DESIGN.service.md`：

1. `run` / chat streaming
2. `pull` / `push`
3. `show` / `rm` / `stop`
4. `create`
5. embedding
6. auth、audit log、permission model

---

## 10. 最終原則

`DESIGN.md` 只作為設計索引與實作導航。

AI Agent 若需要做具體決策，應回到：

```txt
DESIGN.commander.md
DESIGN.service.md
```

並以這兩份文件中的細節規格為準。
