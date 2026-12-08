# 小说与漫画阅读器 / Reading books and comics

## 简体中文

在首页打开 **小说** 或 **漫画**。第一次使用时可以直接打开内置的《潮汐观测手记》或《漂流瓶的航程》。再次进入已打开的读物会恢复阅读位置，左上角的返回按钮打开书架。

| 操作 | 小说 | 漫画 |
| --- | --- | --- |
| 导入 | 选择或拖入一本 TXT、EPUB 2 或 EPUB 3。导入选项可以指定编码。 | 选择 CBZ、JPG/JPEG、PNG、WebP，或使用“图片文件夹”。可以拖入整组图片或一个文件夹。 |
| 导航 | 底部目录保留 EPUB 导航层次，左右按钮逐章切换。TXT 识别中英文章节标题，较长的纯文本自动分段。 | 底部列表显示页码和文件名，按自然文件名排序。方向键按所选阅读方向翻页，PageUp / PageDown 始终顺序翻页。 |
| 阅读 | 连续滚动，顶部查找按钮搜索本章。Aa 可调字号、字体、行高、段距、页边距和配色，也可添加、跳转和删除书签。 | 阅读选项可选单页或长条、左右方向、适应窗口或宽度、原始比例、缩放和背景。鼠标可拖拽平移，单页读到底部后滚轮翻页。 |
| 续读 | TXT 保存章节与段落的原文字符位置。EPUB 保存书脊资源路径、段落 ID 或块序号和段内字符位置。 | 保存页名、排序索引和页内相对位置。 |

UTF-8 和有 BOM 的 UTF-16 会自动识别。其他文本先显示编码预览，可在 GB18030、Big5、UTF-8、UTF-16 或 Windows-1252 之间选择。原始文件始终由用户管理。书架保存导入副本，移除时可以一起清除该条目的阅读记录。若在卸载时单独删除导入副本，保留的进度可在重新导入相同内容后使用。在线小说和漫画通过首页的网页入口打开。

EPUB 阅读器保留目录、章节、标题、段落、强调、引用、列表、表格及可识别的本地插图。书内脚本、表单、外部网页、远程字体、远程图片及出版物自带样式被过滤。固定版式、交互绘本、带 DRM 的读物、动画帧、全书搜索和双页跨页超出此版本的支持范围。

## English

Open **Novels** or **Comics** from Home. The shelf includes the original short story *A notebook by the tide* and the three-plate comic *A bottle at sea*. Reopening a title restores your place. The upper-left back button returns to its shelf.

| Action | Novels | Comics |
| --- | --- | --- |
| Import | Pick or drop one TXT, EPUB 2 or EPUB 3 title. Import options let you specify the text encoding. | Pick a CBZ, JPG/JPEG, PNG or WebP files, or choose **Image folder**. Dropping an image set or folder works too. |
| Navigate | The bottom contents menu preserves EPUB navigation levels. The arrow buttons switch chapters. TXT detects common English and Chinese headings and splits long unheaded text into sections. | The page list shows naturally ordered filenames. Left/Right follow your chosen reading direction. PageUp/PageDown always navigate sequentially. |
| Read | Scroll through a chapter and search its text. **Aa** controls font, size, line height, paragraph spacing, margins, colors and bookmarks. | Reading tools control single-page/strip layout, direction, fit, native scale, zoom and background. Drag to pan. In single-page mode, scrolling at a page boundary turns the page. |
| Resume | TXT positions use source character offsets. EPUB positions combine a spine resource path, a block ID or block number, and an offset within the block. | Positions use the page filename, ordinal and relative position within the page. |

The reader detects UTF-8 and BOM-marked UTF-16. Other text opens an encoding preview with GB18030, Big5, UTF-8, UTF-16 and Windows-1252 choices. The shelf stores an imported copy. Removing a title from the shelf also removes its reading record. If the uninstaller removes only the imported copies, reimporting identical content reconnects its retained progress. The Home web entry handles online reading.

