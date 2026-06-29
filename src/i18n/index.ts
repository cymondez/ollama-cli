import type { Locale } from '../core/types.js';

export const SUPPORTED_LOCALES = new Set<Locale>(['en', 'zh-TW', 'ja']);

type OutputFactory = (name: string, url?: string) => string;

interface LocaleStrings {
  rootDescription: string;
  usage: string;
  instanceOption: string;
  langOption: string;
  examples: string;
  commands: Record<string, string>;
  args: Record<string, string>;
  options: Record<string, string>;
  prompts: Record<string, string>;
  output: {
    added: OutputFactory;
    modified: OutputFactory;
    removed: OutputFactory;
    urlTestFailed: (message: string) => string;
    instanceNotFound: (name: string) => string;
    instanceAlreadyExists: (name: string) => string;
    invalidLanguage: (name: string) => string;
    languageSet: (name: string) => string;
    missingAdd: string;
    missingModify: string;
    missingRemove: string;
    completed: (action: string) => string;
  };
}

const STRINGS: Record<Locale, LocaleStrings> = {
  en: {
    rootDescription: 'Multi-instance Ollama CLI',
    usage: '<instance> <command> [options]',
    instanceOption: 'Ollama instance alias',
    langOption: 'Display language: en, zh-TW, ja',
    examples: `Examples:
  $ ollama-cli localhost ps
  $ ollama-cli cloud ls
  $ ollama-cli config list

Use "ollama-cli config list" to show configured instances.`,
    commands: {
      ps: 'Show running models',
      ls: 'List models',
      config: 'Manage Ollama instances',
    configAdd: 'Add an Ollama instance',
    configModify: 'Modify an Ollama instance',
      configLanguage: 'Set display language',
      configList: 'List configured Ollama instances',
      configRemove: 'Remove an Ollama instance',
      run: 'Run chat inference',
      generate: 'Run single prompt completion',
      pull: 'Pull a model',
      push: 'Push a model',
      show: 'Show model details',
      create: 'Create a model',
      cp: 'Copy a model',
      rm: 'Delete a model',
      stop: 'Unload a model',
      version: 'Show Ollama server version',
      embed: 'Generate embeddings',
    },
    args: {
      name: 'Instance alias',
      url: 'Ollama base URL',
      model: 'Model name',
      prompt: 'Prompt text',
      source: 'Source model name',
      destination: 'Destination model name',
      input: 'Embedding input text',
      locale: 'Display language: en, zh-TW, ja',
    },
    options: {
      json: 'Output raw JSON',
      noHeader: 'Do not output table header',
      name: 'Instance alias',
      url: 'Ollama base URL',
      ignoreTest: 'Skip URL connectivity test',
      quiet: 'Do not show progress',
      force: 'Do not ask for confirmation',
      help: 'Display help for command',
      model: 'Model name',
      prompt: 'Prompt text',
      from: 'Base model name',
      system: 'System prompt',
      source: 'Source model name',
      destination: 'Destination model name',
      input: 'Embedding input text',
      numCtx: 'Context size, for example 8192 or 8k',
      file: 'Name of the Modelfile',
      quantize: 'Quantize model to this level',
      draftQuantize: 'Quantize draft model to this level',
      experimental: 'Enable experimental safetensors model creation',
      stream: 'Request streaming response',
      noStream: 'Request blocking response',
      keepAlive: 'Ollama keep_alive value',
    },
    prompts: {
      instanceName: 'Instance name',
      instanceUrl: 'Ollama base URL',
      testUrl: 'Test URL connectivity?',
      retryUrl: 'URL test failed. Return to URL input?',
      confirmRemove: 'Remove this instance?',
      confirmDeleteModel: 'Delete this model?',
      confirmStopModel: 'Unload this model?',
      cancelled: 'Cancelled.',
      urlTestTitle: 'URL test result',
      urlTestSuccess: 'Connection succeeded.',
      urlTestFailed: 'Connection failed.',
      chatInput: 'Message',
      chatExitHint: 'Use Ctrl + d or /bye to exit.',
      selectModel: 'Select a model',
      enterModelManually: 'Enter a model name manually',
      selectLanguage: 'Select display language',
    },
    output: {
      added: (name, url) => `Added instance '${name}' -> ${url}`,
      modified: (name, url) => `Modified instance '${name}' -> ${url}`,
      removed: (name) => `Removed instance '${name}'`,
      urlTestFailed: (message) => `url test failed: ${message}`,
      instanceNotFound: (name) => `instance '${name}' does not exist`,
      instanceAlreadyExists: (name) => `instance '${name}' already exists; use "ollama-cli config modify ${name}" to update it`,
      invalidLanguage: (name) => `unsupported language: ${name}`,
      languageSet: (name) => `Display language set to ${name}`,
      missingAdd: 'missing required values: name and url',
      missingModify: 'missing required values: name and url',
      missingRemove: 'missing required value: name',
      completed: (action: string) => `${action} completed`,
    },
  },
  'zh-TW': {
    rootDescription: '多 Ollama instance CLI',
    usage: '<instance> <command> [options]',
    instanceOption: 'Ollama instance alias',
    langOption: '顯示語言：en、zh-TW、ja',
    examples: `範例:
  $ ollama-cli localhost ps
  $ ollama-cli cloud ls
  $ ollama-cli config list

使用 "ollama-cli config list" 顯示已設定的 instances。`,
    commands: {
      ps: '顯示執行中的模型',
      ls: '列出模型',
      config: '管理 Ollama instances',
      configAdd: '新增 Ollama instance',
      configModify: '修改 Ollama instance',
      configLanguage: '設定顯示語言',
      configList: '列出已設定的 Ollama instances',
      configRemove: '移除 Ollama instance',
      run: '執行 chat 推理',
      generate: '執行單次 prompt completion',
      pull: '下載模型',
      push: '上傳模型',
      show: '顯示模型詳細資訊',
      create: '建立模型',
      cp: '複製模型',
      rm: '刪除模型',
      stop: '卸載模型',
      version: '顯示 Ollama server 版本',
      embed: '產生 embeddings',
    },
    args: {
      name: 'Instance alias',
      url: 'Ollama base URL',
      model: '模型名稱',
      prompt: 'Prompt 文字',
      source: '來源模型名稱',
      destination: '目標模型名稱',
      input: 'Embedding 輸入文字',
      locale: '顯示語言：en、zh-TW、ja',
    },
    options: {
      json: '輸出原始 JSON',
      noHeader: '不輸出 table header',
      name: 'Instance alias',
      url: 'Ollama base URL',
      ignoreTest: '略過 URL 連線測試',
      quiet: '不顯示進度',
      force: '不詢問確認',
      help: '顯示 command 說明',
      model: '模型名稱',
      prompt: 'Prompt 文字',
      from: '基底模型名稱',
      system: 'System prompt',
      source: '來源模型名稱',
      destination: '目標模型名稱',
      input: 'Embedding 輸入文字',
      numCtx: 'Context 大小，例如 8192 或 8k',
      file: 'Modelfile 檔案名稱',
      quantize: '將模型量化到指定層級',
      draftQuantize: '將 draft model 量化到指定層級',
      experimental: '啟用 experimental safetensors model creation',
      stream: '要求 streaming response',
      noStream: '要求 blocking response',
      keepAlive: 'Ollama keep_alive 值',
    },
    prompts: {
      instanceName: 'Instance 名稱',
      instanceUrl: 'Ollama base URL',
      testUrl: '是否測試 URL 連線？',
      retryUrl: 'URL 測試失敗。是否回到 URL 輸入？',
      confirmRemove: '是否移除此 instance？',
      confirmDeleteModel: '是否刪除此模型？',
      confirmStopModel: '是否卸載此模型？',
      cancelled: '已取消。',
      urlTestTitle: 'URL 測試結果',
      urlTestSuccess: '連線成功。',
      urlTestFailed: '連線失敗。',
      chatInput: '訊息',
      chatExitHint: 'Use Ctrl + d or /bye to exit.',
      selectModel: '選擇模型',
      enterModelManually: '自行輸入模型名稱',
      selectLanguage: '選擇顯示語言',
    },
    output: {
      added: (name, url) => `已新增 instance '${name}' -> ${url}`,
      modified: (name, url) => `已修改 instance '${name}' -> ${url}`,
      removed: (name) => `已移除 instance '${name}'`,
      urlTestFailed: (message) => `URL 測試失敗：${message}`,
      instanceNotFound: (name) => `instance '${name}' 不存在`,
      instanceAlreadyExists: (name) => `instance '${name}' 已存在；請使用 "ollama-cli config modify ${name}" 修改`,
      invalidLanguage: (name) => `不支援的語言：${name}`,
      languageSet: (name) => `顯示語言已設定為 ${name}`,
      missingAdd: '缺少必要值：name 與 url',
      missingModify: '缺少必要值：name 與 url',
      missingRemove: '缺少必要值：name',
      completed: (action: string) => `${action} 已完成`,
    },
  },
  ja: {
    rootDescription: '複数 Ollama instance CLI',
    usage: '<instance> <command> [options]',
    instanceOption: 'Ollama instance alias',
    langOption: '表示言語: en, zh-TW, ja',
    examples: `例:
  $ ollama-cli localhost ps
  $ ollama-cli cloud ls
  $ ollama-cli config list

"ollama-cli config list" で設定済み instances を表示します。`,
    commands: {
      ps: '実行中のモデルを表示',
      ls: 'モデルを一覧表示',
      config: 'Ollama instances を管理',
      configAdd: 'Ollama instance を追加',
      configModify: 'Ollama instance を変更',
      configLanguage: '表示言語を設定',
      configList: '設定済み Ollama instances を一覧表示',
      configRemove: 'Ollama instance を削除',
      run: 'chat 推論を実行',
      generate: '単発 prompt completion を実行',
      pull: 'モデルをダウンロード',
      push: 'モデルをアップロード',
      show: 'モデル詳細を表示',
      create: 'モデルを作成',
      cp: 'モデルをコピー',
      rm: 'モデルを削除',
      stop: 'モデルをアンロード',
      version: 'Ollama server version を表示',
      embed: 'embeddings を生成',
    },
    args: {
      name: 'Instance alias',
      url: 'Ollama base URL',
      model: 'モデル名',
      prompt: 'Prompt テキスト',
      source: 'コピー元モデル名',
      destination: 'コピー先モデル名',
      input: 'Embedding 入力テキスト',
      locale: '表示言語: en, zh-TW, ja',
    },
    options: {
      json: '生の JSON を出力',
      noHeader: 'table header を出力しない',
      name: 'Instance alias',
      url: 'Ollama base URL',
      ignoreTest: 'URL 接続テストをスキップ',
      quiet: '進捗を表示しない',
      force: '確認しない',
      help: 'command のヘルプを表示',
      model: 'モデル名',
      prompt: 'Prompt テキスト',
      from: 'ベースモデル名',
      system: 'System prompt',
      source: 'コピー元モデル名',
      destination: 'コピー先モデル名',
      input: 'Embedding 入力テキスト',
      numCtx: 'Context サイズ。例: 8192 または 8k',
      file: 'Modelfile の名前',
      quantize: 'モデルを指定レベルに量子化',
      draftQuantize: 'draft model を指定レベルに量子化',
      experimental: 'experimental safetensors model creation を有効化',
      stream: 'streaming response を要求',
      noStream: 'blocking response を要求',
      keepAlive: 'Ollama keep_alive 値',
    },
    prompts: {
      instanceName: 'Instance 名',
      instanceUrl: 'Ollama base URL',
      testUrl: 'URL 接続をテストしますか？',
      retryUrl: 'URL テストに失敗しました。URL 入力に戻りますか？',
      confirmRemove: 'この instance を削除しますか？',
      confirmDeleteModel: 'このモデルを削除しますか？',
      confirmStopModel: 'このモデルをアンロードしますか？',
      cancelled: 'キャンセルしました。',
      urlTestTitle: 'URL テスト結果',
      urlTestSuccess: '接続に成功しました。',
      urlTestFailed: '接続に失敗しました。',
      chatInput: 'メッセージ',
      chatExitHint: 'Use Ctrl + d or /bye to exit.',
      selectModel: 'モデルを選択',
      enterModelManually: 'モデル名を入力',
      selectLanguage: '表示言語を選択',
    },
    output: {
      added: (name, url) => `Instance '${name}' を追加しました -> ${url}`,
      modified: (name, url) => `Instance '${name}' を変更しました -> ${url}`,
      removed: (name) => `Instance '${name}' を削除しました`,
      urlTestFailed: (message) => `URL テストに失敗しました: ${message}`,
      instanceNotFound: (name) => `instance '${name}' は存在しません`,
      instanceAlreadyExists: (name) => `instance '${name}' は既に存在します。"ollama-cli config modify ${name}" で変更してください`,
      invalidLanguage: (name) => `サポートされていない言語です: ${name}`,
      languageSet: (name) => `表示言語を ${name} に設定しました`,
      missingAdd: '必須値が不足しています: name and url',
      missingModify: '必須値が不足しています: name and url',
      missingRemove: '必須値が不足しています: name',
      completed: (action: string) => `${action} が完了しました`,
    },
  },
};

