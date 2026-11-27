# 常见 18 种头型：目录覆盖对照

2026-11-27，根据用户提供的 18 种螺栓头型对照图补齐网站展示。目录维护入口仍为 `content/catalog.json`，以下产品均为已发布数据记录，且接入询价上下文。此表记录展示覆盖，不替代生产能力、适用标准或承载能力审核。

| 图号 | 图中名称 | 对应产品 ID | 本次变更 |
| --- | --- | --- | --- |
| 1 | 六角头螺栓 | `gb-t-5782-hex-bolt` 等 | 已有 |
| 2 | 六角法兰头螺栓 | `hex-flange-bolt` | 已有 |
| 3 | 方头螺栓 | `square-head-bolt` | 已有 |
| 4 | 圆头方颈螺栓 | `carriage-bolt` | 已有 |
| 5 | 大圆头螺栓 | `large-round-head-bolt` | 新增，颈部和防转方式按图确认 |
| 6 | 沉头螺栓 | `hex-socket-countersunk-screw`、`phillips-countersunk-screw` | 已有，并新增梅花沉头 |
| 7 | 半沉头螺栓 | `raised-countersunk-screw` | 新增，锥面与微凸顶面，示意图为内六角驱动 |
| 8 | T 型头螺栓 | `t-head-bolt` | 新增，核对槽宽、槽底与颈部间隙 |
| 9 | 锤头螺栓 | `hammer-head-bolt` | 新增，核对插入、旋转与承压接触 |
| 10 | 吊环螺栓 | `eye-bolt` | 已有，不以活节替代 |
| 11 | 活节螺栓 | `swing-bolt` | 新增，平眼头通孔，用于铰接，不作吊装承诺 |
| 12 | 圆柱头内六角 | `socket-cap-screw` | 已有 |
| 13 | 低圆柱头内六角 | `low-head-socket-screw` | 已有 |
| 14 | 盘头内六角 | `socket-button-screw` | 保留半圆头产品，明确 button head 与 pan head 不能直接互换，具体轮廓以图纸为准 |
| 15 | 沉头内六角 | `hex-socket-countersunk-screw` | 复用第 6 项中的同一记录 |
| 16 | 盘头梅花 | `hexalobular-pan-head-screw` | 新增，六瓣内梅花，非内六角 |
| 17 | 沉头梅花 | `hexalobular-countersunk-screw` | 新增，平顶沉头配六瓣内梅花 |
| 18 | 十二角头螺栓 | `twelve-point-bolt` | 新增，外十二角，非内梅花 |

## 内容与图片边界

- 不从对照图片推定尺寸标准、材质等级、库存或交期。各新增详情沿用按图纸／约定规格审核报价。
- 梅花是驱动形式，半沉头是头型。跨类展示复用产品 ID，不复制产品记录。
- 新增图使用内置 image_gen，生成 PNG 为 1536 × 1024，站点 JPEG 为 1200 × 800。完整提示词、原图路径和输出路径保存在 `content/head-style-expansion-imagery.json`。
- 原始生成图保留；第 7 项在初稿上将十字槽改为内六角，外部头型和场景保持一致。图像经人工目视核对后接入页面。
- 头型命名参考用户对照图及既有目录；梅花驱动结构参阅 [Bossard 六瓣驱动技术资料](https://www.bossard.com/~/media/Bossard-Group/Website/Documents/Brochures/Brochures_Products_English/Hexalobular_drive_Torx_EN.pdf)。未将资料中的他厂供货范围或性能承诺写入本站。

## 验证入口

`npm test` 会构建应用、生成 117 个基础路由的九种语言静态页面，并检查目录、详情、询价、翻译、图片、链接和 SEO。现有测试按全部产品和路由遍历，因此自动覆盖这 8 个新增系列及两个新分类。
