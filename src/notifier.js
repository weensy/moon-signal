/**
 * Webhook notification handler
 * Handles both site-specific change notifications and common error notifications
 */

import { config } from './config.js';
import { log } from './logger.js';

/**
 * Send a change notification to the site's webhook (Slack format)
 * @param {object} site - Site configuration
 * @param {{title: string, status: string}} oldState
 * @param {{title: string, status: string}} newState
 */
export async function sendChangeNotification(site, oldState, newState) {
    const message = {
        text: [
            '【:loudspeaker:予約ページの更新を検知しました】',
            `:pushpin: タイトル: \`${newState.title}\``,
            `:date: 状態: \`${newState.status}\``,
            '<!channel>',
            `:link: ${site.url}`,
        ].join('\n'),
    };

    log('info', `[${site.id}] Sending change notification...`);

    try {
        const response = await fetch(site.webhookUrl, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(message),
        });

        if (!response.ok) {
            const text = await response.text().catch(() => '(no body)');
            log('error', `[${site.id}] Webhook responded with ${response.status}: ${text}`);
            return false;
        }

        log('info', `[${site.id}] Change notification sent successfully`);
        return true;
    } catch (err) {
        log('error', `[${site.id}] Failed to send notification: ${err.message}`);
        return false;
    }
}

/**
 * Send an error notification to the common error webhook
 * @param {object} site - Site configuration
 * @param {string} errorInfo - Error details
 */
export async function sendErrorNotification(site, errorInfo) {
    const message = {
        text: [
            '【:warning: 情報取得失敗】',
            `:red_circle: サイト: \`${site.name || site.id}\``,
            `:red_circle: エラー内容: \`${errorInfo}\``,
            `:link: ${site.url}`,
        ].join('\n'),
    };

    log('warn', `[${site.id}] Sending error notification...`);

    try {
        const response = await fetch(config.errorWebhookUrl, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(message),
        });

        if (!response.ok) {
            log('error', `[${site.id}] Error webhook responded with ${response.status}`);
            return false;
        }

        log('info', `[${site.id}] Error notification sent`);
        return true;
    } catch (err) {
        log('error', `[${site.id}] Failed to send error notification: ${err.message}`);
        return false;
    }
}
