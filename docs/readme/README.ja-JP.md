# ollama-cli

[English](../../README.md) | [繁體中文](./README,zh-tw.md) | [日本語](./README.ja-JP.md)

`ollama-cli` は、複数の Ollama instance を扱うためのコマンドラインクライアントです。Ollama server に短い alias を付けて、指定した instance に対して Ollama 風のコマンドを実行できます。

## インストール

```bash
npm install -g @developers-homelab/ollama-cli
```

要件：

- Node.js 20 以上
- 接続可能な Ollama server

## クイックスタート

```bash
ollama-cli config add localhost --url http://localhost:11434
ollama-cli localhost ls
ollama-cli localhost run llama3.2 --prompt "Hello"
```

最初のコマンドは `localhost` という instance alias を作成します。その後は次の形式で操作します。

```bash
ollama-cli <instance> <command>
```

## Instance 設定

設定ファイルは次の場所に保存されます。

```text
~/.ollama-cli/config.json
```

instance を追加：

```bash
ollama-cli config add localhost --url http://localhost:11434
```

既存 instance を変更：

```bash
ollama-cli config modify localhost --url http://127.0.0.1:11434
ollama-cli config m localhost --url http://127.0.0.1:11434
```

instance を一覧表示：

```bash
ollama-cli config ls
```

instance を削除：

```bash
ollama-cli config rm localhost
ollama-cli config rm localhost --force
```

`--force` を指定しない破壊的操作では確認が表示されます。

## 言語

対応言語：

- `en`
- `zh-TW`
- `ja`

言語を設定：

```bash
ollama-cli config lang ja
ollama-cli config lang en
ollama-cli config lang zh-TW
```

現在のコマンドで指定して保存することもできます。

```bash
ollama-cli --lang ja --help
```

解決順序：

```text
--lang > OLLAMA_CLI_LANG > config.language > system locale > en
```

## よく使うコマンド

モデル一覧：

```bash
ollama-cli localhost ls
```

実行中モデル：

```bash
ollama-cli localhost ps
```

進捗バー付きでモデルを pull：

```bash
ollama-cli localhost pull llama3.2
```

単発 prompt を実行：

```bash
ollama-cli localhost run llama3.2 --prompt "Hello"
```

対話セッションを開始：

```bash
ollama-cli localhost run llama3.2
```

generate を実行：

```bash
ollama-cli localhost generate llama3.2 --prompt "俳句を書いて"
```

モデル情報を表示：

```bash
ollama-cli localhost show llama3.2
```

Modelfile からモデルを作成：

```bash
ollama-cli localhost create custom-llama --file Modelfile
```

モデルのコピー、削除、アンロード：

```bash
ollama-cli localhost cp llama3.2 llama3.2-copy
ollama-cli localhost rm llama3.2
ollama-cli localhost stop llama3.2
```

バージョン表示：

```bash
ollama-cli version
ollama-cli localhost version
```

embeddings を生成：

```bash
ollama-cli localhost embed nomic-embed-text --input "Hello world"
```

## 対話セッション

`--prompt` を指定しない場合、`ollama-cli` は対話セッションを開きます。

```bash
ollama-cli localhost run llama3.2
```

セッション内の動作：

- `Ctrl+D` または `/bye` で終了します。
- `Ctrl+C` では終了せず、終了方法のヒントを表示します。
- `"""` で複数行入力を開始・終了できます。
- `/path/to/file.jpg`、`.jpeg`、`.png`、`.webp` で画像を次のメッセージに添付できます。

利用できる slash command：

```text
/?              セッションヘルプを表示
/? shortcuts    キーボードショートカットを表示
/set            session 変数を設定
/show           モデル情報を表示
/load <model>   モデルを読み込み
/save <model>   現在の session をモデルとして保存
/clear          session context をクリア
/bye            終了
```

## 出力

多くの list / API 系コマンドは `--json` に対応しています。

```bash
ollama-cli localhost ls --json
ollama-cli localhost ps --json
```

table 系コマンドは、データが空の場合でも table header のみを表示します。`--no-header` で header を非表示にできます。

`version` は常にバージョン番号だけを出力し、`--json` には対応しません。

## トラブルシューティング

instance が見つからない場合は、設定済み alias を確認してください。

```bash
ollama-cli config ls
```

`run` で指定したモデルが存在しない場合、`ollama-cli` は native Ollama CLI と同様に先に pull を試行します。

`pull` が成功せずに終了した場合、静かに成功扱いせずエラーを表示します。

## 開発

開発者向け情報、source layout、リリース前チェックは [docs/development-manual.md](../development-manual.md) を参照してください。
