import React, { useEffect, useState } from 'react';
import { Box, Text, render, useApp, useInput } from 'ink';

export const END_OF_INPUT = Symbol('end of input');
export const INTERRUPTED_INPUT = Symbol('interrupted input');
export type ChatInputResult = string | typeof END_OF_INPUT | typeof INTERRUPTED_INPUT;

interface Cursor {
  line: number;
  column: number;
}

interface EditorState {
  lines: string[];
  cursor: Cursor;
  tripleQuoted: boolean;
  preferredColumn: number;
  hint?: string;
}

interface ChatInputState extends EditorState {
  done?: ChatInputResult;
}

interface ChatInputOptions {
  message: string;
  promptMarker?: string;
  interruptMessage?: string;
}

interface InputKey {
  return?: boolean;
  shift?: boolean;
  eventType?: string;
}

function lineAt(lines: string[], line: number): string {
  return lines[line] ?? '';
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function replaceLine(lines: string[], index: number, value: string): string[] {
  return lines.map((line, nextIndex) => nextIndex === index ? value : line);
}

export function stripTripleQuoteDelimiters(value: string): string {
  if (!value.startsWith('"""')) {
    return value;
  }

  return stripClosingTripleQuoteDelimiter(value.slice(3));
}

export function stripClosingTripleQuoteDelimiter(value: string): string {
  let next = value;
  const trimmedEnd = next.trimEnd();

  if (trimmedEnd.endsWith('"""')) {
    next = trimmedEnd.slice(0, -3);
  }

  return next.endsWith('\n')
    ? next.slice(0, -1)
    : next;
}

export function startsTripleQuote(value: string): boolean {
  return value.startsWith('"""');
}

export function endsTripleQuoteLine(line: string): boolean {
  return line.trimEnd().endsWith('"""');
}

function editorValue(state: EditorState): string {
  return state.lines.join('\n');
}

function moveCursor(state: EditorState, cursor: Cursor): EditorState {
  return {
    ...state,
    cursor,
    preferredColumn: cursor.column,
    hint: undefined,
  };
}

export function applyTextInput(state: EditorState, input: string): EditorState {
  let nextState = state;

  for (const character of input) {
    if (character === '\r' || character === '\n') {
      nextState = insertNewline(nextState);
      continue;
    }

    const line = lineAt(nextState.lines, nextState.cursor.line);
    const nextLine = `${line.slice(0, nextState.cursor.column)}${character}${line.slice(nextState.cursor.column)}`;

    nextState = {
      ...nextState,
      lines: replaceLine(nextState.lines, nextState.cursor.line, nextLine),
      cursor: {
        line: nextState.cursor.line,
        column: nextState.cursor.column + character.length,
      },
      preferredColumn: nextState.cursor.column + character.length,
      hint: undefined,
    };
  }

  return nextState;
}

export function insertNewline(state: EditorState): EditorState {
  const line = lineAt(state.lines, state.cursor.line);
  const before = line.slice(0, state.cursor.column);
  const after = line.slice(state.cursor.column);
  const lines = [
    ...state.lines.slice(0, state.cursor.line),
    before,
    after,
    ...state.lines.slice(state.cursor.line + 1),
  ];

  return {
    ...state,
    lines,
    cursor: {
      line: state.cursor.line + 1,
      column: 0,
    },
    preferredColumn: 0,
    hint: undefined,
  };
}

export function backspace(state: EditorState): EditorState {
  if (state.cursor.column > 0) {
    const line = lineAt(state.lines, state.cursor.line);
    const nextLine = `${line.slice(0, state.cursor.column - 1)}${line.slice(state.cursor.column)}`;

    return moveCursor({
      ...state,
      lines: replaceLine(state.lines, state.cursor.line, nextLine),
    }, {
      line: state.cursor.line,
      column: state.cursor.column - 1,
    });
  }

  if (state.cursor.line === 0) {
    return state;
  }

  const previous = lineAt(state.lines, state.cursor.line - 1);
  const current = lineAt(state.lines, state.cursor.line);
  const lines = [
    ...state.lines.slice(0, state.cursor.line - 1),
    `${previous}${current}`,
    ...state.lines.slice(state.cursor.line + 1),
  ];

  return moveCursor({
    ...state,
    lines,
  }, {
    line: state.cursor.line - 1,
    column: previous.length,
  });
}

export function deleteForward(state: EditorState): EditorState {
  const line = lineAt(state.lines, state.cursor.line);

  if (state.cursor.column < line.length) {
    return {
      ...state,
      lines: replaceLine(state.lines, state.cursor.line, `${line.slice(0, state.cursor.column)}${line.slice(state.cursor.column + 1)}`),
      hint: undefined,
    };
  }

  if (state.cursor.line >= state.lines.length - 1) {
    return state;
  }

  const nextLine = lineAt(state.lines, state.cursor.line + 1);

  return {
    ...state,
    lines: [
      ...state.lines.slice(0, state.cursor.line),
      `${line}${nextLine}`,
      ...state.lines.slice(state.cursor.line + 2),
    ],
    hint: undefined,
  };
}

export function moveLeft(state: EditorState): EditorState {
  if (state.cursor.column > 0) {
    return moveCursor(state, {
      line: state.cursor.line,
      column: state.cursor.column - 1,
    });
  }

  if (state.cursor.line === 0) {
    return state;
  }

  const previousLine = lineAt(state.lines, state.cursor.line - 1);

  return moveCursor(state, {
    line: state.cursor.line - 1,
    column: previousLine.length,
  });
}

export function moveRight(state: EditorState): EditorState {
  const line = lineAt(state.lines, state.cursor.line);

  if (state.cursor.column < line.length) {
    return moveCursor(state, {
      line: state.cursor.line,
      column: state.cursor.column + 1,
    });
  }

  if (state.cursor.line >= state.lines.length - 1) {
    return state;
  }

  return moveCursor(state, {
    line: state.cursor.line + 1,
    column: 0,
  });
}

export function moveVertical(state: EditorState, direction: -1 | 1): EditorState {
  const nextLine = clamp(state.cursor.line + direction, 0, state.lines.length - 1);
  const nextColumn = clamp(state.preferredColumn, 0, lineAt(state.lines, nextLine).length);

  return {
    ...state,
    cursor: {
      line: nextLine,
      column: nextColumn,
    },
    hint: undefined,
  };
}

export function resolveEnter(state: EditorState): { state: EditorState; submit?: string } {
  const value = editorValue(state);
  const currentLine = lineAt(state.lines, state.cursor.line);

  if (!state.tripleQuoted && startsTripleQuote(value)) {
    if (endsTripleQuoteLine(currentLine) && value.trimEnd().length > 3) {
      return {
        state,
        submit: stripTripleQuoteDelimiters(value),
      };
    }

    const stripped = stripTripleQuoteDelimiters(value);
    const strippedLines = stripped.split('\n');
    const strippedLine = Math.min(state.cursor.line, strippedLines.length - 1);
    const strippedColumn = strippedLine === 0
      ? Math.max(0, state.cursor.column - 3)
      : clamp(state.cursor.column, 0, lineAt(strippedLines, strippedLine).length);

    return {
      state: insertNewline({
        ...state,
        lines: strippedLines,
        cursor: {
          line: strippedLine,
          column: strippedColumn,
        },
        preferredColumn: strippedColumn,
        tripleQuoted: true,
      }),
    };
  }

  if (state.tripleQuoted) {
    if (endsTripleQuoteLine(currentLine)) {
      return {
        state,
        submit: stripClosingTripleQuoteDelimiter(value),
      };
    }

    return {
      state: insertNewline(state),
    };
  }

  return {
    state,
    submit: value,
  };
}

export function shouldInsertNewlineForInput(key: InputKey): boolean {
  return Boolean(key.return && key.shift && key.eventType !== 'release');
}

function renderLineWithCursor(line: string, cursorColumn: number, active: boolean): React.ReactNode {
  if (!active) {
    return line || ' ';
  }

  const before = line.slice(0, cursorColumn);
  const cursor = line[cursorColumn] ?? ' ';
  const after = line.slice(cursorColumn + 1);

  return React.createElement(React.Fragment, null,
    before,
    React.createElement(Text, { inverse: true }, cursor),
    after,
  );
}

function ChatInput(props: {
  options: ChatInputOptions;
  onDone(result: ChatInputResult): void;
}) {
  const { exit } = useApp();
  const [state, setState] = useState<ChatInputState>({
    lines: [''],
    cursor: {
      line: 0,
      column: 0,
    },
    preferredColumn: 0,
    tripleQuoted: false,
  });

  const done = (result: ChatInputResult): void => {
    props.onDone(result);
    exit();
  };

  useEffect(() => {
    if (state.done !== undefined) {
      done(state.done);
    }
  }, [state.done]);

  useInput((input, key) => {
    if (key.ctrl && input.toLowerCase() === 'c') {
      setState((current) => ({
        ...current,
        hint: props.options.interruptMessage,
      }));
      return;
    }

    if (key.ctrl && input.toLowerCase() === 'd') {
      done(END_OF_INPUT);
      return;
    }

    if (shouldInsertNewlineForInput(key)) {
      setState(insertNewline);
      return;
    }

    if (key.return) {
      setState((current) => {
        const next = resolveEnter(current);

        if (next.submit !== undefined) {
          return {
            ...current,
            done: next.submit,
          };
        }

        return next.state;
      });
      return;
    }

    if (key.backspace) {
      setState(backspace);
      return;
    }

    if (key.delete) {
      setState(deleteForward);
      return;
    }

    if (key.leftArrow) {
      setState(moveLeft);
      return;
    }

    if (key.rightArrow) {
      setState(moveRight);
      return;
    }

    if (key.upArrow) {
      setState((current) => moveVertical(current, -1));
      return;
    }

    if (key.downArrow) {
      setState((current) => moveVertical(current, 1));
      return;
    }

    if (key.home) {
      setState((current) => moveCursor(current, {
        line: current.cursor.line,
        column: 0,
      }));
      return;
    }

    if (key.end) {
      setState((current) => moveCursor(current, {
        line: current.cursor.line,
        column: lineAt(current.lines, current.cursor.line).length,
      }));
      return;
    }

    if (input) {
      setState((current) => applyTextInput(current, input));
    }
  });

  const continuationPrompt = state.tripleQuoted
    ? '...'
    : '>';

  return React.createElement(Box, { flexDirection: 'column' },
    React.createElement(Text, null, props.options.message),
    ...state.lines.map((line, index) => React.createElement(Text, { key: index },
      index === 0
        ? props.options.promptMarker ?? '>'
        : continuationPrompt,
      ' ',
      renderLineWithCursor(line, state.cursor.column, index === state.cursor.line),
    )),
    state.hint
      ? React.createElement(Text, { color: 'yellow' }, state.hint)
      : null,
  );
}

export async function readChatInput(options: ChatInputOptions): Promise<ChatInputResult> {
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    return new Promise((resolve) => {
      process.stdout.write(`${options.message}: `);
      process.stdin.once('data', (chunk) => resolve(String(chunk).trimEnd()));
    });
  }

  return new Promise((resolve, reject) => {
    let settled = false;
    const instance = render(
      React.createElement(ChatInput, {
        options,
        onDone(result) {
          settled = true;
          resolve(result);
        },
      }),
      {
        stdin: process.stdin,
        stdout: process.stdout,
        stderr: process.stderr,
        exitOnCtrlC: false,
        kittyKeyboard: {
          mode: 'enabled',
          flags: ['disambiguateEscapeCodes'],
        },
      },
    );

    instance.waitUntilExit().then(() => {
      if (!settled) {
        resolve(END_OF_INPUT);
      }
    }).catch(reject);
  });
}
