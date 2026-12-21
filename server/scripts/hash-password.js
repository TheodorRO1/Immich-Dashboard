import { randomBytes } from 'node:crypto';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { hashPassword } from '../src/lib/auth.js';

export class CancelledError extends Error {
  constructor() {
    super('Cancelled');
    this.name = 'CancelledError';
  }
}

export class PasswordInputError extends Error {
  constructor(message) {
    super(message);
    this.name = 'PasswordInputError';
  }
}

const PASSWORD_PROMPT = 'Password (minimum 8 characters): ';
const CONFIRM_PROMPT = 'Confirm password: ';

function writePrompt(text) {
  process.stderr.write(text);
}

function readNoEchoLine(prompt) {
  return new Promise((resolveLine, rejectLine) => {
    if (typeof process.stdin.setRawMode !== 'function') {
      rejectLine(new PasswordInputError('No-echo terminal input is unavailable; redirect stdin instead.'));
      return;
    }

    let rawEnabled = false;
    try {
      process.stdin.setRawMode(true);
      rawEnabled = true;
    } catch {
      rejectLine(new PasswordInputError('No-echo terminal input is unavailable; redirect stdin instead.'));
      return;
    }

    writePrompt(prompt);
    let value = '';
    let settled = false;

    const cleanup = () => {
      process.stdin.off('data', onData);
      process.off('SIGINT', onSigint);
      if (rawEnabled) {
        try {
          process.stdin.setRawMode(false);
        } catch {
          // Nothing else can be done if the terminal already went away.
        }
      }
      process.stdin.pause();
    };

    const finish = (callback, result) => {
      if (settled) return;
      settled = true;
      cleanup();
      callback(result);
    };

    const onSigint = () => {
      process.stderr.write('\n');
      finish(rejectLine, new CancelledError());
    };

    const onData = (chunk) => {
      for (const char of chunk.toString('utf8')) {
        const code = char.charCodeAt(0);
        if (code === 3) {
          process.stderr.write('\n');
          finish(rejectLine, new CancelledError());
          return;
        }
        if (code === 13 || code === 10) {
          process.stderr.write('\n');
          finish(resolveLine, value);
          return;
        }
        if (code === 8 || code === 127) {
          value = value.slice(0, -1);
          continue;
        }
        if (code >= 32) value += char;
      }
    };

    process.on('SIGINT', onSigint);
    process.stdin.on('data', onData);
    process.stdin.resume();
  });
}

function readPipedCredentials() {
  return new Promise((resolveCredentials, rejectCredentials) => {
    let buffer = '';
    const lines = [];
    let settled = false;

    const cleanup = () => {
      process.stdin.off('data', onData);
      process.stdin.off('end', onEnd);
      process.stdin.off('error', onError);
      process.off('SIGINT', onSigint);
      process.stdin.pause();
    };

    const finish = (callback, result) => {
      if (settled) return;
      settled = true;
      cleanup();
      callback(result);
    };

    const onSigint = () => {
      process.stderr.write('\n');
      finish(rejectCredentials, new CancelledError());
    };

    const onError = (error) => {
      finish(rejectCredentials, new PasswordInputError(error.message));
    };

    const cancel = () => {
      process.stderr.write('\n');
      finish(rejectCredentials, new CancelledError());
    };

    const pushLine = (line) => {
      lines.push(line.endsWith('\r') ? line.slice(0, -1) : line);
      if (lines.length === 1) {
        process.stderr.write('\n');
        writePrompt(CONFIRM_PROMPT);
      }
    };

    const onData = (chunk) => {
      buffer += chunk.toString('utf8');
      if (buffer.includes('\u0003')) {
        cancel();
        return;
      }
      let newline = buffer.indexOf('\n');
      while (newline !== -1) {
        pushLine(buffer.slice(0, newline));
        buffer = buffer.slice(newline + 1);
        if (lines.length === 2) {
          process.stderr.write('\n');
          finish(resolveCredentials, { password: lines[0], confirmation: lines[1] });
          return;
        }
        newline = buffer.indexOf('\n');
      }
    };

    const onEnd = () => {
      if (buffer.includes('\u0003')) {
        cancel();
        return;
      }
      if (buffer.length > 0) {
        pushLine(buffer);
        buffer = '';
      }
      process.stderr.write('\n');
      if (lines.length === 0) {
        finish(rejectCredentials, new PasswordInputError('Input ended before the password was entered.'));
      } else {
        finish(rejectCredentials, new PasswordInputError('Input ended before the password was confirmed.'));
      }
    };

    writePrompt(PASSWORD_PROMPT);
    process.on('SIGINT', onSigint);
    process.stdin.on('data', onData);
    process.stdin.on('end', onEnd);
    process.stdin.on('error', onError);
    process.stdin.resume();
  });
}

export async function collectCredentials() {
  if (process.stdin.isTTY) {
    const password = await readNoEchoLine(PASSWORD_PROMPT);
    const confirmation = await readNoEchoLine(CONFIRM_PROMPT);
    return { password, confirmation };
  }
  return readPipedCredentials();
}

export function validateCredentials({ password, confirmation }) {
  if (!password) throw new PasswordInputError('Password is required.');
  if (!confirmation) throw new PasswordInputError('Confirmation is required.');
  if (password.length < 8) throw new PasswordInputError('Password must be at least 8 characters.');
  if (password !== confirmation) throw new PasswordInputError('Passwords do not match.');
  return password;
}

export function generateCredentialEnvironment(password) {
  const sessionSecret = randomBytes(32).toString('hex');
  return [
    `DASHBOARD_PASSWORD_HASH=${hashPassword(password)}`,
    `DASHBOARD_SESSION_SECRET=${sessionSecret}`,
  ].join('\n') + '\n';
}

export async function main() {
  if (process.argv.slice(2).length > 0) {
    throw new PasswordInputError(
      'Password arguments are not accepted. Run without arguments and enter the password interactively.',
    );
  }
  const credentials = await collectCredentials();
  const password = validateCredentials(credentials);
  process.stdout.write(generateCredentialEnvironment(password));
}

const invokedDirectly =
  process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url;

if (invokedDirectly) {
  main().catch((error) => {
    if (error instanceof CancelledError) {
      process.stderr.write('Cancelled.\n');
      process.exitCode = 130;
    } else {
      process.stderr.write(`Error: ${error.message}\n`);
      process.exitCode = 1;
    }
  });
}
