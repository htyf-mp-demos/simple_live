import path from 'node:path';
import { fileURLToPath } from 'node:url';

// 仅修改这个构建子进程的 CLI 常量；保留用户正在运行的 8004 开发服务及其 dist。
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cli = path.join(root, 'node_modules/@htyf-mp/cli/src');
const { CONSTANTS } = await import(path.join(cli, 'constants.mjs'));
CONSTANTS.MP_OUTPUT_DIR = path.join(root, 'dist-ios');
CONSTANTS.TEMP_DIR = path.join(root, '.htyf-ios-build');
const { parseCliArgs } = await import(path.join(cli, 'cli-options.mjs'));
const { runCommand } = await import(path.join(cli, 'run-command.mjs'));
await runCommand(
  parseCliArgs([
    'build', '--non-interactive', '--platform', 'ios', ...process.argv.slice(2),
  ]),
);
