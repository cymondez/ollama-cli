# Ollama Multi-Instance CLI command 設計細節

## 0. 文件目的

本文件描述一個基於 Node.js Commander 的多 Ollama instance CLI 設計。

目標是讓 AI agent 可依照本規格實作出一個 CLI，支援下列使用者介面：

```bash
ollama-cli <instance> <command> [options]
```

範例：

```bash
ollama-cli localhost ps
ollama-cli cloud ls
ollama-cli localhost ps --json
```

其中：

* `instance` 是使用者在 config 中建立的 Ollama instance alias。
* `command` 是 CLI 內建 command，例如 `ps`、`ls`、`config`。
* Commander 必須能自動產生完整 help。
* top-level help 不可以把 instance alias 當成 command 列出。
* 每個 command 不應重複宣告 `--instance` option。

---

## 1. 核心設計結論

採用以下設計：

```txt
Commander + argv rewrite + root hidden global option
```

使用者輸入：

```bash
ollama-cli localhost ps --json
```

在進入 Commander parse 前，內部 rewrite 成：

```bash
ollama-cli --instance localhost ps --json
```

Commander 實際解析的 command tree 維持為：

```txt
ollama-cli
├─ ps
├─ ls
└─ config
   ├─ add
   ├─ list
   └─ remove
```

而不是：

```txt
ollama-cli
├─ localhost
├─ cloud
└─ config
```

---

## 2. 不採用的設計

### 2.1 不把 instance alias 註冊成 Commander command

不建議：

```js
program.addCommand(createInstanceCommand('localhost'));
program.addCommand(createInstanceCommand('cloud'));
```

原因：

Commander 會將 `localhost`、`cloud` 視為 command，導致：

```bash
ollama-cli --help
```

顯示成：

```txt
Commands:
  localhost
  cloud
  config
```

這會污染 top-level help，讓使用者誤以為 instance alias 是 CLI 的內建 command。

---

## 3. 使用者介面規格

### 3.1 基本語法

```bash
ollama-cli <instance> <command> [options]
```

### 3.2 範例

```bash
ollama-cli localhost ps
ollama-cli cloud ls
ollama-cli localhost ps --json
ollama-cli cloud ls --json
```

### 3.3 Config 管理語法

```bash
ollama-cli config add <name> --url <url>
ollama-cli config modify <name> --url <url>
ollama-cli config list
ollama-cli config remove <name>
```

也可支援 alias：

```bash
ollama-cli config m <name> --url <url>
ollama-cli config ls
ollama-cli config rm <name>
```

---

## 4. Commander 內部解析規格

### 4.1 Root hidden global option

在 root program 定義一個 hidden global option：

```js
new Option('--instance <name>', 'Ollama instance alias').hideHelp()
```

完整範例：

```js
program
  .name('ollama-cli')
  .description('Multi-instance Ollama CLI')
  .usage('<instance> <command> [options]')
  .showHelpAfterError()
  .addOption(
    new Option('--instance <name>', 'Ollama instance alias').hideHelp()
  );
```

`--instance` 是內部使用的 option，不直接顯示在 help 中。

---

## 5. argv rewrite 規格

### 5.1 Rewrite 目的

將使用者輸入：

```bash
ollama-cli <instance> <command> [options]
```

改寫為 Commander 適合處理的形式：

```bash
ollama-cli --instance <instance> <command> [options]
```

### 5.2 Rewrite 範例

輸入：

```bash
ollama-cli localhost ps --json
```

rewrite 後：

```bash
ollama-cli --instance localhost ps --json
```

輸入：

```bash
ollama-cli cloud ls
```

rewrite 後：

```bash
ollama-cli --instance cloud ls
```

### 5.3 Rewrite 條件

只有同時符合以下條件才 rewrite：

1. argv 第一個參數是已存在的 instance alias。
2. argv 第二個參數是已知 command。
3. 該輸入不是 top-level command，例如 `config`。

