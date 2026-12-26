# 资料来源与素材授权记录

V0.1 · 2026-12-25 · 对应资料包《故宫数字研学游前课_Demo资料包_V0.1》。编号与资料包 04/05 文件一致。

## 一、历史与课程内容

所有文字内容均来自资料包（01 路线与空间、02 建筑知识库、03 儿童课程脚本、06 互动题目），未新增未经证实的内容。儿童化转述只做措辞调整，不改变事实。界面常驻“教学示意 · 非测绘复原”，不使用院徽，不暗示与故宫博物院联合出品。

| 内容 | 文件 | 依据页面（故宫博物院等公开页面，由资料包提供） |
|---|---|---|
| 五站名称、沿革、辨认特征 | `data/stations.json` | 午门 https://www.dpm.org.cn/explore/building/236454.html · 太和门 …/236439.html · 太和殿 …/236465.html · 中和殿 …/236464.html · 保和殿 …/236434.html · 内金水河 https://img.dpm.org.cn/Uploads/pdf/5041/T00066_00.pdf · 三台 https://www.dpm.org.cn/classify_detail/160855.html |
| 知识卡 K01–K11 | `data/knowledge.json` | 逐卡列出（见每张卡“资料来源”折叠层），包括斗栱 https://www.dpm.org.cn/lemmas/241374.html、走兽 …/241413.html、庑殿顶 …/241669.html、骑凤仙人 https://young.dpm.org.cn/en/info/1097、丹陛 https://yllhj.beijing.gov.cn/ztxx/lhysh/sh/202111/t20211111_2534853.shtml、御路石 …/244764.html、云龙阶石 https://www.dpm.org.cn/Uploads/pdf/1600/T00094_00.pdf |
| 课程脚本（朗读文本） | `data/course.json` | 03 儿童课程脚本引号内原文 |
| 题目 Q01–Q05、现场任务 T01–T05 | `data/quiz.json` | 资料包 06_互动题目.json **原样拷贝**，每题附 `sourceUrls` |
| 建筑尺寸口径 | `js/three/scene.js` | 殿高 26.92 m、含台基通高 35.05 m、台面 8.13 m（资料包 02 研发参数）；11×5 为开间数，未当作长宽比 |

口径说明：资料包指出院方建筑页与院方旧文对重建年份表述不同，课程层只说“清康熙年间重建”，不出年份题；“行什”增设原因属研究推论，课程只确认位置与次序。

## 二、视觉与模型素材清单

| 编号 | 素材 | 来源 / 作者 | 许可 | 本项目中的使用与改动 | 署名位置 |
|---|---|---|---|---|---|
| P01 | `assets/img/taihedian-front.jpg`（Hall of Supreme Harmony.JPG） | Gisling · Wikimedia Commons | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) | 首页主视觉、照片卡；**已等比缩小至 1400 px 宽并重新压缩**，未裁切、未加字 | 首页底部“照片：…”、页面内“图片来源” |
| P02 | `assets/img/roof-beasts.jpg`（太和殿的脊獸.JPG） | 秋水平湖（Autumn Horizontal Lake）· Wikimedia Commons | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) | 知识卡 K03 整体展示；**已等比缩小至 1600 px 宽并重新压缩**，未裁切、未标注；改编图按 CC BY-SA 3.0 提供 | 知识卡 K03 底部“图片来源” |
| — | 三维模型 | 本项目原创（Three.js 几何建模 / `tools/build_taihe.py`） | 团队原创 | 教学简模，标注“教学示意 · 非测绘复原” | 页面角标 |
| — | 全部 SVG 插画（地图、屋顶三型、斗栱、走兽数量示意、台基、云龙阶石纹样节选、印章、图标） | 本项目原创 | 团队原创 | 纹样节选只画龙、云、水各一处；走兽为“数量示意”剪影 | — |
| — | Three.js 0.188（`vendor/three/`） | three.js authors | MIT（`vendor/three/LICENSE`） | 仅修改 OrbitControls 的 import 路径为相对路径 | LICENSE 文件随代码分发 |

未使用：R01 全景故宫、R02 导览地图、R03 院方图集、R04 论文图版（仅引用事实与文字）；M01–M06 第三方模型；任何院方截图、瓦片、贴图或院徽。

## 三、对客演示前的发布检查

- [x] 每份外部素材记录编号、作者、原始网址、许可、改动、使用界面与署名位置（见上表）。
- [x] 未上传任何未核实第三方文件到模型服务；课程内容来自资料包文字。
- [x] 网络请求只指向本站静态文件，无海外 CDN、无外部脚本；交付目录不含付费源模型与无许可图片。
- [x] 课程不引导孩子登上御路石、穿殿或偏离团队；现场任务保留“未看到”选项并允许跳过。
- [ ] 成交前如需商用，请按机构许可文本复核 P01/P02 的署名方式与 CC BY-SA 的“相同方式共享”要求。
