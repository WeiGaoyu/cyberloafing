// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
using System.Diagnostics;
using System.Text.Json;
using Cyberloafing;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace Cyberloafing.NavigationChecks;

sealed class NavigationChecks(Shell shell, FixtureSite a, FixtureSite b)
{
    public readonly Dictionary<string, object> Results = [];
    public string RuntimeVersion { get; private set; } = "";
    public int Dpi { get; private set; }
    WebView2 Panel => shell.ui;
    WebView2 Site => shell.site;
    static string J(string value) => JsonSerializer.Serialize(value, DataStore.Json);
    string Label(string key) => Catalog.Text(shell.data.P.Language, key);
    string Selector(string tag, string key) => $"{tag}[aria-label={J(Label(key))}]";
    void Pass(string check, object observation)
    {
        Results.Add(check, observation);
        Console.WriteLine("PASS " + check);
    }
    static void Check(bool value, string message)
    {
        if (!value) throw new InvalidOperationException(message);
    }
    static async Task Until(string label, Func<Task<bool>> ok, int seconds = 12)
    {
        var clock = Stopwatch.StartNew();
        while (clock.Elapsed < TimeSpan.FromSeconds(seconds))
        {
            if (await ok()) return;
            await Task.Delay(70);
        }
        throw new TimeoutException(label);
    }
    static Task Wait(string label, Func<bool> value, int seconds=12) => Until(label, () => Task.FromResult(value()), seconds);
    static async Task<bool> Truth(WebView2 v, string expression) =>
        v.CoreWebView2 != null && await v.ExecuteScriptAsync(expression) == "true";
    async Task Click(string selector)
    {
        await Until("Waiting for clickable " + selector, () => Truth(Panel,
            $"(() => {{ const node = document.querySelector({J(selector)}); if (!node || node.disabled) return false; node.click(); return true; }})()"));
    }
    Task Button(string key) => Click(Selector("button", key));
    Task Nav(string key) => key is "web" or "novel" or "comic" or "workbench"
        ? Set("[data-nav=content]", key, true) : Click($"[data-nav={J(key)}]");
    async Task Set(string selector, string value, bool change)
    {
        await Until("Waiting for input " + selector, () => Truth(Panel,
            $"(() => {{const e=document.querySelector({J(selector)}); if(!e) return false; e.value={J(value)}; if({(change ? "true" : "false")}) e.dispatchEvent(new Event('change',{{bubbles:true}})); return true;}})()"));
    }
    Task At(string name) => Until("Remote document " + name, () => Truth(Site,
        $"document.documentElement.dataset.fixture === {J(name)} && document.readyState === 'complete'"));
    Task Toolbar() => Until("Waiting for web toolbar", () => Truth(Panel, "!!document.querySelector('#address') && !document.querySelector('.fields')"));
    async Task Tools()
    {
        await Button("more");
        await Until("Web tools visible", () => Truth(Panel, $"!!document.querySelector({J(Selector("button", "apply"))})"));
    }
    async Task Settings(string key)
    {
        await Nav("settings");
        await Click($"[data-section={J(key)}]");
        await Until("Section " + key, () => Truth(Panel, $"document.querySelector('[data-section={key}]')?.classList.contains('active') === true"));
    }
    async Task AddSite(string name, string url)
    {
        await Set(Selector("input", "siteName"), name, false);
        await Set(Selector("input", "address"), url, false);
        await Button("addSite");
        await Wait("Custom site stored", () => shell.data.P.Sites.Any(x => x.Name == name && x.Url == url));
        await Until("Custom site shown", () => Truth(Panel, $"[...document.querySelectorAll('.siteRow small')].some(x=>x.textContent === {J(url)})"));
    }
    async Task EnterAddress(string url)
    {
        Check(await Truth(Panel, "(() => {const a=document.querySelector('#address');a.focus();a.select();return document.activeElement===a})()"), "Address focus");
        await Panel.CoreWebView2.CallDevToolsProtocolMethodAsync("Input.insertText", JsonSerializer.Serialize(new { text=url }));
        await Until("Address contains typed text", () => Truth(Panel, $"document.querySelector('#address').value === {J(url)}"));
    }
    async Task SubmitAddress()
    {
        await Panel.CoreWebView2.CallDevToolsProtocolMethodAsync("Input.dispatchKeyEvent",
            """{"type":"keyDown","key":"Enter","code":"Enter","text":"\r","unmodifiedText":"\r","windowsVirtualKeyCode":13,"nativeVirtualKeyCode":13}""");
        await Panel.CoreWebView2.CallDevToolsProtocolMethodAsync("Input.dispatchKeyEvent",
            """{"type":"keyUp","key":"Enter","code":"Enter","windowsVirtualKeyCode":13,"nativeVirtualKeyCode":13}""");
    }
    async Task Pick(string url, string expected)
    {
        await Set("#sites", url, true);
        await At(expected);
    }
    string Saved(string key) => shell.data.Ui.GetValueOrDefault(key) ?? "[]";
    static bool HasRecent(string value, string url) =>
        JsonSerializer.Deserialize<JsonElement[]>(value)?.Any(item => item.GetProperty("kind").GetString() == "web" && item.GetProperty("id").GetString() == url) == true;
    static bool HasFavorite(string value, string url) => JsonSerializer.Deserialize<string[]>(value)?.Contains(url) == true;

