// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
using Microsoft.Win32;
using Microsoft.Web.WebView2.Core;
using System.Diagnostics;
using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

namespace Cyberloafing;

internal sealed partial class Shell
{
    bool RegisterKeys()
    {
        HotKeys.Parse(P.Hotkey, out var mods, out var key);
        var toggle = HotKeys.RegisterHotKey(Handle, 11, mods | 0x4000, key);
        HotKeys.Parse(P.EditorHotkey, out mods, out key);
        var edit = HotKeys.RegisterHotKey(Handle, 12, mods | 0x4000, key);
        HotKeys.Parse(P.HideHotkey, out mods, out key);
        var hide = HotKeys.RegisterHotKey(Handle, 13, mods | 0x4000, key);
        return toggle && edit && hide;
    }
    bool SetKey(int id, string prior, string next)
    {
        if (!HotKeys.Parse(next, out var mods, out var key))
            return false;
        HotKeys.UnregisterHotKey(Handle, id);
        if (HotKeys.RegisterHotKey(Handle, id, mods | 0x4000, key))
            return true;
        HotKeys.Parse(prior, out mods, out key);
        HotKeys.RegisterHotKey(Handle, id, mods | 0x4000, key);
        return false;
    }
    void BuildMenu()
    {
        menu.Items.Clear();
        void Add(string id, Action action, bool? check = null)
        {
            var item = menu.Items.Add(T(id), null, (_, _) => action()) as ToolStripMenuItem;
            if (check.HasValue)
                item!.Checked = check.Value;
        }
        foreach (var id in P.Tray)
        {
            switch (id)
            {
                case "content":
                    var group = new ToolStripMenuItem(T(id));
                    foreach (var k in new[] { "home", "web", "novel", "comic" })
                        group.DropDownItems.Add(T(k), null, (_, _) => OpenPage(k));
                    menu.Items.Add(group);
                    break;
                case "toggle":
                    Add(id, () => { if (Visible && state.Current != Surface.Cover) Emergency(); else RestoreExplicit(); });
                    break;
                case "always":
                    Add(id, () => { P.AlwaysVisible = !P.AlwaysVisible; if (P.AlwaysVisible) RestoreExplicit(); Mark("prefs"); SendPrefs(); }, P.AlwaysVisible);
                    break;
                case "top":
                    Add(id, ToggleTopmost, P.Topmost);
                    break;
                case "pause":
                    Add(id, () => { state.Paused = !state.Paused; SendPrefs(); }, state.Paused);
                    break;
                case "lock":
                    Add(id, () => { if (state.Current == Surface.Locked) RestoreExplicit(); else OpenPage(P.Workbench); }, state.Current == Surface.Locked);
                    break;
                case "region":
                    Add(id, Pick);
                    break;
                case "hideMode":
                    var modes = new ToolStripMenuItem(T(id));
                    foreach (var k in new[] { "hide", "opacity", "workbench" })
                    {
                        var item = (ToolStripMenuItem)modes.DropDownItems.Add(T("mode." + k), null, (_, _) => { P.HiddenMode = k; Mark("prefs"); SendPrefs(); });
                        item.Checked = P.HiddenMode == k;
                    }
                    menu.Items.Add(modes);
                    break;
                case "import":
                    Add(id, () => { OpenPage("novel"); Post(new { type = "importHint" }); });
                    break;
                case "recent":
                    Add(id, () => OpenPage("home"));
                    break;
                case "updates":
                    Add(id, () => { OpenPage("about"); CheckUpdate(); });
                    break;
                case "folder":
                    Add(id, OpenData);
                    break;
            }
        }
        if (menu.Items.Count > 0)
            menu.Items.Add(new ToolStripSeparator());
        Add("settings", () => OpenPage("settings"));
        Add("about", () => OpenPage("about"));
        Add("exit", () => Quit());
    }
    void OpenData()
    {
        Directory.CreateDirectory(data.Root);
        Process.Start(new ProcessStartInfo(data.Root) { UseShellExecute = true });
    }
    internal static bool ValidPage(string? next) => next is "home" or "web" or "novel" or "comic" or "settings" or "about" or "webtools" || Commands.Editor(next ?? "");
    async void OnMessage(object? sender, CoreWebView2WebMessageReceivedEventArgs e)
    {
        if (!Trusted(e.Source) || !Trusted(ui.CoreWebView2.Source))
            return;
        try
        {
            var raw = e.WebMessageAsJson;
            if (raw.Length > 30_000_000)
            {
                Notify("saveError");
                return;
            }
            using var doc = JsonDocument.Parse(raw, new()
            {
                MaxDepth = 18
            });
            var msg = doc.RootElement;
            if (msg.ValueKind != JsonValueKind.Object || !msg.TryGetProperty("cmd", out var cmd) || cmd.ValueKind != JsonValueKind.String)
                return;
            if (exiting && cmd.GetString() is not ("store" or "flushed"))
                return;
            msg.TryGetProperty("arg", out var arg);
            string? value = arg.ValueKind == JsonValueKind.String ? arg.GetString() : null;
            switch (cmd.GetString())
            {
                case "flushed":
                    flushAck?.TrySetResult(arg.ValueKind == JsonValueKind.True);
                    break;
                case "hello":
                    initialized = true;
                    loading.Visible = false;
                    Post(new
                    {
                        type = "init",
                        prefs = P,
                        product = Catalog.Product,
                        ui = data.Ui,
                        drafts = data.Drafts,
                        paused = state.Paused
                    });
                    Route("home");
                    if (!keysReady)
                        Notify("keyConflict");
                    if (data.Recovered)
                        Notify("recovered");
                    break;
                case "go":
                    if (arg.ValueKind == JsonValueKind.Object && arg.TryGetProperty("page", out var pg) && pg.ValueKind == JsonValueKind.String && ValidPage(pg.GetString()))
                    {
                        string? recent = arg.TryGetProperty("recent", out var rid) && rid.ValueKind == JsonValueKind.String ? rid.GetString() : null;
                        OpenPage(pg.GetString()!, recent?.Length <= 160 ? recent : null);
                    }
                    break;
                case "ready":
                    if (arg.ValueKind == JsonValueKind.Object && arg.GetProperty("token").TryGetInt64(out var token) && token == routeId)
                    {
                        readyPage = page;
                        loading.Hide();
                        if (page == "web")
                        {
                            header = Math.Clamp(arg.GetProperty("header").GetInt32(), 36, 260);
                            ShowRemote(token);
                        }
                    }
                    break;
                case "header":
                    if (page == "web" && arg.TryGetInt32(out var h))
                    {
                        header = Math.Clamp(h, 36, 260);
                        LayoutRemote();
                    }
                    break;
                case "busy":
                    if (arg.ValueKind is JsonValueKind.False or JsonValueKind.True)
                    {
                        domBusy = arg.GetBoolean();
                        grace = Environment.TickCount64 + 240;
                        if (!domBusy) TickWindow();
                    }
                    break;
                case "restore":
                    RestoreExplicit(leaveAutomaticWorkspace: true);
                    break;
                case "hide":
                    Emergency();
                    break;
                case "pause":
                    state.Paused = !state.Paused;
                    SendPrefs();
                    break;
                case "pick":
                    Pick();
                    break;
                case "resetRegion":
                    P.Region = Box.From(Bounds);
                    P.Follow = true;
                    Mark("prefs");
                    SendPrefs();
                    break;
                case "navigate":
                    if (value != null && Preferences.WebUrl(value))
                    {
                        remote.Navigate(value);
                        if (P.History)
                        {
                            P.Url = value;
                            Mark("prefs");
                        }
                        if (page != "web")
                            OpenPage("web");
                    }
                    else
                        Notify("invalidUrl");
                    break;
                case "clearHistory":
                    if (page == "settings")
                    {
                        P.Url = P.DefaultSite;
                        Mark("prefs");
                        await remote.ClearHistory();
                        data.SaveWithFreshRecoveryCopy("settings/settings.json", P);
                        data.SaveWithFreshRecoveryCopy("settings/ui.json", data.Ui);
                        Notify("saved");
                    }
                    break;
                case "webFind":
                    if (page == "web" && value is { Length: <= 256 })
                        await remote.Find(value);
                    break;
                case "webAction":
                    if (page == "web" || page == "webtools")
                    {
                        if (value is "back" or "forward" or "reload" or "copy" or "external" or "findNext" or "findPrevious")
                        {
                            if (page == "webtools")
                                OpenPage("web");
                            remote.Action(value);
                        }
                    }
                    break;
                case "siteLayout":
                    if (Uri.TryCreate(remote.Url, UriKind.Absolute, out var u) && arg.ValueKind == JsonValueKind.Object)
                    {
                        P.SiteLayouts[u.Host] = new(Math.Clamp(arg.GetProperty("zoom").GetInt32(), 25, 300), Math.Clamp(arg.GetProperty("pageWidth").GetInt32(), 0, 3600));
                        ApplyZoom();
                        Mark("prefs");
                        SendPrefs();
                    }
                    break;
                case "prefs":
                    ApplyPreferences(arg);
                    break;
                case "store":
                    StoreItem(arg);
                    break;
                case "export":
                    SettingsFile(false);
                    break;
                case "importPrefs":
                    SettingsFile(true);
                    break;
                case "reset":
                    if (Confirm("resetConfirm", ""))
                    {
                        var v = new Preferences { Window = P.Window, Language = P.Language };
                        ApplyPreferences(JsonSerializer.SerializeToElement(v, DataStore.Json));
                    }
                    break;
                case "folder":
                    OpenData();
                    break;
                case "repository":
                    OpenProject(false);
                    break;
                case "releases":
                    OpenProject(true);
                    break;
                case "updates":
                    CheckUpdate();
                    break;
                case "license":
                    if (value is "LICENSE" or "NOTICE" or "THIRD_PARTY_NOTICES.md" or "ASSET_LICENSES.md")
                    {
                        var content = await File.ReadAllTextAsync(Path.Combine(AppContext.BaseDirectory, value));
                        Post(new
                        {
                            type = "legal",
                            title = value,
                            content
                        });
                    }
                    break;
                case "uninstall":
                    Uninstall();
                    break;
            }
        }
        catch (Exception ex) when (ex is JsonException or InvalidOperationException or IOException or ArgumentException or KeyNotFoundException or System.ComponentModel.Win32Exception or UnauthorizedAccessException or FormatException or OverflowException) { Notify("actionError"); }
    }
    void StoreItem(JsonElement arg)
    {
        if (arg.ValueKind != JsonValueKind.Object)
            return;
        var scope = arg.GetProperty("scope").GetString();
        var key = arg.GetProperty("key").GetString();
        if (scope is not ("ui" or "draft") || string.IsNullOrEmpty(key) || key.Length > 220)
            return;
        var store = scope == "ui" ? data.Ui : data.Drafts;
        var value = arg.GetProperty("value");
        if (value.ValueKind == JsonValueKind.Null)
            store.Remove(key);
        else if (value.ValueKind == JsonValueKind.String)
        {
            var text = value.GetString()!;
            if (text.Length > 4_500_000 || store.Sum(k => k.Key == key ? 0L : k.Value.Length) + text.Length > 6_000_000)
            {
                Notify("saveError");
                return;
            }
            store[key] = text;
        }
        else
            return;
        Mark(scope);
    }
    void ApplyPreferences(JsonElement arg)
    {
        if (arg.ValueKind != JsonValueKind.Object || arg.GetRawText().Length > 100000)
            return;
        var next = arg.Deserialize<Preferences>(DataStore.Json);
        if (next == null)
            return;
        if (!HotKeys.Parse(next.Hotkey, out _, out _) || !HotKeys.Parse(next.EditorHotkey, out _, out _) || !HotKeys.Parse(next.HideHotkey, out _, out _))
        {
            Notify("keyConflict");
            SendPrefs();
            return;
        }
        next.Normalize();
        next.Window = P.Window;
        next.Region = P.Region;
        next.Url = P.Url;
        next.LastMode = P.LastMode;
        if (next.Hotkey != P.Hotkey && !SetKey(11, P.Hotkey, next.Hotkey))
        {
            next.Hotkey = P.Hotkey;
            Notify("keyConflict");
        }
        if (next.EditorHotkey != P.EditorHotkey && !SetKey(12, P.EditorHotkey, next.EditorHotkey))
        {
            next.EditorHotkey = P.EditorHotkey;
            Notify("keyConflict");
        }
        if (next.HideHotkey != P.HideHotkey && !SetKey(13, P.HideHotkey, next.HideHotkey))
        {
            next.HideHotkey = P.HideHotkey;
            Notify("keyConflict");
        }
        if (next.Startup != P.Startup)
        {
            using var key = Registry.CurrentUser.CreateSubKey(@"Software\Microsoft\Windows\CurrentVersion\Run");
            if (next.Startup)
                key.SetValue("cyberloafing", "\"" + Application.ExecutablePath + "\"");
            else
                key.DeleteValue("cyberloafing", false);
        }
        if (P.History && !next.History)
        {
            next.Url = next.DefaultSite;
            remote.ForgetHistory();
        }
        int before = P.Placement;
        data.P = next;
        TopMost = P.Topmost;
        SyncCaptionPin();
        if (before != P.Placement)
            Placement(P.Placement);
        ApplyZoom();
        Mark("prefs");
        SendPrefs();
    }
    void SettingsFile(bool importing)
    {
        Interacting(true);
        try
        {
            if (importing)
            {
                using var d = new OpenFileDialog { Filter = "cyberloafing (*.json)|*.json" };
                if (d.ShowDialog(this) != DialogResult.OK)
                    return;
                if (new FileInfo(d.FileName).Length > 100000)
                {
                    Notify("actionError");
                    return;
                }
                using var j = JsonDocument.Parse(File.ReadAllText(d.FileName));
                if (!j.RootElement.TryGetProperty("schemaVersion", out var version) || version.GetInt32() != 1)
                {
                    Notify("actionError");
                    return;
                }
                ApplyPreferences(j.RootElement);
            }
            else
            {
                using var d = new SaveFileDialog { Filter = "cyberloafing (*.json)|*.json", FileName = "cyberloafing-settings.json", OverwritePrompt = true };
                if (d.ShowDialog(this) != DialogResult.OK)
                    return;
                var safe = JsonSerializer.SerializeToNode(P, DataStore.Json)!.AsObject();
                foreach (var key in new[] { "url", "window", "region", "lastMode", "siteLayouts" })
                    safe.Remove(key);
                safe["sites"] = JsonSerializer.SerializeToNode(P.Sites.Select(s => new Site(s.Name, new Uri(s.Url).GetLeftPart(UriPartial.Path))), DataStore.Json);
                safe["defaultSite"] = new Uri(P.DefaultSite).GetLeftPart(UriPartial.Path);
                File.WriteAllText(d.FileName, safe.ToJsonString(DataStore.Json));
            }
            Notify("saved");
        }
        finally { Interacting(false); }
    }
    static bool Official(out Uri? uri)
    {
        return Uri.TryCreate(Catalog.Product.Repository, UriKind.Absolute, out uri) && uri.Scheme == "https" && uri.Host == "github.com" && uri.AbsolutePath.Trim('/') == "WeiGaoyu/cyberloafing";
    }
    void OpenProject(bool releases)
    {
        if (!Official(out var u))
        {
            Notify("unpublished");
            return;
        }
        RemoteSession.OpenExternal(u!.GetLeftPart(UriPartial.Path).TrimEnd('/') + (releases ? "/releases" : ""));
    }
    static readonly HttpClient http = new() { Timeout = TimeSpan.FromSeconds(10) };
    async void CheckUpdate()
    {
        if (!Official(out var u))
        {
            Notify("unpublished");
            return;
        }
        try
        {
            using var req = new HttpRequestMessage(HttpMethod.Get, "https://api.github.com/repos" + u!.AbsolutePath.TrimEnd('/') + "/releases/latest");
            req.Headers.UserAgent.ParseAdd("cyberloafing/" + Catalog.Product.Version);
            using var res = await http.SendAsync(req);
            if (res.StatusCode == HttpStatusCode.NotFound)
            {
                Notify("noRelease");
                return;
            }
            res.EnsureSuccessStatusCode();
            using var j = await JsonDocument.ParseAsync(await res.Content.ReadAsStreamAsync());
            var tag = j.RootElement.GetProperty("tag_name").GetString();
            if (!Version.TryParse(tag?.TrimStart('v'), out var incoming))
                throw new FormatException();
            var notes = j.RootElement.GetProperty("body").GetString() ?? "";
            Post(new
            {
                type = "update",
                tag,
                newer = incoming > Version.Parse(Catalog.Product.Version),
                notes = notes[..Math.Min(3000, notes.Length)]
            });
        }
        catch (Exception ex) when (ex is HttpRequestException or JsonException or TaskCanceledException or FormatException or KeyNotFoundException) { Notify("updateError"); }
    }
    void Uninstall()
    {
        const string id = @"Software\Microsoft\Windows\CurrentVersion\Uninstall\{B3CCD1B4-6A73-4251-AB95-51686D47EB15}_is1";
        using var hive = RegistryKey.OpenBaseKey(RegistryHive.CurrentUser, RegistryView.Registry64);
        using var key = hive.OpenSubKey(id);
        var entry = UninstallExecutable(key?.GetValue("UninstallString") as string);
        var location = key?.GetValue("InstallLocation") as string;
        var maintenance = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Programs", "cyberloafing-maintenance");
        if (entry == null || location == null || !File.Exists(entry) || !Path.GetFullPath(location).TrimEnd('\\').Equals(AppContext.BaseDirectory.TrimEnd('\\'), StringComparison.OrdinalIgnoreCase) ||
            !string.Equals(Path.GetDirectoryName(Path.GetFullPath(entry)), maintenance, StringComparison.OrdinalIgnoreCase) || !System.Text.RegularExpressions.Regex.IsMatch(Path.GetFileName(entry), @"^unins[0-9]{3}\.exe$", System.Text.RegularExpressions.RegexOptions.IgnoreCase))
        {
            Notify("noUninstaller");
            return;
        }
        if (Confirm("uninstallConfirm", ""))
            Quit(entry);
    }
    // Inno's registered command appends /LOG when UninstallLogging is enabled.
    // Only the verified executable is launched; arguments are never forwarded.
    internal static string? UninstallExecutable(string? command)
    {
        if (string.IsNullOrWhiteSpace(command) || command.Length > 4096)
            return null;
        var match = System.Text.RegularExpressions.Regex.Match(command,
            "\\A\"(?<file>[^\"\\r\\n]+)\"(?: /LOG)?\\z", System.Text.RegularExpressions.RegexOptions.IgnoreCase);
        return match.Success ? match.Groups["file"].Value : null;
    }
}
