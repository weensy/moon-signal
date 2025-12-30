/**
 * Lockfile manager for preventing concurrent executions
 * Critical for cron-based execution every minute
 */

import { readFile, writeFile, mkdir, unlink, stat } from 'node:fs/promises';
import { dirname } from 'node:path';
import { config } from './config.js';
import { log } from './logger.js';

/**
 * Acquire an exclusive lock
 * @returns {Promise<boolean>} true if lock acquired, false if already locked
 */
export async function acquireLock() {
    const dir = dirname(config.lockFile);
    await mkdir(dir, { recursive: true });

    try {
        // Check if lock exists and is stale
        const lockData = await readFile(config.lockFile, 'utf-8').catch(() => null);

        if (lockData) {
            const { pid, timestamp } = JSON.parse(lockData);
            const lockAge = Date.now() - new Date(timestamp).getTime();

            // Check if lock is stale (older than timeout)
            if (lockAge > config.lockTimeout) {
                log('warn', `Stale lock detected (age: ${Math.round(lockAge / 1000)}s, pid: ${pid}). Removing...`);
                await unlink(config.lockFile);
            } else {
                // Check if process is still running
                try {
                    process.kill(pid, 0); // Signal 0 = check if process exists
                    log('warn', `Another instance is running (pid: ${pid}). Exiting.`);
                    return false;
                } catch {
                    // Process not running, lock is orphaned
                    log('warn', `Orphaned lock detected (pid: ${pid} not running). Removing...`);
                    await unlink(config.lockFile);
                }
            }
        }

        // Create new lock
        const lockContent = {
            pid: process.pid,
            timestamp: new Date().toISOString(),
        };

        await writeFile(config.lockFile, JSON.stringify(lockContent, null, 2), {
            flag: 'wx', // Exclusive create - fails if file exists
        });

        log('debug', `Lock acquired (pid: ${process.pid})`);
        return true;
    } catch (err) {
        if (err.code === 'EEXIST') {
            // Race condition: another process created the lock
            log('warn', 'Lock acquisition failed (race condition). Exiting.');
            return false;
        }
        throw err;
    }
}

/**
 * Release the lock
 */
export async function releaseLock() {
    try {
        await unlink(config.lockFile);
        log('debug', 'Lock released');
    } catch (err) {
        if (err.code !== 'ENOENT') {
            log('error', `Failed to release lock: ${err.message}`);
        }
    }
}
