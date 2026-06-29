import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyTextInput,
  backspace,
  deleteForward,
  insertNewline,
  moveLeft,
  moveRight,
  moveVertical,
  resolveEnter,
  shouldInsertNewlineForInput,
  stripTripleQuoteDelimiters,
} from '../dist/ui/chat-input.js';

function state(lines = [''], line = 0, column = 0, tripleQuoted = false) {
  return {
    lines,
    cursor: {
      line,
      column,
    },
    preferredColumn: column,
    tripleQuoted,
  };
}

test('text input inserts at cursor instead of appending blindly', () => {
  const moved = moveLeft(applyTextInput(state(), 'ac'));
  const next = applyTextInput(moved, 'b');

  assert.deepEqual(next.lines, ['abc']);
  assert.deepEqual(next.cursor, {
    line: 0,
    column: 2,
  });
});

test('backspace and delete edit around cursor', () => {
  const base = state(['abc'], 0, 1);

  assert.deepEqual(deleteForward(base).lines, ['ac']);
  assert.deepEqual(backspace(base).lines, ['bc']);
});

test('left right and vertical cursor movement stay inside input buffer', () => {
  const base = state(['abc', 'de'], 0, 3);
  const down = moveVertical(base, 1);
  const left = moveLeft(down);
  const right = moveRight(left);

  assert.deepEqual(down.cursor, {
    line: 1,
    column: 2,
  });
  assert.deepEqual(right.cursor, down.cursor);
});

test('triple quote mode starts on prefix and enter inserts newline until suffix closes', () => {
  const opened = resolveEnter(applyTextInput(state(), '"""123'));
  assert.equal(opened.submit, undefined);
  assert.deepEqual(opened.state.lines, ['123', '']);
  assert.equal(opened.state.tripleQuoted, true);

  const nextLine = applyTextInput(opened.state, '456');
  const continued = resolveEnter(nextLine);
  assert.equal(continued.submit, undefined);
  assert.deepEqual(continued.state.lines, ['123', '456', '']);

  const closing = resolveEnter(applyTextInput(continued.state, '"""'));
  assert.equal(closing.submit, '123\n456');
});

test('triple quote mode starts when input is exactly delimiter', () => {
  const opened = resolveEnter(applyTextInput(state(), '"""'));

  assert.equal(opened.submit, undefined);
  assert.deepEqual(opened.state.lines, ['', '']);
  assert.equal(opened.state.tripleQuoted, true);
});

test('single-line triple quote strips delimiters', () => {
  assert.equal(stripTripleQuoteDelimiters('"""hello"""'), 'hello');
  assert.equal(resolveEnter(applyTextInput(state(), '"""hello"""')).submit, 'hello');
});

test('shift-enter style newline can be represented without submitting', () => {
  const next = insertNewline(applyTextInput(state(), 'hello'));

  assert.deepEqual(next.lines, ['hello', '']);
  assert.equal(resolveEnter(next).submit, 'hello\n');
});

test('shift-enter key event inserts newline instead of submitting', () => {
  assert.equal(shouldInsertNewlineForInput({
    return: true,
    shift: true,
  }), true);

  assert.equal(shouldInsertNewlineForInput({
    return: true,
    shift: false,
  }), false);
});