    async Task CheckNewWindows()
    {
        var core = Site.CoreWebView2;
        int handled = 0;
        void Requested(object? sender, CoreWebView2NewWindowRequestedEventArgs e)
        {
            if (e.Handled && e.IsUserInitiated) handled++;
        }
        core.NewWindowRequested += Requested;
        try
        {
            foreach (string kind in new[] { "link", "script" })
            {
                string target = b.Url + "?from=" + kind + "#position";
                var action = kind == "link"
                    ? $"link.href={J(target)};link.target='_blank';link.rel='noopener';"
                    : $"link.onclick=()=>window.open({J(target)},'_blank');";
                string expression = "(()=>{const link=document.createElement('a');" + action +
                    "link.textContent='Video';document.body.append(link);link.click()})()";
                await core.CallDevToolsProtocolMethodAsync("Runtime.evaluate",
                    JsonSerializer.Serialize(new { expression, userGesture = true }));
                Console.WriteLine("Request " + kind + " handled " + handled);
                await At("b");
                await Until("Address bar updated", () => Truth(Panel, $"document.querySelector('#address').value==={J(target)}"));
                Check(shell.remote.Url == target && core.CanGoBack && !shell.TopMost, "Popup destination or pin preference changed");
                await Button("back");
                await At("a");
            }
            Check(handled == 2, "Expected two user-initiated new windows");
            Pass("same-view-new-window", new { handled, sameWebView=core == Site.CoreWebView2, back=true, pinOff=!shell.TopMost });
        }
        finally { core.NewWindowRequested -= Requested; }
    }