條件判斷範例：

```js
if (
  config.instances[maybeInstance] &&
  KNOWN_COMMANDS.has(maybeCommand)
) {
  return [
    node,
    bin,
    '--instance',
    maybeInstance,
    maybeCommand,
    ...rest,
  ];
}
```

### 5.4 不應 rewrite 的輸入

以下輸入不應 rewrite：

```bash
ollama-cli config list
ollama-cli config add localhost --url http://localhost:11434
ollama-cli --help
ollama-cli ps --help
```

---

## 6. Command 設計規格

### 6.1 真正的 command

以下項目應註冊為 Commander command：

```txt
ps
ls
config
```

未來可擴充：

```txt
pull
show
run
stop
rm
```

### 6.2 command 不重複定義 --instance

每個 command 不應重複宣告：

```js
.option('--instance <name>')
```

應改由 root global option 統一提供。

### 6.3 command 取得 instance 的方式

在 subcommand action 中，使用：

```js
const { instance } = command.optsWithGlobals();
```

範例：

```js
program
  .command('ps')
  .description('Show running models')
  .option('--json', 'Output raw JSON')
  .action(async (options, command) => {
    const { instance: instanceName } = command.optsWithGlobals();

    const instance = resolveInstance(config, instanceName);

    // 使用 instance.url 呼叫 Ollama API
  });
```

---

## 7. Config 設計規格

### 7.1 Config 檔案位置

預設 config 路徑：

```txt
~/.ollama-cli/config.json
```

### 7.2 Config 格式

```json
{
  "instances": {
    "localhost": {
      "url": "http://localhost:11434"
    },
    "cloud": {
      "url": "https://ollama.example.com"
    }
  }
}
```

### 7.3 Optional default instance

可作為後續擴充：

```json
{
  "defaultInstance": "localhost",
  "instances": {
    "localhost": {
      "url": "http://localhost:11434"
    }
  }
}
```

若支援 `defaultInstance`，可允許：

```bash
ollama-cli ps
```

內部解析成：

```bash
ollama-cli --instance localhost ps
```

本設計第一版可以先不實作 default instance。

---

## 8. Config command 規格

### 8.1 新增 instance

```bash
ollama-cli config add <name> --url <url>
```

範例：

```bash
ollama-cli config add localhost --url http://localhost:11434
```

行為：

* 驗證 `<name>` 是否符合 instance alias 命名規則。
* 驗證 `<name>` 是否不是 reserved name。
* 若 instance 不存在，新增。
* 若 instance 已存在，回傳衝突錯誤，不得覆寫。

### 8.2 修改 instance

```bash
ollama-cli config modify <name> --url <url>
```

alias：

```bash
ollama-cli config m <name> --url <url>
```

行為：

* 驗證 `<name>` 是否符合 instance alias 命名規則。
* 驗證 `<name>` 是否不是 reserved name。
* 若 instance 存在，更新 URL。
* 若 instance 不存在，回傳錯誤。

### 8.3 列出 instance

```bash
ollama-cli config list
```

alias：

```bash
ollama-cli config ls
```

輸出範例：

```txt
localhost    http://localhost:11434
cloud        https://ollama.example.com
```

### 8.4 移除 instance

```bash
ollama-cli config remove <name>
```

alias：

```bash
ollama-cli config rm <name>
```

行為：

* 若 instance 存在，刪除。
* 若 instance 不存在，回傳錯誤。

---

## 9. Reserved instance names

### 9.1 目的

避免 instance alias 與 CLI command、help、version 等名稱衝突。

### 9.2 Reserved list

第一版建議保留以下名稱：

```txt
config
help
version
ps
ls
pull
show
run
stop
rm
```

### 9.3 驗證邏輯

```js
const RESERVED_INSTANCE_NAMES = new Set([
  'config',
  'help',
  'version',
  'ps',
  'ls',
  'pull',
  'show',
  'run',
  'stop',
  'rm',
]);
```