EPUB reading preserves navigation, chapters, headings, paragraphs, emphasis, quotations, lists, tables and supported local illustrations. The reader filters publisher scripts, forms, external navigation, remote resources and publisher CSS. Fixed-layout facsimiles, interactive titles, DRM, animated frames, full-book search and two-page spreads are outside the implemented feature set.

## 文件与边界 / Storage and limits

| 资源 / Resource | 范围 / Bound |
| --- | --- |
| TXT | 16 MiB |
| EPUB、CBZ 或整组图片 / Archive or image collection | 512 MiB, 5,000 entries |
| ZIP 解压总量 / Total expanded size | 1,536 MiB |
| 单个 ZIP 条目 / ZIP member | 48 MiB, maximum ratio 350∶1 above 1 MiB |
| EPUB 章节 / Chapter XML | 4 MiB, 55,000 document nodes |
| EPUB 插图 / Embedded illustration | 8 MiB encoded input, up to five nearby illustrations |
| 漫画原图 / Comic input raster | 72 megapixels, longest side 40,000 px |
| 显示解码 / Display decode | Large images are downsampled to about 4 megapixels with an 8,192 px maximum display bitmap edge. Single page retains the active and two adjacent bitmaps. Strip mode retains up to four nearby bitmaps plus their visible canvases. |

The shelf uses IndexedDB database **cyberloafing-reader** in the dedicated local UI profile. Reading settings, bookmarks and progress use the host-provided settings store with the prefix **reader.v1.**. The import identifier is derived from complete content, hashed in bounded chunks. The database stores file blobs selected by the user. ZIP members are read on demand, verified against local and central directory metadata, size limits and CRC-32, and decoded in memory.

The EPUB package, spine, EPUB 3 navigation and EPUB 2 NCX handling use the MIT-licensed Foliate.js modules **epub.js** and **epubcfi.js** at revision **78914aef4466eb960965702401634c2cb348e9b1**. Both vendor files are unmodified. The bundled license records John Factotum’s copyright. [Pinned upstream tree](https://github.com/johnfactotum/foliate-js/tree/78914aef4466eb960965702401634c2cb348e9b1) · [Bundled MIT license](../src/ui/readers/licenses/foliate-js-MIT.txt)

After package parsing, the application converts detached book markup into a bounded allowlist of text and semantic elements. Its installed reader page runs in an opaque-origin sandbox. A dedicated message port carries chapter text, constrained image requests and reading positions. A user-initiated file drop inside the reader goes back through the standard import checks. A hash-based content-security policy admits one installed script. Local artwork is decoded, re-encoded and transferred as a blob. The viewer disables network connections. [Viewer](../src/ui/readers/viewer.html) · [EPUB adapter](../src/ui/readers/book.js)

The two original text editions, EPUB packages, comic plates and CBZ ship with the app under Apache-2.0. The plates are drawn from deterministic geometry. The generator also builds the EPUB and CBZ samples with fixed ZIP timestamps. [Samples](../src/ui/readers/samples) · [Generator](../tests/readers/make_samples.py)

## 验证 / Verification

Run the core suite from the repository root.

~~~powershell
node --test tests/readers/core.test.mjs
~~~

The browser acceptance driver uses Microsoft Edge and the Playwright Node package. It starts a temporary loopback HTTP server and disposable browser profile. The app installer includes the reader assets and uses WebView2. These developer test tools are separate from the installation payload.

~~~powershell
node tests/readers/windows-browser.cjs
~~~

On 2026-12-08, the core suite passed on Node 24.22.3. The browser driver passed using Windows x64 build 19045 and Edge 158.0.4370.61. It opened EPUB 2 NCX and EPUB 3 works, preserved inline formatting and local illustrations, searched, bookmarked, restored a TXT semantic position after reloading the page, confirmed Chinese encoding, exercised CBZ/real folder uploads, changed layout/direction, verified WebP and EXIF rotation, and checked the narrow Chinese layout. Only loopback and generated blob requests were observed. These results cover the reader module. Native shell and installer results are recorded in the product acceptance report.
