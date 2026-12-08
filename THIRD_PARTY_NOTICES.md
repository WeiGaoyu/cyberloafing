# Third-party notices / 第三方声明

cyberloafing uses the following components. The terms in each component's included license apply to that component.

| Component | Version / provenance | License location |
| --- | --- | --- |
| Microsoft Edge WebView2 SDK and x64 loader | 1.0.4370.26, Microsoft's NuGet release | [Microsoft SDK terms](licenses/WebView2-LICENSE.txt), [notices](licenses/WebView2-NOTICE.txt) |
| Microsoft .NET and Windows Desktop Runtime | 10.0.15 x64 self-contained runtime | [runtime license and third-party notices](packaging/third-party/NETCore-10.0.15), [desktop runtime license](packaging/third-party/WindowsDesktop-10.0.15) |
| Inno Setup | 7.1.1, build-time compiler and generated installer | [upstream license](packaging/third-party/Inno-7.1.1) |
| Foliate.js EPUB / EPUB CFI modules | 78914aef4466eb960965702401634c2cb348e9b1 | [MIT license](src/ui/readers/licenses/foliate-js-MIT.txt) |
| ProseMirror | Model 1.25.13, View 1.44.2, State 1.4.4, Commands 1.7.2, History 1.5.3 and supporting modules | [component licenses](src/ui/workbench/licenses/NOTICES.txt) |
| CodeMirror 6 and its language packages | View 6.44.2, State 6.7.6 and pinned dependencies | [component licenses](src/ui/workbench/licenses/NOTICES.txt), [build lock](tests/workbench/build/package-lock.json) |

The installer includes Microsoft's signed Evergreen bootstrapper for machines missing the shared WebView2 Runtime. The browser runtime has its own Microsoft distribution terms. In installed packages, license texts are included under licenses/ and alongside the reading and editing modules under ui/. Windows system fonts are loaded from the operating system. The acknowledgments and software licenses are readable offline.

原创品牌与演示素材见 [ASSET_LICENSES.md](ASSET_LICENSES.md)。外部参考产品的商标和版权属于其各自权利人。
