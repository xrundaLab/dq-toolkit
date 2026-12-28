# V0.2 配乐与许可说明｜Music & Licensing

> **原则**：V0.2 新视频配乐优先采用**明确允许商业使用**的素材，避免后续传播范围变化时返工。本文件只记录选型口径与已核验许可，不预置未经核验的具体曲目。

## 一、既有素材能否沿用

| 素材 | 来源 / 许可 | V0.2 结论 |
| --- | --- | --- |
| A17 `bgm/track.wav`（MusicGen `facebook/musicgen-small` 本地生成） | **CC-BY-NC 4.0，仅限非商业用途**（E23、A17） | **不沿用**。虽为内部分享，但「可能用于对外或商业传播」时存在授权风险；保留在 60 秒宣传片历史版本内并标注边界 |
| A17 `assets/sfx/`（5 个实际使用的 whoosh / pop / riser / impact-bass-1） | Pixabay Content License：可免费商用、可改编、可随成片再分发，无需署名（已核验 [Pixabay Content License Summary](https://pixabay.com/service/license-summary/)） | **可沿用**，逐条登记于 `assets/sfx/CREDITS.md` |
| A18 `NotoSansSC-VF.ttf` | SIL Open Font License 1.1 | **可沿用** |
| A18 `gsap.min.js` 3.15.0 | GSAP 标准许可（本地化用于离线渲染） | **可沿用** |
| 旁白 Edge `zh-CN-XiaoxiaoNeural` | 合成语音（联网合成，成片播放不依赖网络） | **可沿用**；不冒充真人录音 |

## 二、V0.2 配乐候选来源（按商用清晰度排序）

1. **Pixabay Music**（首选）：适用 [Pixabay Content License](https://pixabay.com/service/license-summary/)——免费使用、允许商业用途、无需署名、可改编；限制为不得将素材原样单独售卖/分发，不得将可识别商标用于相关商品服务，不得作误导性使用。下载时仍须逐曲确认页面标注，避开含可识别商标或人声采样的曲目。
2. **YouTube Audio Library**：标明「可商用」的曲目，按页面说明留存授权信息；注意部分曲目要求署名。
3. **CC0 / 公共领域曲目**（如 Freesound 上明确标 CC0 的纯音乐）：无署名要求，便于长期复用。

**选型规格**：100–110 BPM、温暖克制的氛围电子 / 轻钢琴铺底、无人声、可循环 11–12 分钟；垫在旁白下约 0.12–0.16 音量；成片响度目标 -16 LUFS 左右、真峰值 ≤ -1.0 dBFS（沿用 60 秒宣传片验收口径）。

## 四、V0.1 初版实际选型（2026-12-23）

- **实际采用**：原创程序化生成的氛围配乐 `original-underscore.wav`（100 BPM、Dmaj7–Bm7–Gmaj7–A6 循环、温暖铺底 + 轻拨弦 + 克制低频脉冲、无人声、690 s），由 `galaxy-mall-share-v0.1/tools/make_bgm.py` 固定随机种子生成。
- **授权边界**：本片原创生成，无第三方曲库授权限制，可商用、可随成片再分发；替代 A17 的 CC-BY-NC 4.0 MusicGen 曲目。
- **可沿用音效**：Pixabay Content License 的 whoosh / pop / riser / impact-bass-1 与 SIL OFL 1.1 的 Noto Sans SC 字体，许可口径不变。
- **工程位置**：`/Users/dq/WorkBuddy/spaces/2026_12_23_15-58-14/galaxy-mall-share-v0.1/assets/bgm/original-underscore.wav`（大体积媒体不入 Git）。

## 三、入档要求

- 选定曲目后，在 [素材登记清单](../03-assets/asset-registry.md) 新增条目：曲名、来源链接、作者、许可名称、下载日期、是否需署名、商业使用范围、本地路径。
- 若后续改用其他授权曲库，仅替换本文件与素材登记条目，不改旁白与分镜结构。
- 音频文件与工程本体**不提交 Git**，仅登记受控路径或链接。
