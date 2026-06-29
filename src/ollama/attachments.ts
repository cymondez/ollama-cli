import fs from 'node:fs';
import path from 'node:path';
import { CliError } from '../core/errors.js';

const MAX_ATTACHMENT_SIZE = 100 * 1024 * 1024;
const ATTACHMENT_PATTERN = /(?:[a-zA-Z]:)?(?:\.\/|\/|\\|\.\\)[\S\\ ]+?\.(?:jpe?g|png|webp)\b/gi;
const ESCAPED_PATH_CHARS: Record<string, string> = {
  '\\ ': ' ',
  '\\(': '(',
  '\\)': ')',
  '\\[': '[',
  '\\]': ']',
  '\\{': '{',
  '\\}': '}',
  '\\$': '$',
  '\\&': '&',
  '\\;': ';',
  "\\'": "'",
  '\\"': '"',
  '\\\\': '\\',
  '\\*': '*',
  '\\?': '?',
  '\\~': '~',
};

export interface PreparedMessage {
  content: string;
  images?: string[];
}

export function normalizeAttachmentPath(filePath: string): string {
  let normalized = filePath.replaceAll('%20', ' ');

  for (const [source, target] of Object.entries(ESCAPED_PATH_CHARS)) {
    normalized = normalized.split(source).join(target);
  }

  return normalized;
}

export function extractAttachmentPaths(input: string): string[] {
  return Array.from(input.matchAll(ATTACHMENT_PATTERN), (match) => match[0]);
}

function assertSupportedAttachment(filePath: string, data: Buffer): void {
  const ext = path.extname(filePath).toLowerCase();
  const allowed = new Set(['.jpg', '.jpeg', '.png', '.webp']);

  if (!allowed.has(ext)) {
    throw new CliError(`unsupported attachment type: ${ext}`);
  }

  if (data.byteLength > MAX_ATTACHMENT_SIZE) {
    throw new CliError(`file size exceeds maximum limit (100MB): ${filePath}`);
  }
}

function readAttachmentBase64(filePath: string): string {
  const data = fs.readFileSync(filePath);
  assertSupportedAttachment(filePath, data);
  return data.toString('base64');
}

function stripAttachmentPath(input: string, rawPath: string, normalizedPath: string): string {
  return input
    .replaceAll(`'${normalizedPath}'`, '')
    .replaceAll(`"${normalizedPath}"`, '')
    .replaceAll(`'${rawPath}'`, '')
    .replaceAll(`"${rawPath}"`, '')
    .replaceAll(rawPath, '')
    .trim();
}

export function prepareMessageWithAttachments(input: string): PreparedMessage {
  let content = input;
  const images: string[] = [];

  for (const rawPath of extractAttachmentPaths(input)) {
    const normalizedPath = normalizeAttachmentPath(rawPath);

    if (!fs.existsSync(normalizedPath)) {
      continue;
    }

    images.push(readAttachmentBase64(normalizedPath));
    console.error(`Added image '${normalizedPath}'`);
    content = stripAttachmentPath(content, rawPath, normalizedPath);
  }

  return images.length > 0
    ? { content, images }
    : { content };
}