    public async Task Exercise()
    {
        await Nav("web");
        await Toolbar();
        await At("a");
        RuntimeVersion = Site.CoreWebView2.Environment.BrowserVersionString;
        Dpi = shell.DeviceDpi;
        var presets = await Panel.ExecuteScriptAsync("[...document.querySelector('#sites').options].map(x => x.value)");
        string[] expected = ["https://www.bilibili.com/", "https://www.douyin.com/", "https://www.youtube.com/"];
        Check(expected.All(url => JsonSerializer.Deserialize<string[]>(presets)!.Contains(url)), "Missing preset");
        Pass("preset-list", expected);
        await CheckNewWindows();

        await Settings("media");
        await AddSite("Local quay A", a.Url);
        await AddSite("Local quay B", b.Url);
        await Set(Selector("select", "defaultSite"), a.Url, true);
        await Wait("Default points at fixture A", () => shell.data.P.DefaultSite == a.Url);
        await Nav("web");
        await Toolbar();
        await At("a");
        await Until("Site dropdown identifies A", () => Truth(Panel, $"document.querySelector('#sites').value==={J(a.Url)}"));
        Pass("custom-sites", new { added=2, selectedDefault="Local quay A" });

        int aBefore = a.Requests, bBefore = b.Requests;
        await EnterAddress(b.Url);
        await Task.Delay(450);
        Check(a.Requests == aBefore && b.Requests == bBefore && shell.remote.Url == a.Url, "Address edit navigated without submission");
        await At("a");
        Pass("unsubmitted-address", new { pauseMs=450, newPageRequests=0 });
        await SubmitAddress();
        await At("b");
        await Wait("GoBack available", () => Site.CoreWebView2.CanGoBack);
        Check(b.Requests > bBefore, "Entered URL did not reach local server");
        Pass("submitted-address", "Enter requested B from its loopback HTTP server");
        await Button("back");
        await At("a");
        await Wait("GoForward available", () => Site.CoreWebView2.CanGoForward);
        await Button("forward");
        await At("b");
        int previous = b.Requests;
        await Button("reload");
        await Wait("Fresh HTTP request on reload", () => b.Requests > previous);
        await Until("Reloaded B body", () => Truth(Site, $"Number(document.documentElement.dataset.request)>{previous}"));
        Pass("back-forward-reload", "B → A → B; reload received a fresh response body");

        await Pick(a.Url, "a");
        await Site.CoreWebView2.CallDevToolsProtocolMethodAsync("Input.dispatchMouseEvent",
            """{"type":"mouseWheel","x":80,"y":65,"deltaX":280,"deltaY":420}""");
        await Until("Actual horizontal and vertical wheel deltas", () => Truth(Site, "scrollX>0 && scrollY>0"));
        var scroll = JsonSerializer.Deserialize<int[]>(await Site.ExecuteScriptAsync("[Math.round(scrollX),Math.round(scrollY)]"))!;
        Pass("two-axis-wheel", new { x=scroll[0], y=scroll[1] });

        await Tools();
        await Set(Selector("input", "zoom"), "125", false);
        await Set(Selector("input", "pageWidth"), "1400", false);
        await Button("apply");
        await Wait("Site A layout saved", () => shell.data.P.SiteLayouts.GetValueOrDefault("127.0.0.1") is { Zoom:125, PageWidth:1400 });
        await Button("restore");
        await Toolbar();
        await Wait("Site A zoom and view width", () => Math.Abs(Site.ZoomFactor-1.25) < .001 && Site.Width == shell.LogicalToDeviceUnits(1400));
        int wide=Site.Width;
        await Pick(b.Url, "b");
        await Wait("Site B defaults", () => Math.Abs(Site.ZoomFactor-1)<.001 && Site.Width < wide);
        int normal=Site.Width;
        await Pick(a.Url, "a");
        await Wait("Site A restored", () => Math.Abs(Site.ZoomFactor-1.25)<.001 && Site.Width == wide);
        Pass("site-zoom-and-fixed-width", new { zoomA=125, zoomB=100, logicalWidthA=1400, physicalWidthA=wide, physicalWidthB=normal });

        await Tools();
        await Button("find");
        await Toolbar();
        await FindInPage();
        await FindInChinese();
        await Tools();
        await Button("fav");
        await Wait("Favorite A stored", () => HasFavorite(Saved("shell.favorites"), a.Url));
        await Button("restore");
        await Toolbar();
        await Pick(b.Url, "b");
        await Tools();
        await Click("button[aria-label=" + J(a.Url) + "]");
        await Toolbar();
        await At("a");
        await Tools();
        await Button("remove");
        await Wait("Favorite removed", () => !HasFavorite(Saved("shell.favorites"), a.Url));
        Pass("favorite-add-open-remove", "A reopened from B through the favorites list");
        await Button("restore");
        await Toolbar();
        await Pick(b.Url, "b");
        await Wait("Both app recent entries", () => HasRecent(Saved("shell.recent"), a.Url) && HasRecent(Saved("shell.recent"), b.Url));
    }

    public async Task ExerciseClear(int beforeClear)
    {
        Check(HasRecent(Saved("shell.recent"),a.Url) && HasRecent(Saved("shell.recent"),b.Url), "Real browser recent records after previous shell exit");
        await Settings("privacy");
        await Button("clearHistory");
        await Until("Chromium clear acknowledged", () => Truth(Panel, $"document.querySelector('#toast').textContent==={J(Label("saved"))}"),25);
        Check(!HasRecent(Saved("shell.recent"),b.Url) && shell.data.P.Url == a.Url,"App history cleared");
        Pass("clear-history", new { chromiumFixtureRowsBefore=beforeClear, recordedAppWebRecentsBefore=2, removedAppWebRecents=true });
    }

    public async Task ExerciseDisabled()
    {
        await Settings("privacy");
        await Click(Selector("input","history"));
        await Wait("History recording disabled", () => !shell.data.P.History && shell.data.P.Url == a.Url);
        await Nav("web");
        await Toolbar();
        await Pick(a.Url,"a");
        await Pick(b.Url,"b");
        await Wait("History-free navigation settled", () => shell.remote.Url==b.Url && !HasRecent(Saved("shell.recent"),b.Url) && shell.data.P.Url==a.Url);
    }

