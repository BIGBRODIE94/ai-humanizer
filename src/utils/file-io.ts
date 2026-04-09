import { readFile, writeFile, readdir, stat } from 'fs/promises';
import { join, extname, basename } from 'path';

const SUPPORTED_EXTENSIONS = new Set(['.txt', '.md', '.text', '.markdown']);

export async function readTextFile(filePath: string): Promise<string> {
  const content = await readFile(filePath, 'utf-8');
  return content.trim();
}

export async function writeTextFile(filePath: string, content: string): Promise<void> {
  await writeFile(filePath, content, 'utf-8');
}

export async function writeOutputFile(
  inputPath: string,
  content: string,
  suffix = '-humanized'
): Promise<string> {
  const ext = extname(inputPath);
  const base = basename(inputPath, ext);
  const dir = inputPath.substring(0, inputPath.length - basename(inputPath).length);
  const outputPath = join(dir, `${base}${suffix}${ext}`);
  await writeTextFile(outputPath, content);
  return outputPath;
}

export async function findTextFiles(
  directory: string,
  pattern?: string
): Promise<string[]> {
  const files: string[] = [];

  async function walk(dir: string) {
    const entries = await readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = join(dir, entry.name);
      if (entry.isDirectory()) {
        if (!entry.name.startsWith('.') && entry.name !== 'node_modules') {
          await walk(fullPath);
        }
      } else if (entry.isFile()) {
        const ext = extname(entry.name).toLowerCase();
        if (SUPPORTED_EXTENSIONS.has(ext)) {
          if (pattern) {
            const regex = globToRegex(pattern);
            if (regex.test(entry.name)) files.push(fullPath);
          } else {
            files.push(fullPath);
          }
        }
      }
    }
  }

  await walk(directory);
  return files.sort();
}

function globToRegex(glob: string): RegExp {
  const escaped = glob
    .replace(/[.+^${}()|[\]\\]/g, '\\$&')
    .replace(/\*/g, '.*')
    .replace(/\?/g, '.');
  return new RegExp(`^${escaped}$`, 'i');
}

export function isFilePath(input: string): boolean {
  return (
    input.includes('/') ||
    input.includes('\\') ||
    SUPPORTED_EXTENSIONS.has(extname(input).toLowerCase())
  );
}

export async function fileExists(filePath: string): Promise<boolean> {
  try {
    await stat(filePath);
    return true;
  } catch {
    return false;
  }
}
