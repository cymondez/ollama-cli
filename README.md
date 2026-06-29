# ollama-cli

[English](./README.md) | [繁體中文](./docs/readme/README,zh-tw.md) | [日本語](./docs/readme/README.ja-JP.md)

`ollama-cli` is a multi-instance command-line client for Ollama. It lets you manage several Ollama servers with short aliases, then run familiar Ollama-style commands against any configured instance.

## Install

```bash
npm install -g @developers-homelab/ollama-cli
```

Requirements:

- Node.js 20 or newer
- One or more reachable Ollama servers

## Quick Start

```bash
ollama-cli config add localhost --url http://localhost:11434
ollama-cli localhost ls
ollama-cli localhost run llama3.2 --prompt "Hello"
```

The first command creates an instance alias named `localhost`. After that, commands use this shape:

```bash
ollama-cli <instance> <command>
```

## Instance Configuration

Configuration is stored in:

```text
~/.ollama-cli/config.json
```

Add an instance:

```bash
ollama-cli config add localhost --url http://localhost:11434
```

Modify an existing instance:

```bash
ollama-cli config modify localhost --url http://127.0.0.1:11434
ollama-cli config m localhost --url http://127.0.0.1:11434
```

List configured instances:

```bash
ollama-cli config ls
```

Remove an instance:

```bash
ollama-cli config rm localhost
ollama-cli config rm localhost --force
```

Without `--force`, destructive actions ask for confirmation.

## Language

Supported display languages:

- `en`
- `zh-TW`
- `ja`

Set the language:

```bash
ollama-cli config lang en
ollama-cli config lang zh-TW
ollama-cli config lang ja
```

You can also set it for the current command and save it:

```bash
ollama-cli --lang zh-TW --help
```

Resolution order:

```text
--lang > OLLAMA_CLI_LANG > config.language > system locale > en
```

## Common Commands

List local models:

```bash
ollama-cli localhost ls
```

Show running models:

```bash
ollama-cli localhost ps
```

Pull a model with a progress bar:

```bash
ollama-cli localhost pull llama3.2
```

Run a single prompt:

```bash
ollama-cli localhost run llama3.2 --prompt "Hello"
```

Start an interactive chat session:

```bash
ollama-cli localhost run llama3.2
```

Generate from a prompt:

```bash
ollama-cli localhost generate llama3.2 --prompt "Write a haiku"
```

Show model information:

```bash
ollama-cli localhost show llama3.2
```

Create a model from a Modelfile:

```bash
ollama-cli localhost create custom-llama --file Modelfile
```

Copy, remove, and stop models:

```bash
ollama-cli localhost cp llama3.2 llama3.2-copy
ollama-cli localhost rm llama3.2
ollama-cli localhost stop llama3.2
```

Print versions:

```bash
ollama-cli version
ollama-cli localhost version
```

Generate embeddings:

```bash
ollama-cli localhost embed nomic-embed-text --input "Hello world"
```

## Interactive Chat

When you run without `--prompt`, `ollama-cli` opens an interactive chat session:

```bash
ollama-cli localhost run llama3.2
```

Inside the session:

- `Ctrl+D` or `/bye` exits.
- `Ctrl+C` does not exit; it shows the exit hint.
- `"""` starts and ends multi-line input.
- `/path/to/file.jpg`, `.jpeg`, `.png`, or `.webp` attaches an image to the next message.

Available slash commands include:

```text
/?              Show session help
/? shortcuts    Show keyboard shortcuts
/set            Set session variables
/show           Show model information
/load <model>   Load a model
/save <model>   Save the current session as a model
/clear          Clear session context
/bye            Exit
```

## Output

Most list and API commands support `--json`:

```bash
ollama-cli localhost ls --json
ollama-cli localhost ps --json
```

Table commands show only the table header when there is no data. Use `--no-header` to suppress the header.

`version` always prints only the version number and does not support `--json`.

## Troubleshooting

If an instance cannot be found, list your configured aliases:

```bash
ollama-cli config ls
```

If a model is missing during `run`, `ollama-cli` tries to pull it before running, matching native Ollama CLI behavior.

If `pull` exits before success, the command reports an error instead of silently succeeding.

## Development

Developer notes, source layout, and release checks are in [docs/development-manual.md](./docs/development-manual.md).