若使用者執行：

```bash
ollama-cli config add ps --url http://localhost:11434
```

應回傳錯誤：

```txt
'ps' is reserved and cannot be used as an instance name
```

---

## 10. Instance alias 命名規則

### 10.1 合法字元

允許：

```txt
a-z
A-Z
0-9
.
_
-
```

第一個字元必須是英文字母或數字。

### 10.2 Regex

```js
/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/
```

### 10.3 合法範例

```txt
localhost
cloud
office-1
dev_01
prod.tw
```

### 10.4 不合法範例

```txt
-cloud
.localhost
_config
```

另外，即使命名格式合法，只要在 reserved list 中也不可使用：

```txt
config
ps
ls
help
version
```

---

## 11. Help 輸出規格

### 11.1 Top-level help

輸入：

```bash
ollama-cli --help
```

預期輸出概念：

```txt
Usage: ollama-cli <instance> <command> [options]

Multi-instance Ollama CLI

Commands:
  ps          Show running models
  ls          List models
  config      Manage Ollama instances

Examples:
  $ ollama-cli localhost ps
  $ ollama-cli cloud ls
  $ ollama-cli config list

Use "ollama-cli config list" to show configured instances.
```

不得顯示：

```txt
localhost
cloud
office
```

### 11.2 Command help

輸入：

```bash
ollama-cli localhost ps --help
```

內部 rewrite：

```bash
ollama-cli --instance localhost ps --help
```

預期輸出概念：

```txt
Usage: ollama-cli ps [options]

Show running models

Options:
  --json      Output raw JSON
  -h, --help  display help for command
```

### 11.3 Config help

輸入：

```bash
ollama-cli config --help
```

預期輸出概念：

```txt
Usage: ollama-cli config [command]

Manage Ollama instances

Commands:
  add       Add an Ollama instance
  modify    Modify an Ollama instance
  list      List configured Ollama instances
  remove    Remove an Ollama instance
```

---

## 12. Error handling 規格

### 12.1 Unknown instance

輸入：

```bash
ollama-cli foo ps
```

預期錯誤：

```txt
unknown instance: foo
```

### 12.2 Unknown command after valid instance

輸入：

```bash
ollama-cli localhost foo
```

預期錯誤：

```txt
unknown command: foo
```

### 12.3 Missing instance

輸入：

```bash
ollama-cli ps
```

若第一版不支援 default instance，預期錯誤：

```txt
missing instance
Usage: ollama-cli <instance> <command>
```

### 12.4 Missing command

輸入：

```bash
ollama-cli localhost
```

預期錯誤：

```txt
missing command
Usage: ollama-cli <instance> <command>
```

### 12.5 Invalid instance alias

輸入：

```bash
ollama-cli config add -cloud --url http://localhost:11434
```

預期錯誤：

```txt
invalid instance name: -cloud
```

### 12.6 Reserved instance alias

輸入：

```bash
ollama-cli config add config --url http://localhost:11434
```

預期錯誤：

```txt
'config' is reserved and cannot be used as an instance name
```

---

## 13. 實作骨架

