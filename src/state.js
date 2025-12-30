/**
 * State persistence layer
 * Handles per-site state files with title and status
 */

import { readFile, writeFile, mkdir, rename, unlink } from 'node:fs/promises';
import { join } from 'node:path';
import { config } from './config.js';

/**
 * Get state file path for a site
 * @param {string} siteId
 */
function getStateFilePath(siteId) {
    return join(config.dataDir, `${siteId}.json`);
}

/**
 * Load the previous state for a site
 * @param {string} siteId
 * @returns {Promise<{title: string|null, status: string|null, timestamp: string|null}>}
 */
export async function loadState(siteId) {
    try {
        const filePath = getStateFilePath(siteId);
        const data = await readFile(filePath, 'utf-8');
        const state = JSON.parse(data);
        return {
            title: state.title ?? null,
            status: state.status ?? null,
            timestamp: state.timestamp ?? null,
        };
    } catch (err) {
        if (err.code === 'ENOENT') {
            return { title: null, status: null, timestamp: null };
        }
        throw err;
    }
}

/**
 * Save the current state for a site
 * @param {string} siteId
 * @param {string} title
 * @param {string} status
 */
export async function saveState(siteId, title, status) {
    const state = {
        title,
        status,
        timestamp: new Date().toISOString(),
    };

    const filePath = getStateFilePath(siteId);
    const tempFile = `${filePath}.tmp`;

    await mkdir(config.dataDir, { recursive: true });
    await writeFile(tempFile, JSON.stringify(state, null, 2), 'utf-8');
    await rename(tempFile, filePath);
}

/**
 * Clear state for a site
 * @param {string} siteId
 */
export async function clearState(siteId) {
    try {
        await unlink(getStateFilePath(siteId));
    } catch (err) {
        if (err.code !== 'ENOENT') {
            throw err;
        }
    }
}
