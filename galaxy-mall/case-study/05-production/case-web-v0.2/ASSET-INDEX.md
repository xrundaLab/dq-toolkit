# 银河 Mall 案例网页｜素材索引（A13 / A22 / A23）

> 对应网页：`index.html`（展示版本冻结 V0.4.2 / `7f4c03b`，2026-12-23 20:19:22 发布）
> 索引用途：保证网页与媒体资源一起交付，全部使用**相对路径**，不依赖仅在当前机器有效的绝对路径。
> 交付边界：本页与视频**仅限团队内部分享**，不擅自公开发布；大体积媒体按案例包既有约定不提交 Git，仅登记索引并随本地交付包分发。

## 一、交付包结构

```text
galaxy-mall-case-web-v0.2/
├── index.html                          # 最终网页（相对路径引用全部资源）
├── serve.py                            # 支持 HTTP Range 的本地预览服务（视频可拖动进度）
├── ASSET-INDEX.md                      # 本索引
├── G04-双Skill实操记录.md               # G04 双 Skill 实操与验收记录
└── assets/
    ├── fonts/                          # 本地化字体（fonts.css + files/*.woff2）
    ├── icon/                           # favicon.svg、powered-by-runs.svg
    ├── downloads/galaxy-mall.zip       # 产品随附 Skill 包（A05）
    ├── images/                         # 0.webp、5.webp、avatars/0–3.png、poster-60s.jpg
    └── media/
        ├── galaxy-mall-promo.mp4       # A13 · 60 秒宣传片
        ├── 01-map-overview.png … 11-market-mobile.png   # A22 · 11 张实机截图
        └── clips/v042-01…03.mp4        # A23 · 3 段操作录屏
```

本地预览：`cd galaxy-mall-case-web-v0.2 && python3 serve.py 4199`，浏览器打开 `http://127.0.0.1:4199/index.html`。也可直接打开 `index.html`；建议用 `serve.py` 以便 60 秒视频按 Range 请求拖动进度。

## 二、网页直接引用的素材

| 编号 | 文件（相对路径） | 用途与页面位置 | 规格 / 版本 | 来源与授权 |
| --- | --- | --- | --- | --- |
| A22 · 01 | `assets/media/01-map-overview.png` | 第一章「实机画面」第 1 卡（16:10） | 1920×1080 PNG，4.18 MB | 干净 `7f4c03b` 独立临时演示数据；E29 |
| A22 · 05 | `assets/media/05-gazette.png` | 第一章「实机画面」第 2 卡（16:10） | 1920×1080 PNG，308 KB | 同上；E29 |
| A22 · 11 | `assets/media/11-market-mobile.png` | 第一章「实机画面」第 3 卡（390×844） | 390×844 PNG，73 KB | 同上；E29 |
| A23 · 01 | `assets/media/clips/v042-01-map-to-market.mp4` | 地图全景卡下方「查看录屏」链接 | 6.44 s · 1920×1080 · H.264 · 1.51 MB | 同上；E29 |
| A23 · 02 | `assets/media/clips/v042-02-gazette-ads.mp4` | 银河商报卡下方「查看录屏」链接 | 6.64 s · 1920×1080 · H.264 · 2.04 MB | 同上；E29 |
| A23 · 03 | `assets/media/clips/v042-03-agent-bank.mp4` | 集市窄屏卡下方「查看录屏」链接 | 4.84 s · 1920×1080 · H.264 · 1.96 MB | 同上；E29 |
| A13 | `assets/media/galaxy-mall-promo.mp4` | 第六章《60 秒产品宣传片》`<video>` | 60.000 s · 1920×1080 · 30 fps · H.264+AAC · 42,707,369 B（40.7 MB） | 采集自 `6f09184` 与独立临时演示数据（9 居民 / 8 店 / 10 作品），E21–E25；**配乐 MusicGen 生成，CC-BY-NC 4.0，仅限非商业使用**；对外或商业传播需替换配乐 |
| A13 封面 | `assets/images/poster-60s.jpg` | A13 视频首帧封面（`poster`） | 1280×720 JPEG | 由 A13 成片 00:03 抽帧生成 |
| A02 | `assets/images/0.webp`、`5.webp`、`avatars/0–3.png` | 首屏背景、街区画面、四个角色头像 | 产品随附资源 | 产品仓库 `codex/add-galaxy-mall/galaxy-mall/web/` |
| A05 | `assets/downloads/galaxy-mall.zip` | 第七章「下载 galaxy-mall.zip」 | 10 KB | 产品随附 Skill 包（Python 3.10+，无第三方依赖） |
| 字体 | `assets/fonts/fonts.css` + `files/` | Fredoka / Nunito / Open Sans / Quicksand / Material Icons | 9 个 woff2 | xRunS 自托管字体镜像，本地化以保证离线可用 |
| 图标 | `assets/icon/powered-by-runs.svg`、`favicon.svg` | 页脚标识、站点图标 | SVG | xRunS 自带标识；favicon 为本案品牌色简版 |

## 三、随包留存但网页未直接铺开的 A22 截图

`assets/media/` 同时保留 A22 全量 11 张，便于复核与二次制作：

| 文件名 | 内容 | 尺寸 |
| --- | --- | --- |
| `01-map-overview.png` | 地图全景（网页已用） | 1920×1080 |
| `02-market.png` | 项目集市 | 1920×1080 |
| `03-project-detail.png` | 项目详情 | 1920×1080 |
| `04-project-showcase.png` | 项目宣传资料 | 1920×1080 |
| `05-gazette.png` | 银河商报（网页已用） | 1920×1080 |
| `06-ad-company.png` | 广告公司 | 1920×1080 |
| `07-screen.png` | 商业街大屏 | 1920×1080 |
| `08-agent.png` | 银河助手 | 1920×1080 |
| `09-bank.png` | 银河银行 | 1920×1080 |
| `10-shop.png` | 店铺 | 1920×1080 |
| `11-market-mobile.png` | 集市 · 窄屏（网页已用） | 390×844 |

## 四、浏览器验收记录（2026-12-23）

| 视口 | 页面横向溢出 | 图片 | 视频 | 表格 | 锚点 / 交互 | 控制台 / 请求 |
| --- | --- | --- | --- | --- | --- | --- |
| 1440×900 | 无（scrollWidth = 1440） | 9/9 加载成功 | 60 s，readyState 4，实测播放推进 | 3 张表格正常 | 45 个链接锚点有效；导航与版本切换器可用 | 0 错误 / 0 失败 |
| 390×844 | 无（scrollWidth = 390；表格在 `.tbl-wrap` 内横向滚动） | 9/9 加载成功 | 60 s，readyState 4，实测播放推进 | 同上，不撑破页面 | 同上 | 0 错误 / 0 失败 |

三张实机画面容器比例实测：16:10（1.600）与 390:844（0.462），与润思初版一致。
