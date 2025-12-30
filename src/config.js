/**
 * Configuration loader
 * Reads from environment variables and sites.json
 */

import 'dotenv/config';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = resolve(__dirname, '..');

/**
 * Load sites configuration from sites.json
 */
function loadSites() {
    const sitesPath = process.env.SITES_FILE || resolve(ROOT_DIR, 'sites.json');

    try {
        const data = readFileSync(sitesPath, 'utf-8');
        const sites = JSON.parse(data);

        if (!Array.isArray(sites) || sites.length === 0) {
            console.error('[CONFIG] sites.json must be a non-empty array');
            process.exit(2);
        }

        // Validate each site
        for (const site of sites) {
            if (!site.id || !site.url || !site.webhookUrl) {
                console.error(`[CONFIG] Site missing required fields (id, url, webhookUrl):`, site);
                process.exit(2);
            }
        }

        return sites;
    } catch (err) {
        if (err.code === 'ENOENT') {
            console.error(`[CONFIG] Sites file not found: ${sitesPath}`);
        } else {
            console.error(`[CONFIG] Failed to load sites.json: ${err.message}`);
        }
        process.exit(2);
    }
}

function getConfig() {
    const errorWebhookUrl = process.env.ERROR_WEBHOOK_URL;

    if (!errorWebhookUrl) {
        console.error('[CONFIG] Missing required environment variable: ERROR_WEBHOOK_URL');
        process.exit(2);
    }

    return {
        // Sites configuration
        sites: loadSites(),

        // Common error webhook
        errorWebhookUrl,

        // Timeouts (in milliseconds)
        navigationTimeout: parseInt(process.env.NAVIGATION_TIMEOUT_MS, 10) || 30000,
        waitAfterLoad: parseInt(process.env.WAIT_AFTER_LOAD_MS, 10) || 3000,

        // Retry settings
        maxRetries: parseInt(process.env.MAX_RETRIES, 10) || 3,
        retryDelay: parseInt(process.env.RETRY_DELAY_MS, 10) || 5000,

        // Browser settings
        userAgent:
            process.env.USER_AGENT ||
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',

        // State directory
        dataDir: process.env.DATA_DIR || resolve(ROOT_DIR, 'data'),

        // Lock settings
        lockFile: process.env.LOCK_FILE || resolve(ROOT_DIR, 'data', 'monitor.lock'),
        lockTimeout: parseInt(process.env.LOCK_TIMEOUT_MS, 10) || 5 * 60 * 1000,
    };
}

export const config = getConfig();
