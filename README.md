# 行测真题刷题 · 知几

知几（<https://studio.jevious.top/>）收录的开源行测刷题 Web App（品牌标题：行测真题刷题 · 知几）。移动端优先的公务员行测刷题 Web App：**27,362 道真题**（2016–2026 国考 + 省考），纯静态、零构建、零依赖，可添加到手机主屏当 PWA 用。

在线使用：https://zhangshaohua12138.github.io/xingce-shuati/

题库数据来自 [ERRRC/xingcezhenti](https://github.com/ERRRC/xingcezhenti)，本项目只做刷题前端。

## 功能

| 功能 | 说明 |
|---|---|
| 按题型刷题 | 政治理论 / 常识判断 / 言语理解 / 数量关系 / 判断推理 / 资料分析，6 大模块 21 个子类 |
| 随机组卷 | 按行测题型比例随机抽 10 题，模拟真实卷面结构 |
| 错题本 | 答错自动入库，答对自动移出，支持错题重练 |
| 刷题记录 | 每日题量、正确率、连续天数、最近作答，全部存在本地 |
| 真题溯源 | 每题标注年份 / 地区 / 试卷名称，可按 2,002 套试卷索引 |
| PWA | 可添加到主屏，独立窗口运行，静态资源带缓存策略 |
| 图片容灾 | 题目公式图按 jsDelivr → gcore → fastly → raw.githubusercontent 依次回退 |

## 题库规模

- 题目总数：**27,362**
- 分片文件：`data/` 下 238 个 JSON（按模块+子类切分，按需加载，首屏只取 `index.json`）
- 试卷索引：2,002 套
- 更新时间：2026-11-12

数据格式（每个分片）：

```json
{
  "mats": ["<p>资料分析的材料 HTML</p>"],
  "items": [
    { "i": "题号", "s": "子类", "p": 试卷索引, "q": "题干", "m": 材料索引,
      "o": ["选项"], "k": ["A","B","C","D"], "a": "答案", "an": "解析" }
  ]
}
```

## 本地运行

纯静态站点，任意静态服务器即可（`fetch` 加载 JSON，需 http 协议）：

```bash
python3 -m http.server 8080
# 打开 http://localhost:8080
```

## 部署

- **Vercel**：导入仓库即可，`vercel.json` 已配置缓存与安全响应头
- **Cloudflare Pages**：构建目录留空，`_headers` 已配置同等的缓存与安全头

## 目录结构

```
index.html            单页外壳（tabbar + 视图容器）
app.js                全部逻辑：路由、加载、答题、错题、统计（约 960 行，无依赖）
styles.css            移动端样式
data/index.json       题库索引（模块 / 分片 / 试卷 / 总数）
data/<模块>-<序号>.json  题目分片，共 238 个
manifest.webmanifest  PWA 清单
vercel.json           Vercel 缓存与安全头
_headers              Cloudflare Pages 缓存与安全头
```

## 许可

代码部分 MIT，见 [LICENSE](LICENSE)。

题库内容来自 [ERRRC/xingcezhenti](https://github.com/ERRRC/xingcezhenti)，其许可状态为未明确声明（NOASSERTION），**不适用本仓库的 MIT 许可**；题目与解析的版权归原始出处所有，仅供个人学习使用。
