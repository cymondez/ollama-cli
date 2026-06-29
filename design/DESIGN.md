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
| `@clack/core` | 表單式互動流程底層元件 |
| `@clack/prompts` | config / confirm / select 等表單式 prompt |
| `ink` + `react` | `run` chat shell / TUI input |

設計分工：

1. 一般 CLI 指令與 help 由 `commander` 負責。
2. config、confirm、select 等表單式互動流程使用 `@clack/core` 與 `@clack/prompts`。
3. `ollama-cli <instance> run [model]` 的 chat shell 是 shell/TUI，不是表單式 prompt；必須使用 Ink + React 管理輸入狀態。
4. 非互動式 command 必須仍可用於 script / CI，不應強制進入 prompt。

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

## 6. CLI UX 通則

以下規則若與細節文件未明確規範之處不同，實作時以本節為準。

### 6.1 多國語言

所有 command、argument、option、help after-text 與主要 CLI 訊息必須支援：

```txt
zh-TW
en
ja
```

語系選擇應可透過環境變數與 CLI option 控制，未知語系 fallback 到 `en`。

語系設定必須持久化到 config。使用者明確指定 `--lang <locale>` 時，CLI 應將該語系寫入 `~/.ollama-cli/config.json` 的 `language` 欄位；後續未指定 `--lang` 時，應讀取該設定。

正式設定入口：

```bash
ollama-cli config lang [locale]
ollama-cli config language [locale]
```

若缺少 locale，必須進入互動式語系選單。支援值僅限 `zh-TW`、`en`、`ja`。

語系解析優先順序：

1. 本次 CLI `--lang`
2. `OLLAMA_CLI_LANG`
3. config `language`
4. 系統 locale
5. `en`

### 6.2 Config 儲存位置

CLI 設定檔必須存於：

```txt
~/.ollama-cli
```

預設 config 檔案為：

```txt
~/.ollama-cli/config.json
```

測試可使用環境變數覆寫 config path，但正式使用不得把設定散落在其他目錄。

### 6.3 建立與修改行為

所有建立 / 修改 command 若缺少必要參數，必須進入互動式引導，不應直接失敗。

`config add` 標準格式：

```bash
ollama-cli config add [name] --url <url> [--ignore-test]
```

`config add` 只能新增 instance。若 name 已存在，必須回傳衝突錯誤，不得靜默覆寫既有設定。

`config modify` / `config m` 標準格式：

```bash
ollama-cli config modify [name] --url <url> [--ignore-test]
ollama-cli config m [name] --url <url> [--ignore-test]
```

`config modify` / `config m` 只能修改已存在的 instance。若 name 不存在，必須回傳明確錯誤。

不得使用 `-i` / `--interactive` 作為標準流程。互動式引導應由缺少必要參數自然觸發。

若未指定 `--ignore-test`，新增 / 修改 instance 前必須詢問是否測試 URL 連線。

URL 測試規則：

1. 測試結果應以 prompt description 呈現。
2. 若測試失敗，必須詢問是否退回 URL 輸入階段。
3. 退回 URL 輸入後，仍需再次詢問是否測試 URL。
4. 非互動式情境若要求測試且測試失敗，應回傳明確錯誤。

### 6.4 刪除行為

所有刪除 command 必須支援：

```bash
--force
```

若未設定 `--force`，必須進入互動式確認。

`config remove` / `config rm` 標準格式：

```bash
ollama-cli config remove [name] [--force]
ollama-cli config rm [name] [--force]
```

### 6.5 List 輸出

所有 list 類 command 在資料為空時，不顯示空狀態句子，只顯示 table header。

所有 list 類 command 必須支援：

```bash
--no-header
```

若資料為空且指定 `--no-header`，則不輸出任何 table 內容。

### 6.6 Run 互動式對話

`run` 的 model 必須是 optional positional argument：

```bash
ollama-cli <instance> run [model] [--prompt <prompt>] [--num_ctx <value>] [--keep_alive <value>]
```

若未指定 model，必須從該 instance 的 `/api/tags` 取得模型清單，進入互動式選單讓使用者選擇；選單必須提供自行輸入模型名稱的選項。

若指定的 model 不存在於該 instance，應比照原生 Ollama CLI 行為，先嘗試 pull 該 model，再執行 run。

