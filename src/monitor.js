/**
 * Moon-Signal: Multi-Site Change Monitoring Bot
 * Main entry point
 *
 * Workflow:
 * 1. Acquire lock (prevent concurrent runs)
 * 2. Launch browser
 * 3. For each site:
 *    a. Navigate to URL with retries
 *    b. Extract title and status
 *    c. Compare with previous state
 *    d. Send notification if changed
 *    e. Save new state
 * 4. Cleanup and exit
 */

import { chromium } from 'playwright';
import { config } from './config.js';
import { loadState, saveState } from './state.js';
import { sendChangeNotification, sendErrorNotification } from './notifier.js';
import { scrapeSite } from './scraper.js';
import { acquireLock, releaseLock } from './lock.js';
import { log } from './logger.js';

let browser = null;

/**
 * Graceful shutdown handler
 */
async function cleanup(exitCode = 0) {
    if (browser) {
        log('info', 'Closing browser...');
        await browser.close().catch((err) => {
            log('error', `Failed to close browser: ${err.message}`);
        });
        browser = null;
    }

    await releaseLock();
    process.exit(exitCode);
}

// Signal handlers
process.on('SIGINT', () => {
    log('info', 'Received SIGINT, shutting down...');
    cleanup(0);
});

process.on('SIGTERM', () => {
    log('info', 'Received SIGTERM, shutting down...');
    cleanup(0);
});

process.on('uncaughtException', (err) => {
    log('error', `Uncaught exception: ${err.message}`);
    cleanup(1);
});

process.on('unhandledRejection', (reason) => {
    log('error', `Unhandled rejection: ${reason}`);
    cleanup(1);
});

/**
 * Process a single site with retry logic
 * @param {import('playwright').BrowserContext} context
 * @param {object} site
 */
async function processSite(context, site) {
    log('info', `[${site.id}] Processing: ${site.url}`);

    let lastError = null;

    // Retry loop
    for (let attempt = 1; attempt <= config.maxRetries; attempt++) {
        try {
            const page = await context.newPage();

            try {
                // Navigate
                await page.goto(site.url, {
                    waitUntil: 'networkidle',
                    timeout: config.navigationTimeout,
                });

                // Wait for dynamic content
                await page.waitForTimeout(config.waitAfterLoad);

                // Scrape
                const result = await scrapeSite(page, site);

                if (result.success) {
                    log('info', `[${site.id}] Title: "${result.title}"`);
                    log('info', `[${site.id}] Status: "${result.status}"`);

                    // Load previous state
                    const prevState = await loadState(site.id);

                    if (prevState.title === null) {
                        // First run
                        log('info', `[${site.id}] First run - saving initial state`);
                        await saveState(site.id, result.title, result.status);
                    } else if (prevState.title !== result.title || prevState.status !== result.status) {
                        // Change detected
                        log('info', `[${site.id}] *** CHANGE DETECTED ***`);
                        await sendChangeNotification(site, prevState, result);
                        await saveState(site.id, result.title, result.status);
                    } else {
                        log('info', `[${site.id}] No change`);
                    }

                    return; // Success - exit retry loop
                }

                // Extraction failed but no exception
                lastError = `title=${result.title}, status=${result.status}`;
            } finally {
                await page.close();
            }
        } catch (err) {
            lastError = err.message;
        }

        if (attempt < config.maxRetries) {
            log('warn', `[${site.id}] Attempt ${attempt}/${config.maxRetries} failed, retrying in ${config.retryDelay / 1000}s...`);
            await new Promise((r) => setTimeout(r, config.retryDelay));
        }
    }

    // All retries failed
    log('error', `[${site.id}] All retries failed: ${lastError}`);
    await sendErrorNotification(site, lastError);
    // Don't update state on error - preserve last known good state
}

/**
 * Main monitoring function
 */
async function monitor() {
    log('info', '=== Moon-Signal starting ===');
    log('info', `Sites to monitor: ${config.sites.length}`);

    // Acquire lock
    const lockAcquired = await acquireLock();
    if (!lockAcquired) {
        process.exit(3);
    }

    try {
        // Launch browser
        log('info', 'Launching browser...');
        browser = await chromium.launch({
            headless: true,
            args: [
                '--disable-dev-shm-usage',
                '--no-sandbox',
                '--disable-setuid-sandbox',
                '--disable-gpu',
            ],
        });

        const context = await browser.newContext({
            userAgent: config.userAgent,
            viewport: { width: 1280, height: 720 },
        });

        // Process each site
        for (const site of config.sites) {
            await processSite(context, site);
        }

        log('info', '=== Moon-Signal completed ===');
        await cleanup(0);
    } catch (err) {
        log('error', `Monitor failed: ${err.message}`);
        log('error', err.stack);
        await cleanup(1);
    }
}

// Run
monitor();