export function normalizeLocale(locale: unknown): Locale | null {
  if (!locale) {
    return null;
  }

  const value = String(locale);

  if (SUPPORTED_LOCALES.has(value as Locale)) {
    return value as Locale;
  }

  const lower = value.toLowerCase();

  if (lower === 'zh' || lower === 'zh-tw' || lower === 'zh_hant' || lower.startsWith('zh_tw')) {
    return 'zh-TW';
  }

  if (lower === 'ja' || lower.startsWith('ja-') || lower.startsWith('ja_')) {
    return 'ja';
  }

  if (lower === 'en' || lower.startsWith('en-') || lower.startsWith('en_')) {
    return 'en';
  }

  return null;
}

export function localeFromArgv(argv: string[] = process.argv): Locale | null {
  const langIndex = argv.findIndex((arg) => arg === '--lang');
  const equalsArg = argv.find((arg) => arg.startsWith('--lang='));

  return normalizeLocale(equalsArg?.slice('--lang='.length))
    || normalizeLocale(langIndex >= 0 ? argv[langIndex + 1] : null);
}

export function detectLocale(argv: string[] = process.argv, env: NodeJS.ProcessEnv = process.env, configLocale?: unknown): Locale {
  return localeFromArgv(argv)
    || normalizeLocale(env.OLLAMA_CLI_LANG)
    || normalizeLocale(configLocale)
    || normalizeLocale(env.LC_ALL)
    || normalizeLocale(env.LC_MESSAGES)
    || normalizeLocale(env.LANG)
    || 'en';
}

export function createI18n(locale: unknown): { locale: Locale; strings: LocaleStrings } {
  const activeLocale = normalizeLocale(locale) || 'en';

  return {
    locale: activeLocale,
    strings: STRINGS[activeLocale],
  };
}
