/**
 * DOM Scraper with fallback selectors
 * Matches the extraction logic from the Python script
 */

import { log } from './logger.js';

/**
 * Extract text from an element using fallback selectors
 * @param {import('playwright').Page} page
 * @param {string[]} selectors - Array of CSS selectors to try in order
 * @param {string} fieldName - For logging purposes
 * @returns {Promise<{value: string|null, selector: string|null}>}
 */
async function extractWithFallback(page, selectors, fieldName) {
    for (const selector of selectors) {
        try {
            const element = await page.$(selector);
            if (element) {
                const text = await element.innerText({ timeout: 5000 });
                if (text && text.trim()) {
                    log('debug', `${fieldName}: Found with selector "${selector}"`);
                    return { value: text.trim(), selector };
                }
            }
        } catch (err) {
            log('debug', `${fieldName}: Selector "${selector}" failed: ${err.message}`);
        }
    }
    return { value: null, selector: null };
}

/**
 * Scrape a site for title and status
 * Matches the Python script's extraction logic
 * 
 * @param {import('playwright').Page} page
 * @param {object} site - Site configuration
 * @returns {Promise<{title: string, status: string, success: boolean}>}
 */
export async function scrapeSite(page, site) {
    const selectors = site.selectors || {
        title: ['.event_ttl', 'h1.ttl01'],
        status: ['.event_period', '.attend_form_no_event p.tac'],
    };

    // Extract title
    let title;
    const titleResult = await extractWithFallback(page, selectors.title, 'Title');

    if (titleResult.value) {
        title = titleResult.value;
    } else {
        title = '物件名取得不可';
    }

    // Extract status
    let status;
    const statusResult = await extractWithFallback(page, selectors.status, 'Status');

    if (statusResult.value) {
        // Determine if it's active or stopped based on which selector matched
        if (statusResult.selector === selectors.status[0]) {
            // Primary selector (.event_period) = active
            status = `予約受付中: ${statusResult.value}`;
        } else {
            // Fallback selector = stopped
            status = `予約停止中: ${statusResult.value}`;
        }
    } else {
        status = '予約状態取得不可';
    }

    // Check if extraction was successful (no "取得不可" in results)
    const success = !title.includes('取得不可') && !status.includes('取得不可');

    return { title, status, success };
}