若指定 `--prompt`，執行一次 `/api/chat`。

`run` 必須支援：

```txt
--num_ctx <value>
--keep_alive <value>
```

`--num_ctx` 可輸入純數字或 `k` / `kb` 簡寫；例如 `--num_ctx 8192` 等同 `--num_ctx 8k`，都應轉為：

```json
{
  "options": {
    "num_ctx": 8192
  }
}
```

`--keep_alive` 應直接放入 `/api/chat` request body 的 `keep_alive` 欄位。

若未指定 `--prompt`，行為應接近原生 `ollama run <model>`：

1. 先送出 `messages: []` 到 `/api/chat`，讓 Ollama server 載入模型。
2. 進入互動式對話輸入模式。
3. 每次使用者輸入後，以 `/api/chat` 送出目前 messages。
4. CLI 需保留 user / assistant messages 作為後續上下文。
5. 等待模型回應時，應在下一行顯示 `⠋ ` 這類旋轉等待游標。
6. Ctrl+C 不應終止會話，也不應送出訊息；使用者按下 Ctrl+C 時，應以 prompt description 顯示：`Use Ctrl + d or /bye to exit.`
7. Ctrl+D 才結束互動會話。
8. 支援 `/bye`、`/exit`、`/quit` 離開互動模式。

互動式對話輸入應支援多行輸入；Shift+Enter 不應直接送出訊息，而應插入換行。

輸入提示不應把 `>>>` 當成括號 placeholder 顯示，也不得把 `>>>` 放進使用者訊息內容。`>>>` 只是一個 prompt marker。多行輸入顯示應採用：

```txt
訊息
>>> 第一行
> 第二行
> 第三行
```

輸入內容開頭存在 `"""` 時，應進入多行訊息模式；進入後 Enter 只代表換行，不送出訊息。直到目前輸入行結尾存在 `"""` 時，該次 Enter 才送出整段訊息。開頭 / 結尾的 `"""` 只是 delimiter，不應成為送出的 prompt 內容。

檔案引用模式只允許官方 REST API 已確認支援的格式。`/path/to/file` 可引用 `.jpg`、`.jpeg`、`.png`、`.webp` image；CLI 應讀取檔案、轉成 base64，放入 `/api/chat` message 的 `images` 陣列。未經官方 API 確認支援的格式不得出現在 help 說明或功能實作中。

互動式會話中的 `/` 指令需比照原生 Ollama CLI 提供：

```txt
/set            Set session variables
/show           Show model information
/load <model>   Load a session or model
/save <model>   Save your current session
/clear          Clear session context
/bye            Exit
/?, /help       Help for a command
/? shortcuts    Help for keyboard shortcuts

Use """ to begin a multi-line message.
Use /path/to/file to include .jpg, .jpeg, .png, or .webp images.
```

會話指令通則：

1. `/?` 與 `/help` 顯示會話指令說明；`/? shortcuts` 顯示鍵盤快捷鍵說明。
2. `/set parameter <name> <value>` 應寫入本 session 後續 `/api/chat` request 的 `options`。
3. `/set system <message>` 應寫入本 session 的 system message。
4. `/set format json` 與 `/set noformat` 控制本 session 後續 `/api/chat` request 的 `format`。
5. `/set history` 與 `/set nohistory` 控制是否保留後續 user / assistant messages 作為上下文。
6. `/clear` 清除本 session 對話上下文，但保留 system message。
7. `/load <model>` 切換目前 session model；若模型不存在，先比照 `run` 行為嘗試 pull，再 preload。
8. `/save <model>` 將目前 session 以 Ollama create API 儲存為指定 model。
9. `/show` 應查詢目前 session model 的資訊；可支援 `info`、`license`、`modelfile`、`parameters`、`system`、`template`。

### 6.7 Instance Action 通則

`ollama-cli <instance> --help` 行為必須等同於：

```bash
ollama-cli --help
```

`ps` table header 必須比照原生 Ollama CLI：

```txt
NAME    ID    SIZE    PROCESSOR    CONTEXT    UNTIL
```

