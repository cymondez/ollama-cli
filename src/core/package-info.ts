import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

interface PackageJson {
  version?: string;
}

export function getPackageVersion(): string {
  const currentDir = path.dirname(fileURLToPath(import.meta.url));
  const packagePath = path.resolve(currentDir, '../../package.json');
  const json = JSON.parse(fs.readFileSync(packagePath, 'utf8')) as PackageJson;

  return json.version || '0.0.0';
}