```js
#!/usr/bin/env node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Command, Option } from 'commander';

const CONFIG_PATH = path.join(os.homedir(), '.ollama-cli', 'config.json');

const KNOWN_COMMANDS = new Set([
  'ps',
  'ls',
  'config',
]);

const RESERVED_INSTANCE_NAMES = new Set([
  'config',
  'help',
  'version',
  'ps',
  'ls',
  'pull',
  'show',
  'run',
  'stop',
  'rm',
]);

function loadConfig() {
  if (!fs.existsSync(CONFIG_PATH)) {
    return {
      instances: {},
    };
  }

  return JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
}

function saveConfig(config) {
  fs.mkdirSync(path.dirname(CONFIG_PATH), { recursive: true });
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2));
}

function validateInstanceName(name) {
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(name)) {
    throw new Error(`invalid instance name: ${name}`);
  }

  if (RESERVED_INSTANCE_NAMES.has(name)) {
    throw new Error(`'${name}' is reserved and cannot be used as an instance name`);
  }
}

function rewriteArgv(argv, config) {
  const [node, bin, ...args] = argv;

  if (args.length < 2) {
    return argv;
  }

  const [maybeInstance, maybeCommand, ...rest] = args;

  if (
    config.instances[maybeInstance] &&
    KNOWN_COMMANDS.has(maybeCommand)
  ) {
    return [
      node,
      bin,
      '--instance',
      maybeInstance,
      maybeCommand,
      ...rest,
    ];
  }

  return argv;
}

function resolveInstance(config, instanceName) {
  if (!instanceName) {
    throw new Error('missing instance');
  }

  const instance = config.instances[instanceName];

  if (!instance) {
    throw new Error(`unknown instance: ${instanceName}`);
  }

  return instance;
}

async function main() {
  const config = loadConfig();

  const program = new Command();

  program
    .name('ollama-cli')
    .description('Multi-instance Ollama CLI')
    .usage('<instance> <command> [options]')
    .showHelpAfterError()
    .addOption(
      new Option('--instance <name>', 'Ollama instance alias')
        .hideHelp()
    )
    .addHelpText('after', `
Examples:
  $ ollama-cli localhost ps
  $ ollama-cli cloud ls
  $ ollama-cli config list

Use "ollama-cli config list" to show configured instances.
`);

  program
    .command('ps')
    .description('Show running models')
    .option('--json', 'Output raw JSON')
    .action(async (options, command) => {
      const { instance: instanceName } = command.optsWithGlobals();
      const instance = resolveInstance(config, instanceName);

      console.log('command = ps');
      console.log('instance =', instanceName);
      console.log('url =', instance.url);
      console.log('json =', Boolean(options.json));
    });

  program
    .command('ls')
    .description('List models')
    .option('--json', 'Output raw JSON')
    .action(async (options, command) => {
      const { instance: instanceName } = command.optsWithGlobals();
      const instance = resolveInstance(config, instanceName);

      console.log('command = ls');
      console.log('instance =', instanceName);
      console.log('url =', instance.url);
      console.log('json =', Boolean(options.json));
    });

  const configCmd = program
    .command('config')
    .description('Manage Ollama instances');

  configCmd
    .command('add')
    .description('Add an Ollama instance')
    .argument('<name>', 'Instance alias')
    .option('--url <url>', 'Ollama base URL')
    .action((name, url) => {
      validateInstanceName(name);

      const latestConfig = loadConfig();
      if (latestConfig.instances[name]) {
        throw new Error(`instance '${name}' already exists`);
      }

      latestConfig.instances[name] = { url };
      saveConfig(latestConfig);

      console.log(`Added instance '${name}' -> ${url}`);
    });

  configCmd
    .command('modify')
    .alias('m')
    .description('Modify an Ollama instance')
    .argument('<name>', 'Instance alias')
    .option('--url <url>', 'Ollama base URL')
    .action((name, url) => {
      validateInstanceName(name);

      const latestConfig = loadConfig();
      if (!latestConfig.instances[name]) {
        throw new Error(`instance '${name}' does not exist`);
      }

      latestConfig.instances[name] = { url };
      saveConfig(latestConfig);

      console.log(`Modified instance '${name}' -> ${url}`);
    });

  configCmd
    .command('list')
    .alias('ls')
    .description('List configured Ollama instances')
    .action(() => {
      const latestConfig = loadConfig();

      for (const [name, instance] of Object.entries(latestConfig.instances)) {
        console.log(`${name}\t${instance.url}`);
      }
    });

  configCmd
    .command('remove')
    .alias('rm')
    .description('Remove an Ollama instance')
    .argument('<name>', 'Instance alias')
    .action((name) => {
      const latestConfig = loadConfig();

      if (!latestConfig.instances[name]) {
        throw new Error(`instance '${name}' does not exist`);
      }

      delete latestConfig.instances[name];
      saveConfig(latestConfig);

      console.log(`Removed instance '${name}'`);
    });

  const rewrittenArgv = rewriteArgv(process.argv, config);

  await program.parseAsync(rewrittenArgv);
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
```

