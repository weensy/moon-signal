/**
 * Simple structured logger
 * Outputs timestamped log messages to stdout/stderr
 */

/**
 * Log a message with timestamp and level
 * @param {'info'|'warn'|'error'|'debug'} level
 * @param {string} message
 */
export function log(level, message) {
    const timestamp = new Date().toISOString();
    const prefix = `[${timestamp}] [${level.toUpperCase()}]`;
    const output = `${prefix} ${message}`;

    if (level === 'error') {
        console.error(output);
    } else {
        console.log(output);
    }
}
