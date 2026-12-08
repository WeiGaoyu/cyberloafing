# 离线工作台 · Offline workbench

点击工作台或从托盘进入锁定工作台。顶栏下拉框切换文档、表格、演示和代码。点击右侧恢复按钮回到原内容。编辑期间右下角显示保存状态，Ctrl+S 可立即提交当前草稿。窄窗口可点「更多工具」展开工具栏。

Choose Workbench to enter the locked editor. Switch tools using the top selector and return to the previous content with Restore. The bottom-right status shows local draft saving. Ctrl+S flushes the active draft. More tools expands the toolbar when the window is narrow.

| 工具 / Tool | 操作 / Editing |
| --- | --- |
| 文档 / Document | 输入、选择、标题、粗体、斜体、两类列表、段落对齐和循环查找。Select text to format it, use the paragraph selector for headings, and use Ctrl+F to find. |
| 表格 / Sheet | 双击单元格或按 F2 编辑，公式栏可直接输入；拖选或 Shift+方向键扩展范围，点击行列标题选择整行整列。Use Ctrl+C/V for rectangular TSV, drag header dividers to resize, or focus a divider and press the arrow keys. |
| 演示 / Slides | 双击文本进入编辑，单击边框拖动，拖右下角调大小。Select an object and use arrow keys to move it, Alt+arrows to resize, or Shift for larger steps. Undo restores deleted slides and objects. |
| 代码 / Code | 在本地文件标签间切换，创建草稿文件，使用行号、语法高亮、Ctrl+F 查找和替换。JavaScript, JSON and Markdown are highlighted. Edits and per-file caret positions persist. Each active session also keeps independent undo history per file. |

工作表支持 A1 引用、四则运算、括号、百分比和 SUM 区间。例如单价在 C2、数量在 B2 时，输入 `=B2*C2`，再用 `=SUM(D2:D4)` 汇总。公式只经过受限数值解析器。工作表上限为 200 行和 52 列。演示最多 64 页，每页 80 个对象。代码工作区最多 24 个草稿文件。

The worksheet supports A1 references, arithmetic, parentheses, percentages and ranges such as `=SUM(D2:D4)`. A restricted numeric parser evaluates formulas. The limits are 200 × 52 cells, 64 slides with 80 objects each, and 24 draft code files. The workbench stores local drafts in its own format.

## 实现与验证 / Implementation and verification

Only the active editor is initialized. Documents use a constrained ProseMirror schema. Code uses CodeMirror 6. The sheet and slide editors, sample content and bilingual controls are original project code. Full upstream copyright notices accompany the bundled modules. [ProseMirror](https://github.com/ProseMirror/prosemirror) · [CodeMirror](https://github.com/codemirror/dev) · [Bundled licenses](../src/ui/workbench/licenses/NOTICES.txt)

Developer regeneration from the repository root uses the checked-in package lock. A normal install already contains all four editors.

```powershell
npm ci --prefix tests/workbench/build --ignore-scripts
npm run build --prefix tests/workbench/build
node --test tests/workbench/model.test.mjs
node --test tests/workbench/browser.mjs
```

The browser suite needs Playwright and an installed Microsoft Edge on Windows. Set `PLAYWRIGHT_MODULE` to the path to an available Playwright package if it is outside Node's module lookup. `WORKBENCH_BROWSER` optionally selects another installed Chromium executable.

2026-12-08 在 Windows 10（19045）与 Edge 158.0.4370.61 对独立测试页面执行了 8 组单元测试和 5 组浏览器交互。覆盖四种编辑器、保存和恢复、撤销、文档格式与查找、表格计算与矩形粘贴、演示拖动缩放、代码标签与替换，以及 360×240 紧凑布局。浏览器测试拦截了所有外部网络请求。