`ID` 欄位應顯示 digest / id 的前 12 碼；`PROCESSOR` 若 API 未直接提供，應依 `size_vram / size` 推算成 `100% GPU` 這類原生 CLI 風格；`UNTIL` 應優先顯示相對時間，例如 `13 minutes from now`。

`pull` 標準格式：

```bash
ollama-cli <instance> pull <model> [-q]
```

`pull` 預設顯示進度；只有指定 `-q` / `--quiet` 時才不顯示進度。

`pull` 的 streaming NDJSON 不得直接 pass-through 到 stdout。CLI 必須解析 progress event，以原生 Ollama CLI 風格顯示進度條；同一個 digest 的事件應更新同一個進度狀態，而不是重複輸出 JSON 行。狀態文字如 `pulling manifest`、`verifying sha256 digest`、`writing manifest`、`success` 應以一般文字顯示。

若 pull stream 收到 `error` event，必須回傳錯誤並以非 0 exit code 結束，不得忽略該 event。若 stream 結束時沒有收到 `success`，也必須視為 pull 未完成並回傳明確錯誤。

`show` 標準格式：

```bash
ollama-cli <instance> show [model]
```

若缺少 model，必須從該 instance 的 `/api/tags` 取得模型清單，進入互動式選單選擇。

`create` 必須比照原生 Ollama CLI：

```bash
ollama-cli <instance> create MODEL [flags]
```

支援 flags：

```txt
--draft-quantize <level>
--experimental
-f, --file <file>      預設 Modelfile
-q, --quantize <level>
```

`create` 不應把 `FROM`、`SYSTEM` 等 Modelfile 指令設計成 CLI options。CLI 必須讀取 Modelfile，解析官方 Modelfile 指令，轉成 Ollama create API body。

`version` 必須依情境分流：

```bash
ollama-cli version              # 顯示 ollama-cli package version
ollama-cli <instance> version   # 顯示該 instance 的 Ollama server version
```

---

## 7. 第一版實作範圍

第一版建議優先完成：

1. Config 管理：`config add [name] --url`、`config modify [name] --url` / `config m [name] --url`、`config list` / `config ls`、`config remove [name]` / `config rm [name]`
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

## 8. AI Agent 實作檢查點

實作前確認：

1. 已讀 `DESIGN.commander.md` 的 AI agent 實作要求。
2. 已讀 `DESIGN.service.md` 的 API 對應總表與實作優先順序。
3. npm package name 使用 `@developers-homelab/ollama-cli`。
4. CLI command parsing 使用 `commander`。
5. 表單式互動流程使用 `@clack/core` 與 `@clack/prompts`；`run` chat shell 使用 Ink + React，不得 fallback 成 `@clack/prompts` text prompt。
6. 沒有把 config instance 註冊成 Commander subcommand。
7. 每個 command 沒有重複宣告 `--instance` option。
8. command 透過 `command.optsWithGlobals()` 取得 instance。
9. top-level help 不會顯示 instance alias。
10. `config` command 不受 argv rewrite 影響。
11. Ollama 操作透過 REST API client 完成。
12. streaming API 不應被設計成只能 blocking response。
13. command/help 說明支援 `zh-TW`、`en`、`ja`。
14. 建立 / 修改 command 缺參數會進入互動式引導。
15. 刪除 command 未指定 `--force` 會互動式確認。
16. list 空資料僅顯示 table header，且支援 `--no-header`。
17. 測試覆蓋 help、rewrite、config、錯誤處理與至少 `ls` / `ps` API 對應。

---

## 9. 測試索引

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
11. help 可切換 `zh-TW`、`en`、`ja`。
12. `config add [name] --url --ignore-test` 可新增 instance，且拒絕同名衝突。
13. `config modify [name] --url --ignore-test` / `config m [name] --url --ignore-test` 可修改已存在 instance，且拒絕不存在的 name。
14. `config add` / `config modify` 缺參數會進入互動式引導。
15. `config remove [name]` 未指定 `--force` 會要求確認。
16. list 空資料只顯示 header，`--no-header` 可消除 header。

---

## 10. 後續擴充方向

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

## 11. 最終原則

`DESIGN.md` 只作為設計索引與實作導航。

AI Agent 若需要做具體決策，應回到：

```txt
DESIGN.commander.md
DESIGN.service.md
```

並以這兩份文件中的細節規格為準。
