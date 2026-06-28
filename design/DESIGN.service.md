# Ollama CLI 與 REST API 對應設計文件

實作時請依照[Ollama官方文件](https://docs.ollama.com/api/chat)
此文件是ollama 原生cli與api的對應，實作時請依照 Design,commander.md 的設計原則。

## 1. 文件目的

本文件整理 Ollama 原生 CLI 指令中，哪些行為可以透過 Ollama REST API 實現，並提供 API Gateway、Web UI、遠端管理器或 CLI 相容層的設計依據。

本文件重點不是重新實作 `ollama` binary，而是定義：

1. 哪些 CLI 行為可以直接呼叫 REST API 完成。
2. 哪些 CLI 行為可以透過 REST API 間接完成。
3. 哪些 CLI 行為不應歸類為 REST API 可實現範圍。
4. 實作 API Gateway 時應採用的推薦端點與注意事項。

---

## 2. 基本假設

### 2.1 Ollama Server 已啟動

Ollama REST API 只有在 Ollama server 已啟動後才可使用。

原因是 `serve` 是啟動 API server 本身的本機程序指令，無法由尚未啟動的 API 自行完成。

---

## 3. 設計原則

### 3.1 新設計優先使用 `/api/chat`

`/api/chat` 應作為新設計的主要推理端點，尤其是以下場景：

* 對話式互動
* Chat UI
* Agent workflow
* 多輪上下文
* tool call / function call
* 多模態訊息
* 模型 preload / unload

### 3.2 `/api/generate` 仍可使用，但不應作為聊天主流程

`/api/generate` 目前仍是官方 API，可用於單次 prompt completion、raw prompt、template 控制等場景。

但不建議用 `/api/generate.context` 做對話記憶，因為 `context` 參數已被標記為 deprecated。

設計建議：

```txt
聊天 / Agent / 多輪對話    -> /api/chat
單次 prompt completion     -> /api/generate
舊式 generate context      -> 不使用
```

### 3.3 不應 shell out 到 `ollama` binary

API Gateway 或 Web UI 若要管理 Ollama，應優先使用 REST API，而不是執行：

```bash
ollama run ...
ollama pull ...
ollama ps ...
```

原因：

1. REST API 比 CLI stdout 更穩定。
2. 可直接處理 JSON。
3. 可保留 streaming。
4. 容易做權限控管、審計與任務佇列。
5. 較適合遠端管理與多使用者環境。

---

## 4. CLI 與 REST API 對應總表

| CLI 指令                      | REST API                                                   |   實現狀態 | 建議                      |
| ----------------------------- | ---------------------------------------------------------- | ---------: | ------------------------- |
| `ollama run <model>`          | `POST /api/chat`                                           | 可直接實現 | 推薦                      |
| `ollama run <model> <prompt>` | `POST /api/chat` 或 `POST /api/generate`                   | 可直接實現 | 新設計優先 `/api/chat`    |
| `ollama pull <model>`         | `POST /api/pull`                                           | 可直接實現 | 推薦                      |
| `ollama push <model>`         | `POST /api/push`                                           | 可直接實現 | 需要驗證                  |
| `ollama list` / `ollama ls`   | `GET /api/tags`                                            | 可直接實現 | 推薦                      |
| `ollama ps`                   | `GET /api/ps`                                              | 可直接實現 | 推薦                      |
| `ollama show <model>`         | `POST /api/show`                                           | 可直接實現 | 推薦                      |
| `ollama create <model>`       | `POST /api/create`                                         |     可實現 | 本機檔案匯入時要處理 blob |
| `ollama cp <src> <dst>`       | `POST /api/copy`                                           | 可直接實現 | 推薦                      |
| `ollama rm <model>`           | `DELETE /api/delete`                                       | 可直接實現 | 推薦                      |
| `ollama stop <model>`         | `POST /api/chat` 或 `POST /api/generate` + `keep_alive: 0` | 可間接實現 | 推薦用 `/api/chat`        |
| `ollama version`              | `GET /api/version`                                         |   部分對應 | 取得 server version       |
| `ollama serve`                | 無                                                         |     不支援 | 本機程序管理              |
| `ollama launch`               | 無                                                         |     不支援 | 外部整合啟動器            |
| `ollama signin`               | 無等價本機 REST API                                        | 不建議歸類 | 本機登入狀態管理          |
| `ollama signout`              | 無                                                         |     不支援 | 本機登入狀態管理          |

---

## 5. 可直接 API 化的 CLI 行為

---

## 5.1 `ollama run`

### CLI 行為

```bash
ollama run llama3.2
```

或：

```bash
ollama run llama3.2 "Hello"
```

### 推薦 API

```http
POST /api/chat
```

### Request 範例

```json
{
  "model": "llama3.2",
  "messages": [
    {
      "role": "user",
      "content": "Hello"
    }
  ],
  "stream": true
}
```

### Gateway 設計建議

若使用者輸入：

```bash
ollama run llama3.2 "Hello"
```

Gateway 可轉換為：

```json
{
  "model": "llama3.2",
  "messages": [
    {
      "role": "user",
      "content": "Hello"
    }
  ]
}
```

### 注意事項

`ollama run` 的互動式 CLI 體驗不會由 API 自動提供。

API 只能提供以下能力：

* 傳送訊息
* 接收回應
* 串流輸出
* 保留對話 messages
* 設定 options
* 設定 keep_alive
* 處理圖片輸入

互動式 readline、歷史紀錄、快捷鍵、終端控制，需要 Gateway 或前端自行實作。

---

## 5.2 `ollama run` 的單次 completion 模式

### 適用場景

如果需求不是聊天，而是單次 prompt completion，可使用：

```http
POST /api/generate
```

### Request 範例

```json
{
  "model": "llama3.2",
  "prompt": "Write a short haiku about containers.",
  "stream": false
}
```

### 設計建議

`/api/generate` 適合：

* raw prompt
* 單次 completion
* 自行控制 template
* 不需要 messages 結構的場景

不建議：

* 用於主要聊天流程
* 用 deprecated `context` 做多輪記憶
* 用它取代 `/api/chat` 的 agent workflow

---

## 5.3 Vision / 多模態輸入

### CLI 行為

```bash
ollama run llava "這張圖片裡有什麼？"
```

CLI 可以接收圖片路徑或互動式輸入。

### API 對應

```http
POST /api/chat
```

或：

```http
POST /api/generate
```

### `/api/chat` Request 範例

```json
{
  "model": "llava",
  "messages": [
    {
      "role": "user",
      "content": "這張圖片裡有什麼？",
      "images": [
        "<base64-image>"
      ]
    }
  ]
}
```

### 設計注意事項

REST API 不會幫忙讀取本機圖片檔案。

Gateway 必須自行完成：

1. 接收圖片檔案。
2. 轉成 base64。
3. 放入 `images` 陣列。
4. 呼叫 `/api/chat` 或 `/api/generate`。

---

## 5.4 `ollama pull`

### CLI 行為

```bash
ollama pull llama3.2
```

### API 對應

```http
POST /api/pull
```

### Request 範例

```json
{
  "model": "llama3.2",
  "stream": true
}
```

### Gateway 設計建議

`pull` 通常會回傳 streaming progress。

Gateway 應支援：

* NDJSON streaming pass-through
* 下載進度顯示
* digest 顯示
* 錯誤中斷處理
* 重試策略

### 權限注意事項

公開模型通常可直接 pull。

私有模型或 cloud model 可能需要驗證。

---

## 5.5 `ollama push`

### CLI 行為

```bash
ollama push my-model
```

### API 對應

```http
POST /api/push
```

### Request 範例

```json
{
  "model": "my-model",
  "stream": true}
```

### 設計注意事項

`push` 涉及發佈模型，通常需要驗證。

Gateway 若支援 push，必須考慮：

1. 使用者權限。
2. API key 或登入狀態。
3. 是否允許將本機模型發佈到外部 registry。
4. 審計紀錄。
5. 上傳進度串流。
6. 失敗後的重試與清理。

---

## 5.6 `ollama list` / `ollama ls`

### CLI 行為

```bash
ollama list
```

或：

```bash
ollama ls
```

### API 對應

```http
GET /api/tags
```

### Response 用途

可取得本機可用模型清單，例如：

* model name
* modified_at
* size
* digest
* details
* parameter_size
* quantization_level

### Gateway 對應設計

可設計為：

```http
GET /models
```

內部轉呼叫：

```http
GET /api/tags
```

### UI 顯示建議

建議顯示欄位：

| 欄位               | 說明        |
| ------------------ | ----------- |
| name               | 模型名稱    |
| size               | 模型大小    |
| parameter_size     | 參數規模    |
| quantization_level | 量化格式    |
| modified_at        | 更新時間    |
| digest             | 模型 digest |

---

## 5.7 `ollama ps`

### CLI 行為

```bash
ollama ps
```

### API 對應

```http
GET /api/ps
```

### Response 用途

可取得目前載入記憶體中的模型，例如：

* model name
* processor
* size
* size_vram
* expires_at
* context_length

### Gateway 設計建議

此端點適合用於：

* 顯示目前 GPU / VRAM 中的模型
* 判斷模型是否已載入
* 顯示 keep_alive 到期時間
* 實作模型 runtime dashboard
* 實作手動 unload 按鈕

---

## 5.8 `ollama show`

### CLI 行為

```bash
ollama show llama3.2
```

### API 對應

```http
POST /api/show
```

### Request 範例

```json
{
  "model": "llama3.2"
}
```

### Response 用途

可取得模型詳細資訊，例如：

* parameters
* license
* template
* details
* capabilities
* model_info
* quantization_level
* context_length
* family

### Gateway 設計建議

可設計為：

```http
GET /models/{model}/details
```

內部轉成：

```http
POST /api/show
```

---

## 5.9 `ollama create`

### CLI 行為

```bash
ollama create my-model -f Modelfile
```

### API 對應

```http
POST /api/create
```

### Request 範例

```json
{
  "model": "my-model",
  "from": "llama3.2",
  "system": "You are a helpful assistant.",
  "parameters": {
    "temperature": 0.7
  },
  "stream": true
}
```

### 設計注意事項

`create` 是 API 可實現，但複雜度比其他指令高。

原因是 `ollama create` 可能涉及：

1. 從既有模型建立。
2. 從 Modelfile 建立。
3. 從 GGUF 檔案建立。
4. 從 safetensors 建立。
5. 使用 adapter。
6. 上傳 blob。
7. 計算 SHA256 digest。
8. 串流建立進度。

### Gateway 設計建議

建議分成兩種模式。

#### 模式 A：從既有模型建立

此模式最簡單。

```json
{
  "model": "custom-llama",
  "from": "llama3.2",
  "system": "You are a coding assistant."
}
```

#### 模式 B：從本機檔案匯入

此模式需要 Gateway 額外處理：

1. 接收檔案。
2. 計算 digest。
3. 呼叫 blob upload API。
4. 建立模型。
5. 回報進度。

### 實作建議

第一階段可只支援：

```txt
FROM existing-model
SYSTEM
PARAMETER
TEMPLATE
LICENSE
MESSAGE
```

第二階段再支援：

```txt
FROM ./model.gguf
ADAPTER ./adapter.gguf
```

---

## 5.10 `ollama cp`

### CLI 行為

```bash
ollama cp llama3.2 llama3.2-backup
```

### API 對應

```http
POST /api/copy
```

### Request 範例

```json
{
  "source": "llama3.2",
  "destination": "llama3.2-backup"
}
```

### Gateway 設計建議

可設計為：

```http
POST /models/{source}/copy
```

Request：

```json
{
  "destination": "llama3.2-backup"
}
```

### 注意事項

需要檢查：

1. source 是否存在。
2. destination 是否已存在。
3. 使用者是否有建立模型權限。
4. 是否允許覆蓋。

---

## 5.11 `ollama rm`

### CLI 行為

```bash
ollama rm llama3.2
```

### API 對應

```http
DELETE /api/delete
```

### Request 範例

```json
{
  "model": "llama3.2"
}
```

### Gateway 設計建議

可設計為：

```http
DELETE /models/{model}
```

內部轉呼叫：

```http
DELETE /api/delete
```

### 注意事項

刪除模型屬於破壞性操作。

建議 Gateway 加上：

1. 權限控管。
2. 二次確認。
3. 審計紀錄。
4. 防止刪除系統預設模型。
5. 防止刪除正在使用中的模型。

---

## 5.12 `ollama stop`

### CLI 行為

```bash
ollama stop llama3.2
```

### API 對應

Ollama 沒有獨立的：

```http
POST /api/stop
```

但可以透過 `keep_alive: 0` 達成卸載模型。

### 推薦 API

```http
POST /api/chat
```

### Request 範例

```json
{
  "model": "llama3.2",
  "messages": [],
  "keep_alive": 0
}
```

### 也可使用

```http
POST /api/generate
```

Request：

```json
{
  "model": "llama3.2",
  "keep_alive": 0
}
```

### Gateway 設計建議

建議 Gateway 對外提供：

```http
POST /models/{model}/stop
```

內部轉成：

```json
{
  "model": "{model}",
  "messages": [],
  "keep_alive": 0
}
```

### 注意事項

`keep_alive: 0` 的語意是讓模型在請求後立即卸載。

如果模型正在處理其他請求，實際卸載行為仍可能受到 Ollama runtime 狀態影響。

---

## 5.13 模型 preload

雖然沒有完全等價的 CLI 指令，但和 `ollama run model ""` 類似，可以透過 API 預載模型。

### API

```http
POST /api/chat
```

### Request 範例

```json
{
  "model": "llama3.2",
  "messages": [],
  "keep_alive": -1
}
```

### 設計用途

可用於：

* 開機後預載常用模型
* 使用者登入後預熱模型
* 減少第一次請求延遲
* 固定模型常駐 VRAM

### Gateway 建議端點

```http
POST /models/{model}/preload
```

Request：

```json
{
  "keep_alive": -1
}
```

---

## 5.14 `ollama version`

### CLI 行為

```bash
ollama version
```

### API 對應

```http
GET /api/version
```

### Response 範例

```json
{
  "version": "0.12.6"
}
```

### 注意事項

API 回傳的是 Ollama server version。

如果 CLI binary 與 server 版本不同，API 無法代表 CLI binary 的實際版本。

Gateway 應標示為：

```txt
Ollama Server Version
```

而不是：

```txt
Ollama CLI Version
```

---

## 6. Embedding 對應設計

### CLI 行為

Ollama CLI 沒有像 `ollama embed` 一樣穩定作為主要子命令的設計，但 API 有正式 embedding endpoint。

### API

```http
POST /api/embed
```

### Request 範例

```json
{
  "model": "nomic-embed-text",
  "input": "Hello world"
}
```

### 設計建議

新設計應使用：

```txt
/api/embed
```

避免使用舊的：

```txt
/api/embeddings
```

### Gateway 建議端點

```http
POST /embeddings
```

Request：

```json
{
  "model": "nomic-embed-text",
  "input": [
    "first document",
    "second document"
  ]
}
```

---

## 7. 不建議 API 化或不屬於模型 REST API 的 CLI 指令

---

## 7.1 `ollama serve`

### CLI 行為

```bash
ollama serve
```

### API 狀態

不可用 REST API 實現。

### 原因

`serve` 是啟動 Ollama server 的程序管理指令。

REST API 必須在 server 已經啟動後才存在，因此無法用 REST API 啟動 REST API 本身。

### 替代方案

若 Gateway 需要管理 Ollama server 啟停，應使用系統層級方法：

```txt
systemd
supervisor
Docker API
Kubernetes API
Nomad
Portainer API
SSH remote command
Windows Service Manager
```

此功能應歸類為：

```txt
Host Runtime Management
```

不應歸類為：

```txt
Ollama Model API
```

---

## 7.2 `ollama launch`

### CLI 行為

```bash
ollama launch
```

或：

```bash
ollama launch vscode
ollama launch claude
ollama launch droid --config
```

### API 狀態

不應視為 Ollama REST API 可實現功能。

### 原因

`launch` 是外部應用程式整合啟動器，用於設定或啟動：

* VS Code
* Claude Code
* Codex
* Droid
* OpenCode
* 其他整合工具

這不是模型管理 API，也不是模型推理 API。

### Gateway 建議

若要支援此類功能，應另設模組：

```txt
Integration Launcher
```

不要混入：

```txt
Ollama API Gateway
```

---

## 7.3 `ollama signin`

### CLI 行為

```bash
ollama signin
```

### API 狀態

沒有等價的本機 REST API 指令。

### 原因

`signin` 是本機安裝環境的登入狀態管理。

它的用途是讓本機 Ollama 在需要 cloud access 時自動處理驗證。

### Gateway 設計建議

若 Gateway 需要支援 cloud model、private model 或 push，建議改用：

```txt
API key
Authorization Bearer token
Service account
Gateway managed secret
```

不要讓 Gateway 模擬 `ollama signin` 的互動式流程。

---

## 7.4 `ollama signout`

### CLI 行為

```bash
ollama signout
```

### API 狀態

不建議 API 化。

### 原因

這是清除本機登入狀態的 CLI 行為。

Gateway 應該管理自己的 token / secret，而不是依賴本機 CLI 登入狀態。

---

## 8. Gateway 對外 API 建議設計

以下為 API Gateway 可提供的高階 REST 介面。

### 8.1 模型清單

```http
GET /models
```

內部對應：

```http
GET /api/tags
```

---

### 8.2 模型詳細資訊

```http
GET /models/{model}
```

內部對應：

```http
POST /api/show
```

Request body：

```json
{
  "model": "{model}"
}
```

---

### 8.3 目前執行中的模型

```http
GET /runtime/models
```

內部對應：

```http
GET /api/ps
```

---

### 8.4 對話推理

```http
POST /chat
```

內部對應：

```http
POST /api/chat
```

Request：

```json
{
  "model": "llama3.2",
  "messages": [
    {
      "role": "user",
      "content": "Hello"
    }
  ],
  "stream": true
}
```

---

### 8.5 單次 completion

```http
POST /generate
```

內部對應：

```http
POST /api/generate
```

Request：

```json
{
  "model": "llama3.2",
  "prompt": "Hello",
  "stream": false
}
```

---

### 8.6 Embedding

```http
POST /embeddings
```

內部對應：

```http
POST /api/embed
```

Request：

```json
{
  "model": "nomic-embed-text",
  "input": [
    "first document",
    "second document"
  ]
}
```

---

### 8.7 下載模型

```http
POST /models/pull
```

內部對應：

```http
POST /api/pull
```

Request：

```json
{
  "model": "llama3.2",
  "stream": true
}
```

---

### 8.8 上傳模型

```http
POST /models/push
```

內部對應：

```http
POST /api/push
```

Request：

```json
{
  "model": "my-model",
  "stream": true
}
```

---

### 8.9 複製模型

```http
POST /models/{source}/copy
```

內部對應：

```http
POST /api/copy
```

Request：

```json
{
  "destination": "new-model-name"
}
```

---

### 8.10 刪除模型

```http
DELETE /models/{model}
```

內部對應：

```http
DELETE /api/delete
```

Request：

```json
{
  "model": "{model}"
}
```

---

### 8.11 預載模型

```http
POST /models/{model}/preload
```

內部對應：

```http
POST /api/chat
```

Request：

```json
{
  "model": "{model}",
  "messages": [],
  "keep_alive": -1
}
```

---

### 8.12 卸載模型

```http
POST /models/{model}/stop
```

內部對應：

```http
POST /api/chat
```

Request：

```json
{
  "model": "{model}",
  "messages": [],
  "keep_alive": 0
}
```

---

### 8.13 Ollama server version

```http
GET /runtime/version
```

內部對應：

```http
GET /api/version
```

---

## 9. Streaming 設計

Ollama 多數 API 支援 streaming。

Gateway 應保留 streaming 能力，不應全部轉成 blocking response。

### 9.1 支援的輸出模式

建議 Gateway 支援兩種模式：

```txt
stream: true
stream: false
```

### 9.2 stream: true

適合：

* Chat UI
* CLI 相容層
* WebSocket / SSE
* 長文本生成
* pull / push / create 進度顯示

### 9.3 stream: false

適合：

* 自動化腳本
* 批次任務
* 測試
* 短回應
* 需要一次取得完整 JSON 的場景

### 9.4 Gateway 轉發建議

若上游 Ollama 回傳 NDJSON，Gateway 應提供：

1. 原樣 NDJSON pass-through。
2. SSE 包裝模式。
3. WebSocket 包裝模式。
4. blocking JSON 聚合模式。

---

## 10. 錯誤處理設計

### 10.1 常見錯誤類型

| 類型                    | 說明                          |
| ----------------------- | ----------------------------- |
| model not found         | 模型不存在                    |
| model loading failed    | 模型載入失敗                  |
| insufficient memory     | 記憶體或 VRAM 不足            |
| context length exceeded | 上下文長度超過限制            |
| pull failed             | 模型下載失敗                  |
| push unauthorized       | 發佈模型未授權                |
| delete failed           | 刪除模型失敗                  |
| server overloaded       | Ollama queue 滿或 server 忙碌 |

### 10.2 Gateway 錯誤格式建議

```json
{
  "error": {
    "code": "MODEL_NOT_FOUND",
    "message": "model not found: llama3.2",
    "upstream": {
      "provider": "ollama",
      "status": 404
    }
  }
}
```

### 10.3 錯誤碼建議

| Gateway Error Code     | 對應情境                               |
| ---------------------- | -------------------------------------- |
| `MODEL_NOT_FOUND`      | 模型不存在                             |
| `MODEL_ALREADY_EXISTS` | 建立或複製模型時目標已存在             |
| `MODEL_IN_USE`         | 嘗試刪除正在使用中的模型               |
| `UPSTREAM_UNAVAILABLE` | Ollama server 無法連線                 |
| `UPSTREAM_TIMEOUT`     | Ollama 請求逾時                        |
| `INSUFFICIENT_MEMORY`  | 記憶體或 VRAM 不足                     |
| `AUTH_REQUIRED`        | push/private pull/cloud model 需要驗證 |
| `INVALID_REQUEST`      | Request 格式錯誤                       |

---

## 11. 權限設計建議

若 Gateway 提供多人使用，建議將 API 能力拆成權限。

### 11.1 權限分級

| 權限                  | 可操作內容              |
| --------------------- | ----------------------- |
| `ollama:chat`         | 使用 `/api/chat`        |
| `ollama:generate`     | 使用 `/api/generate`    |
| `ollama:embed`        | 使用 `/api/embed`       |
| `ollama:model:list`   | 查看模型清單            |
| `ollama:model:show`   | 查看模型詳細資訊        |
| `ollama:model:pull`   | 下載模型                |
| `ollama:model:push`   | 上傳模型                |
| `ollama:model:create` | 建立模型                |
| `ollama:model:copy`   | 複製模型                |
| `ollama:model:delete` | 刪除模型                |
| `ollama:model:stop`   | 卸載模型                |
| `ollama:runtime:read` | 查看 `/api/ps`、version |
| `ollama:admin`        | 全部權限                |

### 11.2 高風險操作

以下操作應列為高風險：

```txt
push
delete
create from uploaded blob
stop shared model
pull private model
cloud model usage
```

建議要求：

1. 管理員權限。
2. 審計紀錄。
3. 操作確認。
4. 配額限制。
5. rate limit。

---

## 12. 審計紀錄設計

建議 Gateway 對下列行為記錄 audit log：

| 行為             |   是否記錄 |
| ---------------- | ---------: |
| chat / generate  | 視公司政策 |
| embed            | 視公司政策 |
| pull             |         是 |
| push             |         是 |
| create           |         是 |
| copy             |         是 |
| delete           |         是 |
| stop             |         是 |
| preload          |         是 |
| show / list / ps |       可選 |

### 12.1 Audit Log 欄位建議

```json
{
  "timestamp": "2026-06-28T00:00:00+08:00",
  "user_id": "user-001",
  "action": "ollama.model.stop",
  "model": "llama3.2",
  "result": "success",
  "upstream": "http://localhost:11434",
  "request_id": "req-xxxx"
}
```

### 12.2 Prompt 是否記錄

若系統服務多人或公司內部使用，需特別定義 prompt log 政策。

建議分成：

```txt
metadata only
prompt hash only
full prompt log
no prompt log
```

預設建議：

```txt
metadata only
```

避免將敏感 prompt 長期保存。

---

## 13. CLI 相容層設計

若目標是做一個相容 `ollama` 常用指令的 wrapper，可設計如下。

### 13.1 指令對應

```txt
gateway run <model> [prompt]    -> POST /api/chat
gateway pull <model>            -> POST /api/pull
gateway push <model>            -> POST /api/push
gateway list                    -> GET /api/tags
gateway ls                      -> GET /api/tags
gateway ps                      -> GET /api/ps
gateway show <model>            -> POST /api/show
gateway create <model>          -> POST /api/create
gateway cp <src> <dst>          -> POST /api/copy
gateway rm <model>              -> DELETE /api/delete
gateway stop <model>            -> POST /api/chat + keep_alive: 0
gateway version                 -> GET /api/version
```

### 13.2 不實作的指令

```txt
gateway serve
gateway launch
gateway signin
gateway signout
```

原因：

```txt
serve   -> 程序管理，不是 Ollama model API
launch  -> 外部整合啟動器
signin  -> 本機登入流程
signout -> 本機登入狀態清除
```

---

## 14. 測試案例

### 14.1 list models

Request：

```http
GET /api/tags
```

預期：

```txt
回傳本機模型清單
```

---

### 14.2 show model

Request：

```http
POST /api/show
```

Body：

```json
{
  "model": "llama3.2"
}
```

預期：

```txt
回傳模型詳細資訊
```

---

### 14.3 chat

Request：

```http
POST /api/chat
```

Body：

```json
{
  "model": "llama3.2",
  "messages": [
    {
      "role": "user",
      "content": "Hello"
    }
  ],
  "stream": false
}
```

預期：

```txt
回傳 assistant message
```

---

### 14.4 generate

Request：

```http
POST /api/generate
```

Body：

```json
{
  "model": "llama3.2",
  "prompt": "Hello",
  "stream": false
}
```

預期：

```txt
回傳 response 字串
```

---

### 14.5 stop model

Request：

```http
POST /api/chat
```

Body：

```json
{
  "model": "llama3.2",
  "messages": [],
  "keep_alive": 0
}
```

預期：

```txt
模型從 runtime unload
```

驗證：

```http
GET /api/ps
```

預期：

```txt
該模型不再出現在 running models 清單中
```

---

### 14.6 preload model

Request：

```http
POST /api/chat
```

Body：

```json
{
  "model": "llama3.2",
  "messages": [],
  "keep_alive": -1
}
```

預期：

```txt
模型被載入並常駐記憶體
```

驗證：

```http
GET /api/ps
```

---

### 14.7 pull model

Request：

```http
POST /api/pull
```

Body：

```json
{
  "model": "llama3.2",
  "stream": true
}
```

預期：

```txt
回傳下載進度 stream
```

---

### 14.8 delete model

Request：

```http
DELETE /api/delete
```

Body：

```json
{
  "model": "llama3.2"
}
```

預期：

```txt
模型被刪除
```

驗證：

```http
GET /api/tags
```

---

## 15. 實作優先順序

### Phase 1：核心查詢與推理

```txt
GET  /api/tags
GET  /api/ps
POST /api/show
POST /api/chat
POST /api/generate
GET  /api/version
```

目標：

* 可以列模型
* 可以看 runtime
* 可以聊天
* 可以單次 completion
* 可以查版本

---

### Phase 2：模型生命週期管理

```txt
POST   /api/pull
POST   /api/copy
DELETE /api/delete
POST   /api/chat + keep_alive: 0
POST   /api/chat + keep_alive: -1
```

目標：

* 可以下載模型
* 可以複製模型
* 可以刪除模型
* 可以 preload
* 可以 unload

---

### Phase 3：模型建立與發佈

```txt
POST /api/create
POST /api/push
```

目標：

* 可以從既有模型建立新模型
* 可以發佈模型
* 可以支援進度 stream

---

### Phase 4：進階匯入

```txt
blob upload
GGUF import
adapter import
safetensors import
Modelfile parser
```

目標：

* 支援完整 `ollama create -f Modelfile`
* 支援使用者上傳模型檔
* 支援自動 digest 與 blob 管理

---

## 16. 最終結論

Ollama 原生 CLI 中，模型推理、模型清單、模型狀態、模型詳細資訊、下載、上傳、建立、複製、刪除、停止與版本查詢，大多可以透過 REST API 實現。

推薦核心對應如下：

```txt
ollama run      -> POST /api/chat
ollama pull     -> POST /api/pull
ollama push     -> POST /api/push
ollama list     -> GET  /api/tags
ollama ps       -> GET  /api/ps
ollama show     -> POST /api/show
ollama create   -> POST /api/create
ollama cp       -> POST /api/copy
ollama rm       -> DELETE /api/delete
ollama stop     -> POST /api/chat + keep_alive: 0
ollama version  -> GET /api/version
embedding       -> POST /api/embed
```

不建議歸類為 REST API 可實現的指令：

```txt
ollama serve
ollama launch
ollama signin
ollama signout
```

新設計應以 `/api/chat` 為主，`/api/generate` 僅作為單次 completion 或 raw prompt 的補充端點，不應再依賴 `/api/generate.context` 做對話記憶。
