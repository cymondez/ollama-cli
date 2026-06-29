# ollama-cli

[English](../../README.md) | [繁體中文](./README,zh-tw.md) | [日本語](./README.ja-JP.md)

`ollama-cli` 是支援多個 Ollama instance 的命令列工具。你可以先替不同 Ollama server 建立 alias，再用接近原生 Ollama CLI 的指令操作指定 instance。

## 安裝

```bash
npm install -g @developers-homelab/ollama-cli
```

需求：

- Node.js 20 或更新版本
- 至少一個可連線的 Ollama server

## 快速開始

```bash
ollama-cli config add localhost --url http://localhost:11434
ollama-cli localhost ls
ollama-cli localhost run llama3.2 --prompt "Hello"
```

第一個指令會建立名為 `localhost` 的 instance alias。之後的操作格式是：

```bash
ollama-cli <instance> <command>
```

## Instance 設定

設定檔儲存在：

```text
~/.ollama-cli/config.json
```

新增 instance：

```bash
ollama-cli config add localhost --url http://localhost:11434
```

修改既有 instance：

```bash
ollama-cli config modify localhost --url http://127.0.0.1:11434
ollama-cli config m localhost --url http://127.0.0.1:11434
```

列出 instance：

```bash
ollama-cli config ls
```

移除 instance：

```bash
ollama-cli config rm localhost
ollama-cli config rm localhost --force
```

未指定 `--force` 時，刪除類操作會進入確認流程。

## 語言

支援顯示語言：

- `en`
- `zh-TW`
- `ja`

設定語言：

```bash
ollama-cli config lang zh-TW
ollama-cli config lang en
ollama-cli config lang ja
```

也可以透過當次指令指定並保存：

```bash
ollama-cli --lang zh-TW --help
```

解析優先順序：

```text
--lang > OLLAMA_CLI_LANG > config.language > system locale > en
```

## 常用指令

列出模型：

```bash
ollama-cli localhost ls
```

顯示執行中的模型：

```bash
ollama-cli localhost ps
```

下載模型並顯示進度條：

```bash
ollama-cli localhost pull llama3.2
```

執行單次 prompt：

```bash
ollama-cli localhost run llama3.2 --prompt "Hello"
```

開啟互動式對話：

```bash
ollama-cli localhost run llama3.2
```

執行 generate：

```bash
ollama-cli localhost generate llama3.2 --prompt "寫一首俳句"
```

顯示模型資訊：

```bash
ollama-cli localhost show llama3.2
```

從 Modelfile 建立模型：

```bash
ollama-cli localhost create custom-llama --file Modelfile
```

複製、刪除、卸載模型：

```bash
ollama-cli localhost cp llama3.2 llama3.2-copy
ollama-cli localhost rm llama3.2
ollama-cli localhost stop llama3.2
```

顯示版本：

```bash
ollama-cli version
ollama-cli localhost version
```

產生 embeddings：

```bash
ollama-cli localhost embed nomic-embed-text --input "Hello world"
```

## 互動式對話

沒有指定 `--prompt` 時，`ollama-cli` 會開啟互動式對話：

```bash
ollama-cli localhost run llama3.2
```

會話內行為：

- `Ctrl+D` 或 `/bye` 離開。
- `Ctrl+C` 不會離開，只會顯示離開提示。
- `"""` 可開始與結束多行輸入。
- `/path/to/file.jpg`、`.jpeg`、`.png`、`.webp` 可附加圖片到下一則訊息。

可用 `/` 指令：

```text
/?              顯示會話說明
/? shortcuts    顯示快捷鍵說明
/set            設定 session 變數
/show           顯示模型資訊
/load <model>   載入模型
/save <model>   將目前 session 儲存成模型
/clear          清除 session context
/bye            離開
```

## 輸出

多數 list 與 API 類指令支援 `--json`：

```bash
ollama-cli localhost ls --json
ollama-cli localhost ps --json
```

table 類指令在沒有資料時只會顯示 table header。可以用 `--no-header` 隱藏 header。

`version` 永遠只輸出版本號，不支援 `--json`。

## 疑難排解

如果找不到 instance，先列出已設定的 alias：

```bash
ollama-cli config ls
```

如果 `run` 指定的模型不存在，`ollama-cli` 會先嘗試 pull 該模型，再開始執行，行為比照原生 Ollama CLI。

如果 `pull` 沒有成功完成，指令會回報錯誤，不會安靜結束。

## 開發

開發者說明、source layout 與發版前檢查請見 [docs/development-manual.md](../development-manual.md)。