    async Task FindInPage()
    {
        var core=Site.CoreWebView2;
        int requests=a.Requests;
        await Until("Find input focused", () => Truth(Panel, "document.activeElement?.id==='findTerm'"));
        await Panel.CoreWebView2.CallDevToolsProtocolMethodAsync("Input.insertText", """{"text":"Harbor lantern"}""");
        await Until("Three native matches shown in toolbar", () => Truth(Panel, "document.querySelector('#findCount')?.textContent.endsWith('/ 3')===true"));
        Check(core.Find.MatchCount==3, "Count in Chromium");
        int first=Site.CoreWebView2.Find.ActiveMatchIndex;
        await Button("findNext");
        await Wait("Find next advanced", () => Site.CoreWebView2.Find.ActiveMatchIndex!=first);
        int next=Site.CoreWebView2.Find.ActiveMatchIndex;
        await Button("findPrevious");
        await Wait("Find previous returned", () => core.Find.ActiveMatchIndex==first);
        await Pick(b.Url,"b");
        await Until("Query reapplied to B with two results", () => Truth(Panel, "document.querySelector('#findTerm')?.value==='Harbor lantern' && document.querySelector('#findCount')?.textContent.endsWith('/ 2')===true"));
        await Pick(a.Url,"a");
        await Until("Found terms after return", () => Task.FromResult(core.Find.MatchCount==3));
        Check(await Truth(Panel, "(() => {const q=document.querySelector('#findTerm');q.focus();q.select();return document.activeElement===q;})()"), "Select query for replacement");
        await Panel.CoreWebView2.CallDevToolsProtocolMethodAsync("Input.insertText", """{"text":"No lighthouse under this pier"}""");
        await Until("Localized empty result", () => Truth(Panel, $"document.querySelector('#findCount')?.textContent === {J(Label("findNone"))}"));
        await Button("close");
        await Until("Find closed and focus restored", () => Truth(Panel, "!document.querySelector('#findTerm') && document.activeElement?.id==='address'"));
        Check(core==Site.CoreWebView2 && a.Requests==requests+1, "Find reopened or reloaded the original site");
        Pass("native-find", new {matchesA=3, matchesB=2, first, next, previous=first, noMatches=true, restoredFocus=true});
    }

    async Task Language(string language)
    {
        await Settings("general");
        await Set(".fields select", language, true);
        await Until("Panel language " + language, () => Truth(Panel, $"document.documentElement.lang==={J(language)}"));
        await Nav("web");
        await Toolbar();
    }

    async Task FindInChinese()
    {
        await Language("zh-CN");
        await Tools();
        await Button("find");
        await Until("Chinese find field focused", () => Truth(Panel, "document.activeElement?.getAttribute('aria-label')==='网页内查找'"));
        await Panel.CoreWebView2.CallDevToolsProtocolMethodAsync("Input.insertText", JsonSerializer.Serialize(new {text="码头手记"}));
        await Until("Chinese query found", () => Truth(Panel, "document.querySelector('#findCount')?.textContent==='1 / 1'"));
        Check(await Truth(Panel, "document.querySelector('.findToolbar button[title=下一个匹配项]')!==null"), "Localized search control");
        await Button("close");
        await Language("en-US");
        Pass("chinese-find-and-language-switch", "Chinese query returned one match; localized controls changed with the saved language");
    }

    public void VerifyRestored(DataStore restored)
    {
        Check(!restored.P.History && restored.P.Url==a.Url && restored.P.DefaultSite==a.Url, "Privacy/default site did not survive shutdown");
        Check(restored.P.Sites.Any(s => s.Name=="Local quay B" && s.Url==b.Url), "Custom site did not persist");
        Check(restored.P.SiteLayouts.GetValueOrDefault("127.0.0.1") is {Zoom:125,PageWidth:1400}, "Layout did not persist");
        Check(!HasRecent(restored.Ui.GetValueOrDefault("shell.recent") ?? "[]", b.Url), "Disabled web history was saved");
        int? history=Program.ReadHistory(restored.Root);
        Check(history==0, $"History after closing the private browsing session: {history?.ToString() ?? HistoryDatabase.LastStatus} (expected 0)");
        var priorPrefs=JsonSerializer.Deserialize<Preferences>(File.ReadAllText(Path.Combine(restored.Root,"settings","settings.json.bak")),DataStore.Json)!;
        var priorUi=JsonSerializer.Deserialize<Dictionary<string,string>>(File.ReadAllText(Path.Combine(restored.Root,"settings","ui.json.bak")),DataStore.Json)!;
        Check(priorPrefs.Url==a.Url && !HasRecent(priorUi.GetValueOrDefault("shell.recent")??"[]", b.Url), "Recovery copies retained cleared history");
        Pass("history-disabled-after-exit", new { chromiumFixtureRows=history, appRecentB=false, restoredUrl="A", viewedLast="B" });
        Pass("history-recovery-copies", "Cleared URL and web recents also absent from the recovery snapshots");
        Pass("restored-settings", "Fresh DataStore loaded both custom sites, default, and site A layout");
    }
}
