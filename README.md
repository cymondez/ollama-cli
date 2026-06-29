# Ollama-cli

## 目的

使用ollama Rest-ful api實現對ollama多實體的cli工具

## 安裝

```bash
npm install -g @developers-homelab/ollama-cli
```

## 開發

```bash
npm install
npm test
```

主要實作使用 TypeScript，位於 `src/`。`dist/` 為 `tsc` 產物。

### Source layout

```txt
src/
  main.ts              # CLI process entry
  commands/            # Commander command registration
  config/              # config file and instance validation
  core/                # argv rewrite, shared constants, errors, types
  i18n/                # multilingual command/help strings
  ollama/              # Ollama REST API client
  ui/                  # table formatters and interactive prompts
```

## 使用

```bash
ollama-cli config add localhost --url http://localhost:11434 --ignore-test
ollama-cli localhost ls
ollama-cli localhost ps --json
ollama-cli localhost run llama3.2
ollama-cli localhost run llama3.2 --prompt "Hello"
ollama-cli localhost run llama3.2 --prompt "Hello" --num_ctx 8k --keep_alive 10m
ollama-cli localhost generate llama3.2 --prompt "Hello"
ollama-cli localhost show llama3.2 --json
ollama-cli localhost pull llama3.2
ollama-cli localhost push my-model
ollama-cli localhost create custom-llama --file Modelfile
ollama-cli localhost cp llama3.2 llama3.2-copy
ollama-cli localhost rm llama3.2 --force
ollama-cli localhost stop llama3.2 --force
ollama-cli localhost version
ollama-cli localhost embed nomic-embed-text --input "Hello world"
ollama-cli config rm localhost --force
ollama-cli --lang zh-TW config add --help
```

## 設計

實作索引請見 [design/DESIGN.md](design/DESIGN.md)。
