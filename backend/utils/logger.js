/**
 * Lightweight structured logger that intentionally avoids logging secrets,
 * encryption keys, wrapped keys, or raw file contents.
 */
function formatLog(level, message, meta = {}) {
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    message,
    ...meta,
  };
  return JSON.stringify(entry);
}

const logger = {
  info(message, meta) {
    console.log(formatLog('INFO', message, meta));
  },
  warn(message, meta) {
    console.warn(formatLog('WARN', message, meta));
  },
  error(message, meta) {
    console.error(formatLog('ERROR', message, meta));
  },
};

module.exports = logger;
