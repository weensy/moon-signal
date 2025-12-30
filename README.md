# Moon-Signal

다중 사이트 변경 감지 봇. Playwright를 사용하여 JS 렌더링 페이지를 모니터링합니다.

## Features

- 🎭 Playwright + headless Chromium
- 🔍 다중 사이트 모니터링
- 🔔 사이트별 Slack 웹훅
- ⚠️ 공통 에러 웹훅
- 🔄 자동 재시도 (3회, 5초 간격)
- 📁 사이트별 상태 파일
- 🔒 동시 실행 방지 (lockfile)

## Requirements

- Node.js 18+
- Linux server (Lightsail)

## Installation

```bash
git clone <your-repo-url>
cd moon-signal
npm install
npx playwright install chromium
```

## Configuration

### 1. Configuration Files 생성

```bash
# Example 파일을 실제 설정 파일로 복사
cp sites.json.example sites.json
cp .env.example .env
```

### 2. sites.json - 사이트별 설정 편집

```json
[
  {
    "id": "x9999",
    "name": "X9999",
    "url": "https://www.31sumai.com/attend/X9999/",
    "webhookUrl": "https://hooks.slack.com/services/...",
    "selectors": {
      "title": [".title1", "title2"],
      "status": [".event", ".no_event"]
    }
  }
]
```

### 3. .env - 환경 변수 편집

```bash
# Required
ERROR_WEBHOOK_URL=https://hooks.slack.com/services/YOUR/ALERT/WEBHOOK

# Optional
NAVIGATION_TIMEOUT_MS=30000
WAIT_AFTER_LOAD_MS=3000
MAX_RETRIES=3
RETRY_DELAY_MS=5000
```

## Usage

### Manual Run

```bash
ERROR_WEBHOOK_URL="https://hooks.slack.com/..." npm start
```

### Cron Setup (Every 1 Minute)

```bash
crontab -e

# Add:
* * * * * cd /home/ubuntu/moon-signal && source .env && /usr/bin/node src/monitor.js >> /var/log/moon-signal.log 2>&1
```

## Project Structure

```
moon-signal/
├── src/
│   ├── config.js      # 설정 로더
│   ├── logger.js      # 로깅
│   ├── lock.js        # 동시 실행 방지
│   ├── state.js       # 상태 저장
│   ├── scraper.js     # DOM 추출
│   ├── notifier.js    # 웹훅 전송
│   └── monitor.js     # 메인
├── sites.json         # 사이트 설정
├── data/              # 상태 파일 (gitignored)
│   ├── x2571.json
│   └── monitor.lock
└── .env
```

## Webhook Payloads

### Change Notification

```
【🔊予約ページの更新を検知しました】
📌 タイトル: `物件名`
📅 状態: `予約受付中: 12/1〜12/31`
@channel
🔗 https://...
```

### Error Notification

```
【⚠️ 情報取得失敗】
🔴 サイト: `X2571`
🔴 エラー内容: `timeout`
🔗 https://...
```

## Exit Codes

| Code | Meaning |
|------|---------|
| 0 | Success |
| 1 | Runtime error |
| 2 | Configuration error |
| 3 | Lock acquisition failed |

## Adding a New Site

1. `sites.json`에 새 사이트 추가
2. 끝! (재시작 필요 없음, 다음 cron 실행 시 적용)

## Lightsail Setup

```bash
# Install Node.js 18+
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# Install Playwright dependencies
sudo npx playwright install-deps chromium
```

## License

MIT
