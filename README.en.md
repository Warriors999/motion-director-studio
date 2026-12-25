# Motion Director Studio

**[⬇️ Download latest ZIP](https://github.com/Warriors999/motion-director-studio/releases/latest/download/Motion-Director-Studio.zip)** · **[📖 Quick start](#quick-start)**

Unzip the download and open `dist/index.html` in desktop Chrome. The editor runs offline without Node.js. The interface is in Chinese.

Animate layers, preview mobile interactions, and export individual GIFs, standalone HTML or developer handoff data.

[中文](README.md) · [Changelog](CHANGELOG.md) · [Releases](https://github.com/Warriors999/motion-director-studio/releases)

## Quick start

1. Click 新建 to start a project. Import PNG, JPEG, WebP or GIF layers with 导入图层. Number files from back to front. Full-canvas transparent images preserve placement on the 750 × 1624 stage. Remove the placeholder text when ready.
2. Choose a layer, move the playhead and use ＋ 关键帧 to add keyframes. Edit translation, scale, rotation, opacity and cubic Bézier easing. Each page has a four-second timeline.
3. Use 导出 GIF for a single layer or 开发标注 for JSON with placement and timing. GIF transparency is binary. Re-encoding animated inputs requires ImageDecoder.
4. 保存方案 saves an editable project. 导出 H5 creates a standalone HTML playback file. Tap or swipe up to advance and swipe down to return. Both formats may embed original assets and replacements. Review them before sharing and open only trusted projects.

## Build from source

With Node.js 22 or newer, run `npm ci` and `npm run build`. Open `dist/index.html`.

Run `npx playwright install chromium` and `npm test` to check the editing and export workflow. See [MIT](LICENSE) and [third-party notices](THIRD_PARTY.txt).

## Optional local Vibe Motion link

Use Node.js 22+ to run `node link.cjs` in the extracted folder or `npm start` after installing source dependencies. Open [the local editor](http://127.0.0.1:4178/). Set VIBE_MOTION_DIR to the local Vibe Motion checkout, which defaults to a sibling folder named `vibe motion`. The editor checks compatible timing rules and curves every ten seconds outside the arrangement dialog. Select 动效编排 to audition and apply staggered keyframes. See the [preset schema](README.md#新增兼容预设) for optional motion-director.json. No remote code, Git updates or AI service is used. Existing projects keep their keyframes.