---

## 14. AI agent 實作要求

AI agent 實作時必須遵守以下要求：

1. 不得將 config instances 註冊成 Commander subcommands。
2. 必須使用 argv rewrite 將 `<instance> <command>` 轉換成 `--instance <instance> <command>`。
3. `--instance` 必須定義在 root program。
4. `--instance` 必須隱藏於 help。
5. 每個 command 必須透過 `command.optsWithGlobals()` 取得 instance。
6. 每個 command 不得重複宣告 `--instance` option。
7. top-level help 不得顯示 instance alias。
8. command help 必須仍由 Commander 自動產生。
9. instance alias 必須經過命名驗證。
10. reserved instance names 不得被建立。
11. `config` command 不應被 argv rewrite 影響。
12. 第一版可不支援 default instance。
13. 若未指定 instance，應回傳明確錯誤。
14. 若 instance 不存在，應回傳明確錯誤。
15. 若 command 不存在，應回傳明確錯誤。

---

## 15. 測試案例

### 15.1 正常 rewrite

Config：

```json
{
  "instances": {
    "localhost": {
      "url": "http://localhost:11434"
    }
  }
}
```

輸入：

```bash
ollama-cli localhost ps
```

預期內部 argv：

```bash
ollama-cli --instance localhost ps
```

### 15.2 command option 保留

輸入：

```bash
ollama-cli localhost ps --json
```

預期內部 argv：

```bash
ollama-cli --instance localhost ps --json
```

### 15.3 top-level help 不顯示 instance

輸入：

```bash
ollama-cli --help
```

預期：

```txt
Commands:
  ps
  ls
  config
```

不得出現：

```txt
localhost
```

### 15.4 command help 可正常顯示

輸入：

```bash
ollama-cli localhost ps --help
```

預期：

```txt
Usage: ollama-cli ps [options]
```

### 15.5 config command 不 rewrite

輸入：

```bash
ollama-cli config list
```

預期：

```txt
不進行 argv rewrite
正常執行 config list
```

### 15.6 reserved name 不可建立

輸入：

```bash
ollama-cli config add ps --url http://localhost:11434
```

預期錯誤：

```txt
'ps' is reserved and cannot be used as an instance name
```

### 15.7 unknown instance

輸入：

```bash
ollama-cli foo ps
```

預期錯誤：

```txt
unknown instance: foo
```

### 15.8 unknown command

輸入：

```bash
ollama-cli localhost foo
```

預期錯誤：

```txt
unknown command: foo
```

---

## 16. 後續可擴充項目

以下功能不屬於第一版必要範圍，但可後續擴充：

1. default instance。
2. instance group。
3. environment variable override，例如 `OLLAMA_CLI_INSTANCE=localhost`。
4. shell completion。
5. config schema version。
6. config migration。
7. token / auth header 設定。
8. per-instance timeout。
9. per-instance TLS 設定。
10. output formatter，例如 table、json、yaml。
11. command plugin system。
12. alias command，例如 `ollama-cli localhost list` alias 到 `ls`。
13. URL 直接作為 instance，例如 `ollama-cli http://localhost:11434 ps`。

---

## 17. 最終結論

本 CLI 應採用：

```txt
Commander + argv rewrite + hidden root global --instance option
```

此設計可同時滿足：

* 使用者可輸入直覺的 `<instance> <command>` 語法。
* Commander command tree 保持乾淨。
* top-level help 不會列出使用者 instance alias。
* command help 仍可由 Commander 自動產生。
* `--instance` 只需在 root 定義一次。
* 每個 command 不需重複定義 instance option。
* 使用者 config 可以自由新增、移除 instance alias。
