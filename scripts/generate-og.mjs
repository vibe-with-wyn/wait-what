import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const outPath = path.resolve(process.cwd(), 'public', 'og-card.png');
const htmlPath = path.join(os.tmpdir(), `waitwhat-og-${Date.now()}.html`);

const candidates = [
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files\\BraveSoftware\\Brave-Browser\\Application\\brave.exe',
];

const browser = candidates.find((p) => fs.existsSync(p));
if (!browser) {
  console.error('No Chromium-based browser found to render public/og-card.png');
  process.exit(1);
}

const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link
    href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@500;600;700;800&display=swap"
    rel="stylesheet"
  />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      width: 1200px;
      height: 630px;
      overflow: hidden;
      background: #111110;
      color: #F3F1EC;
      font-family: "Plus Jakarta Sans", "Segoe UI", sans-serif;
      -webkit-font-smoothing: antialiased;
    }
    .frame {
      position: relative;
      width: 1200px;
      height: 630px;
      padding: 56px 64px;
      display: grid;
      grid-template-columns: 1.12fr 0.88fr;
      gap: 48px;
      align-items: center;
      background-color: #111110;
      background-image:
        linear-gradient(to right, rgba(243, 241, 236, 0.03) 1px, transparent 1px),
        linear-gradient(to bottom, rgba(243, 241, 236, 0.03) 1px, transparent 1px);
      background-size: 48px 48px;
    }
    .border-frame {
      position: absolute;
      inset: 20px;
      border: 1px solid #2A2722;
      border-radius: 14px;
      pointer-events: none;
    }
    .top-bar-accent {
      position: absolute;
      top: 20px;
      left: 64px;
      width: 140px;
      height: 3px;
      background: #FF7849;
    }
    .left {
      display: flex;
      flex-direction: column;
      gap: 24px;
      z-index: 2;
    }
    .brand-row {
      display: flex;
      align-items: center;
      gap: 18px;
    }
    .logo-box {
      width: 68px;
      height: 68px;
      border-radius: 12px;
      border: 1px solid #33302A;
      background: #1B1A18;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .brand-text h1 {
      font-size: 56px;
      font-weight: 800;
      letter-spacing: -0.035em;
      line-height: 1;
      color: #F3F1EC;
    }
    .brand-tag {
      margin-top: 8px;
      font-family: "JetBrains Mono", monospace;
      font-size: 14px;
      color: #FF7849;
      letter-spacing: 0.01em;
    }
    .headline {
      font-size: 27px;
      font-weight: 600;
      line-height: 1.35;
      letter-spacing: -0.02em;
      color: #F3F1EC;
      max-width: 540px;
    }
    .headline span {
      color: #A6A095;
      font-weight: 500;
    }
    .chips {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
    }
    .chip {
      font-family: "JetBrains Mono", monospace;
      font-size: 12px;
      font-weight: 600;
      letter-spacing: 0.06em;
      padding: 6px 11px;
      border-radius: 5px;
      border: 1px solid #33302A;
      background: #1B1A18;
      color: #D7D2C8;
    }
    .chip-accent {
      border-color: rgba(255, 120, 73, 0.38);
      background: rgba(255, 120, 73, 0.12);
      color: #FF7849;
    }
    .chip-sage {
      border-color: rgba(82, 199, 154, 0.38);
      background: rgba(82, 199, 154, 0.12);
      color: #52C79A;
    }
    .meta-footer {
      margin-top: 8px;
      padding-top: 18px;
      border-top: 1px solid #262420;
      display: flex;
      align-items: center;
      gap: 14px;
      font-family: "JetBrains Mono", monospace;
      font-size: 13px;
      color: #8A8479;
    }
    .meta-footer strong {
      color: #D7D2C8;
      font-weight: 500;
    }
    .sep {
      color: #48433B;
    }

    /* Right editorial UI card preview */
    .preview-card {
      z-index: 2;
      background: #1B1A18;
      border: 1px solid #33302A;
      border-radius: 14px;
      padding: 26px;
      display: flex;
      flex-direction: column;
      gap: 16px;
      box-shadow: 0 24px 60px rgba(0, 0, 0, 0.45);
    }
    .card-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }
    .cat-tag {
      font-family: "JetBrains Mono", monospace;
      font-size: 11px;
      font-weight: 600;
      letter-spacing: 0.06em;
      padding: 4px 8px;
      border-radius: 4px;
      border: 1px solid rgba(255, 120, 73, 0.35);
      background: rgba(255, 120, 73, 0.12);
      color: #FF7849;
    }
    .toggle-mock {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 12px;
      font-weight: 600;
      color: #52C79A;
    }
    .switch-track {
      width: 36px;
      height: 20px;
      border-radius: 5px;
      background: #52C79A;
      padding: 2px;
      display: flex;
      justify-content: flex-end;
      align-items: center;
    }
    .switch-thumb {
      width: 16px;
      height: 16px;
      border-radius: 3px;
      background: #0F1714;
    }
    .card-title {
      font-size: 20px;
      font-weight: 700;
      letter-spacing: -0.02em;
      line-height: 1.3;
      color: #F3F1EC;
    }
    .panel {
      border-radius: 9px;
      padding: 14px 16px;
    }
    .panel-reality {
      background: #23211D;
      border: 1px solid #33302A;
    }
    .panel-simple {
      background: rgba(82, 199, 154, 0.1);
      border: 1px solid rgba(82, 199, 154, 0.34);
    }
    .panel-label {
      font-family: "JetBrains Mono", monospace;
      font-size: 10px;
      font-weight: 600;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      margin-bottom: 6px;
    }
    .panel-reality .panel-label { color: #FF7849; }
    .panel-simple .panel-label { color: #52C79A; }
    .panel-body {
      font-size: 13.5px;
      line-height: 1.5;
      color: #D7D2C8;
    }
    .card-footer {
      padding-top: 14px;
      border-top: 1px solid #2A2722;
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-family: "JetBrains Mono", monospace;
      font-size: 11px;
      color: #8A8479;
    }
    .mini-btns {
      display: flex;
      gap: 8px;
    }
    .mini-btn {
      padding: 6px 10px;
      border-radius: 6px;
      border: 1px solid #33302A;
      background: #141311;
      color: #E5E1D8;
      font-family: "Plus Jakarta Sans", sans-serif;
      font-size: 11px;
      font-weight: 600;
    }
  </style>
</head>
<body>
  <div class="frame">
    <div class="border-frame"></div>
    <div class="top-bar-accent"></div>

    <div class="left">
      <div class="brand-row">
        <div class="logo-box">
          <svg viewBox="0 0 64 64" width="48" height="48" fill="none">
            <rect width="64" height="64" rx="10" fill="#111110"/>
            <path d="M12 20L18.5 44L25.5 29L32.5 44L39 20" stroke="#F9F8F4" stroke-width="4.5" stroke-linecap="square" stroke-linejoin="miter"/>
            <path d="M44 21H52V31L48.5 33.5V37" stroke="#FF7849" stroke-width="4.2" stroke-linecap="square" stroke-linejoin="miter"/>
            <rect x="46.2" y="41.5" width="4.6" height="4.6" rx="1" fill="#FF7849"/>
          </svg>
        </div>
        <div class="brand-text">
          <h1>WaitWhat</h1>
          <div class="brand-tag">oh great, another new term</div>
        </div>
      </div>

      <p class="headline">
        Personal radar for new agent skills, stacks, terms, and IT debates.
        <span>Zero AI hype, daily push alerts, and instant plain-English mode.</span>
      </p>

      <div class="chips">
        <span class="chip chip-accent">SKILLS</span>
        <span class="chip">TECHNIQUES</span>
        <span class="chip">TERMS</span>
        <span class="chip">HOT TOPICS</span>
        <span class="chip chip-sage">PLAIN ENGLISH</span>
      </div>

      <div class="meta-footer">
        <strong>PWA + Web Push</strong>
        <span class="sep">/</span>
        <span>last30days + Gemini</span>
        <span class="sep">/</span>
        <span>$0 Cloudflare</span>
      </div>
    </div>

    <div class="preview-card">
      <div class="card-top">
        <span class="cat-tag">SKILL · GITHUB</span>
        <div class="toggle-mock">
          <span>Plain English</span>
          <div class="switch-track"><div class="switch-thumb"></div></div>
        </div>
      </div>

      <div class="card-title">Agent Skills, Context Compaction &amp; Harness Patterns</div>

      <div class="panel panel-reality">
        <div class="panel-label">The Reality</div>
        <div class="panel-body">
          Humanized summaries pulled from the last 30 days of HN, GitHub, Reddit, and Bluesky with clear tradeoffs and install commands.
        </div>
      </div>

      <div class="panel panel-simple">
        <div class="panel-label">Confused? Simple Mode</div>
        <div class="panel-body">
          Flip one switch for an instant jargon-free explanation and everyday analogy. Works offline with zero extra API calls.
        </div>
      </div>

      <div class="card-footer">
        <span>08:30 AM daily push</span>
        <div class="mini-btns">
          <span class="mini-btn">Got it</span>
          <span class="mini-btn">Save</span>
        </div>
      </div>
    </div>
  </div>
</body>
</html>
`;

fs.writeFileSync(htmlPath, html, 'utf8');

try {
  execFileSync(
    browser,
    [
      '--headless=new',
      '--disable-gpu',
      '--hide-scrollbars',
      '--force-device-scale-factor=1',
      '--window-size=1200,630',
      '--virtual-time-budget=3000',
      `--screenshot=${outPath}`,
      pathToFileURL(htmlPath).href,
    ],
    { stdio: 'pipe', timeout: 25000 }
  );
  const stat = fs.statSync(outPath);
  console.log(`Generated public/og-card.png (${stat.size} bytes) using ${path.basename(browser)}`);
} finally {
  fs.rmSync(htmlPath, { force: true });
}
