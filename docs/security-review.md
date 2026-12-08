# 来源边界与数据恢复复核 / Source boundaries and recovery

2026-12-08，Windows x64 10.0.19045，Microsoft Edge / WebView2 Runtime 158.0.4370.61。复核使用原创样例、隔离 Profile 和临时状态目录。这里记录 v0.1 的检查对象、观察结果及尚未覆盖的条件。

| 边界 | 代码与实测结果 |
| --- | --- |
| 外部网页 → Windows 宿主 | 网页视图使用独立的 WebView 数据目录，禁用 Host Objects。网页和其子帧仅能发送固定的媒体就绪通知，回应的字段为媒体状态。文件、设置、卸载和外部启动命令属于本地面板分发器。宿主单元测试覆盖网页 URL 规则及面板来源白名单。 |
| 可信本地面板 → 宿主 | 顶层页面及发送者均需通过面板 URL 检查。文件许可展示、页面路由、公开仓库和卸载入口分别受固定名称、命令或已安装路径约束。退出时面板提交待保存状态并回执，宿主仅接受退出所需消息。 |
| 读物 → 阅读页 | Foliate.js 解析 EPUB 包、书脊和目录。适配器把章节转为文本与允许的排版元素。独立阅读子帧只运行随包提供且由 CSP 哈希许可的脚本。真实 WebView2 加载随包 EPUB 后，父页面读取不到该子帧的 DOM，子帧来源为 opaque，首章和文字真实出现。 |
| 阅读页 → 可信面板 | 私有 MessagePort 携带章节、位置、经过索引验证的图片请求和章节链接。阅读中拖入新书时，接收用户拖放的单个 TXT/EPUB 文件，重新走常规格式检查与导入。浏览器实测确认普通出版物脚本、远程图片与远程链接均未运行或加载，本地图像和强调格式正常保留。 |
| 本地文件 → 书架 | 文件对话框和拖放提供用户选中的文件。文件夹、CBZ 和 EPUB 在内存检索。读取 ZIP 核对路径、目录/条目一致性、大小、压缩比及 CRC-32。图片在解码前检查文件特征和尺寸。导入副本与索引在同一 IndexedDB 事务中写入。 |
| 工作台内容 | 文档粘贴进入 ProseMirror 排版模型，表格用限定公式语法，演示使用有界图元，代码编辑器只保存文本。检查了本地工作台模块与宿主 IPC 分发器。 |
| 损坏设置与磁盘保存 | 设置与受管字符串存储都经过校验。非法但可解析的 JSON 会回退到上一份原子备份。独立的宿主测试验证了带空值的 UI 记录恢复，以及无备份草稿文件的损坏副本保留。 |
| 删除副本后续读 | 分块哈希标识同一份内容。浏览器测试移除书架的受管 TXT 副本、保留读点，换文件名重新导入，确认阅读区回到原来的段落。主动在书架中“移除”会同时删掉该读物的本地记录。 |
| 安装管理 | 检查了安装目录和类别白名单、重解析点防护、已知旧程序文件识别、快捷方式目标校验和签名引导程序构建校验。安装与卸载的实际执行情况在发行验收报告中单列。 |

### 复现已运行检查

~~~powershell
dotnet run --project tests/security/Desktop.Security.csproj -c Release -- --webview
node --test tests/readers/core.test.mjs
node tests/readers/windows-browser.cjs
~~~

宿主程序执行了七组来源、导航、路由与恢复检查，随后在真实 WebView2 中验证了 DenyCors 资源映射与子帧。阅读器核心执行了十一项测试，其中包括存储适配器拒绝写入后，跨页面保留修改、再次写入与退出回执。浏览器还操作了 EPUB 2/3、章节搜索和书签、TXT 编码确认与字符位置、拖放、CBZ/文件夹、WebP、EXIF 旋转、长条与反向翻页、360×240 中文阅读选项。浏览器脚本需要开发依赖 Playwright。 [Host suite](../tests/security/Program.cs) · [WebView2 probe](../tests/security/EmbeddedReader.cs) · [Reader acceptance](../tests/readers/windows-browser.cjs)

### 适用范围

这些检查覆盖已列出的输入、调度与恢复路径。缺少磁盘空间、文件系统断电、强制结束进程、企业限制 Profile、加密 EPUB、每一种异常压缩包以及所有显卡/显示器组合均未逐一复现。WebView2 探针使用与产品相同的安装资源、虚拟来源和子帧策略，使用隔离的测试消息响应器。产品主窗口、真实站点和安装生命周期仍以其各自的验收记录为准。

### English

The review exercised the built host’s origin and navigation predicates, atomic backup recovery, and the packaged reader under Windows WebView2 with an isolated profile. A separate Edge acceptance driver verified EPUB 2/3 navigation, disallowed publisher scripting and external resources, real file selections and drag operations, reading restoration, supported image decoding, and narrow layouts. The installer and workbench rows above document source inspection. Native shell, site and installer acceptance have separate reports. Power loss, enterprise policies, proprietary DRM and hardware matrices remain outside these checks.
