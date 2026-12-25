# Motion Director Studio · 动效工作台

**[⬇️ 直接下载最新版 ZIP](https://github.com/Warriors999/motion-director-studio/releases/latest/download/Motion-Director-Studio.zip)**　｜　**[📖 使用教程](#使用教程)**

解压后用桌面 Chrome 打开 `dist/index.html`，即可离线使用。无需安装 Node.js。

给图片和文字添加关键帧，预演多页交互，导出单层 GIF、独立 H5 和开发标注。

[English](README.en.md) · [更新记录](CHANGELOG.zh.md) · [历史版本](https://github.com/Warriors999/motion-director-studio/releases) · [MIT](LICENSE) · [第三方许可](THIRD_PARTY.txt)

## 使用教程

### 试做一个旋转光环

1. 选中「光环」，点击时间轴左侧的回到起点按钮，添加关键帧。
2. 在关键帧轨道上双击 1 秒处，将旋转设为 180°。返回上一帧，调整通向下一帧的曲线。
3. 按空格预览。在「导演台」导出当前图层 GIF，或打开「开发标注」下载包含画板坐标、导出边界和缓动参数的 JSON。

### 换成自己的图层

- 点击「新建」，再点「导入图层」。图片按文件名自然顺序从底到顶排列，建议用 01、02 编号。支持 PNG、JPEG、WebP 和 GIF，每张最多 15 MB。删除不需要的占位文字即可。
- 画板为 750 × 1624 px。设计工具中按相同画板范围导出的透明 PNG 会保持相对位置。裁切过的图片默认居中，可修改 X、Y、宽和高。点选模式下按住 Alt 点击可以切换重叠图层。
- 每页时间轴为 4 秒。可添加画板、文字、入场预设和关键帧。全屏预演时点击或上滑前进，下滑返回，Esc 退出。
- 「保存方案」下载可继续编辑的 JSON。「导出 H5」生成独立播放网页。两者均可能包含原图、替换图和文字，请先检查再分享。仅打开可信来源的方案。

## 能力边界

GIF 导出针对单个图层，透明度只有开和关。柔光、半透明效果建议选择实色底。编辑动态 GIF 后重新编码需要浏览器支持 ImageDecoder。大型图层超出内存保护限制时可降低帧率或选择半尺寸。当前不直接解析 Sketch 或 AE 工程。

## Vibe Motion 本地联动

如需自动读取 [Vibe Motion](https://github.com/Warriors999/vibe-motion) 的本地规则，请先安装 Node.js 22 或更高版本。

- **免构建 ZIP**　进入含有 `link.cjs` 的解压目录，运行 `node link.cjs`。
- **源码版**　安装依赖后运行 `npm start`，macOS 也可双击 `启动动态工作台.command`。

保持终端运行，打开 [本地联动工作台](http://127.0.0.1:4178/)。直接打开 HTML 时使用内置方案。

默认读取同级的 `vibe motion` 目录，也可执行 `VIBE_MOTION_DIR="/path/to/vibe motion" node link.cjs`。工作台只在本机回环地址提供编辑器和参数。无需复制素材或加载其他项目的脚本。

点击左侧「动效编排」，选择轻柔上移、弹性落位、侧滑回正或联动曲线。勾选当前画板图层，调整强度、时长和错峰。预演不会提交修改。应用会替换所选层的原预设与关键帧，支持整体撤销。时间轴上的新色条支持整体移动和拉伸。每页最长 4 秒，图层较多时自动压缩错峰间隔。

工作台打开时每 10 秒检查本地 VERSION、PROMPTS.md 的四参数曲线表和 P05 按 30 fps 换算的错峰间隔。编排面板打开时暂停更新。只接受兼容格式，读取失败时沿用缓存或内置方案。更新仅影响之后的编排。不会自动拉取 GitHub、执行外部代码、调用模型或修改已保存的工程。

### 新增兼容预设

在 Vibe Motion 根目录可选放置 `motion-director.json`。例如

```json
{"schema":1,"presets":[{"name":"轻推","frames":[
  {"at":0,"x":-35,"alpha":0,"bez":[0.16,1,0.3,1]},
  {"at":0.75,"x":3},{"at":1,"x":0}
]}]}
```

每个预设 2 至 60 帧，at 从 0 严格递增到 1，间隔至少 0.01。可指定 x、y（像素）、angle（度）、zoom 和 alpha（百分比）、bez（四个贝塞尔参数）。需要新渲染器的特效需另写适配。面板内导出的是另一种用途的 JSON，按当前图层 ID 保存毫秒关键帧，适合在同一个工程中往返修改，不含图像与文案。

## 从源码构建

使用 Node.js 22 或更高版本，在仓库根目录执行

```sh
npm ci
npm run build
```

用桌面 Chrome 打开 `dist/index.html`。

## 验证

```sh
npx playwright install chromium
npm test
```

已安装 Chrome 的 macOS 或 Linux 用户也可直接执行 `CHROME=1 npm test`。测试覆盖关键帧、曲线、开发标注、GIF 下载和重新导入、方案载入与 H5 回放。构建和测试产物均位于 dist 目录。
