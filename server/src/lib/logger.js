const LEVELS = { error: 0, warn: 1, info: 2, debug: 3 };

let currentLevel = LEVELS[process.env.LOG_LEVEL || 'info'] ?? LEVELS.info;

export function setLogLevel(level) {
  if (level in LEVELS) currentLevel = LEVELS[level];
}

function emit(level, ...args) {
  if (LEVELS[level] > currentLevel) return;
  const prefix = new Date().toISOString();
  const fn = level === 'error' ? console.error : level === 'warn' ? console.warn : console.log;
  fn(`[${prefix}] [${level.toUpperCase()}]`, ...args);
}

export const logger = {
  error: (...a) => emit('error', ...a),
  warn: (...a) => emit('warn', ...a),
  info: (...a) => emit('info', ...a),
  debug: (...a) => emit('debug', ...a),
};
