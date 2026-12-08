// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
using System.Globalization;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace Cyberloafing;

internal sealed record Box(int X, int Y, int Width, int Height)
{
    [JsonIgnore] public Rectangle Rect => new(X, Y, Width, Height);
    public static Box From(Rectangle r) => new(r.X, r.Y, r.Width, r.Height);
    [JsonIgnore] public bool Usable => X is >= -100000 and <= 100000 && Y is >= -100000 and <= 100000 && Width is >= 8 and <= 20000 && Height is >= 8 and <= 20000;
}
internal sealed record Site(string Name, string Url);
internal sealed record SiteLayout(int Zoom, int PageWidth);
internal sealed class Preferences
{
    public int SchemaVersion { get; set; } = 1;
    public string Language { get; set; } = CultureInfo.CurrentUICulture.TwoLetterISOLanguageName == "zh" ? "zh-CN" : "en-US";
    public string Url { get; set; } = "https://www.bilibili.com/";
    public Box? Window
    {
        get; set;
    }
    public Box? Region
    {
        get; set;
    }
    public bool Follow { get; set; } = true;
    public bool AlwaysVisible
    {
        get; set;
    }
    public bool FixedPosition
    {
        get; set;
    }
    public bool Topmost { get; set; } = true;
    public int Placement
    {
        get; set;
    }
    public string HiddenMode { get; set; } = "hide";
    public string Workbench { get; set; } = "document";
    public int HiddenOpacity
    {
        get; set;
    }
    public int Delay { get; set; } = 100;
    public int Zoom { get; set; } = 100;
    public int PageWidth
    {
        get; set;
    }
    public bool Resume { get; set; } = true;
    public bool History { get; set; } = true;
    public bool CloseToTray { get; set; } = true;
    public bool Startup
    {
        get; set;
    }
    public string Hotkey { get; set; } = "Ctrl+Alt+Space";
    public string EditorHotkey { get; set; } = "Ctrl+Alt+W";
    public string HideHotkey { get; set; } = "Ctrl+Alt+H";
    public string LastMode { get; set; } = "home";
    public List<string> Tray { get; set; } = [.. Commands.Optional];
    public List<Site> Sites { get; set; } = [new("哔哩哔哩", "https://www.bilibili.com/"), new("抖音", "https://www.douyin.com/"), new("YouTube", "https://www.youtube.com/")];
    public string DefaultSite { get; set; } = "https://www.bilibili.com/";
    public Dictionary<string, SiteLayout> SiteLayouts { get; set; } = new(StringComparer.OrdinalIgnoreCase);
    public static bool WebUrl(string? value) => value?.Length <= 4096 && Uri.TryCreate(value, UriKind.Absolute, out var uri) && (uri.Scheme == "https" || uri.Scheme == "http") && uri.Host.Length > 0 && uri.UserInfo.Length == 0;
    public void Normalize()
    {
        if (SchemaVersion != 1)
            throw new InvalidDataException("schema");
        Language = Language == "zh-CN" ? "zh-CN" : "en-US";
        if (!WebUrl(Url))
            Url = "https://www.bilibili.com/";
        if (Window?.Usable != true)
            Window = null;
        if (Region?.Usable != true)
            Region = null;
        if (HiddenMode == "edit") HiddenMode = "workbench";
        if (HiddenMode is not ("hide" or "opacity" or "workbench"))
            HiddenMode = "hide";
        if (!Commands.Editor(Workbench))
            Workbench = "document";
        if (LastMode is not ("web" or "novel" or "comic" or "home") && !Commands.Editor(LastMode))
            LastMode = "home";
        Zoom = Math.Clamp(Zoom, 25, 300);
        PageWidth = Math.Clamp(PageWidth, 0, 3600);
        Delay = Math.Clamp(Delay, 0, 5000);
        HiddenOpacity = Math.Clamp(HiddenOpacity, 0, 100);
        Placement = Math.Clamp(Placement, 0, 6);
        Tray = (Tray ?? []).Intersect(Commands.Optional).ToList();
        Sites = (Sites ?? []).Where(x => x != null && !string.IsNullOrWhiteSpace(x.Name) && x.Name.Length <= 80 && WebUrl(x.Url)).DistinctBy(x => x.Url).Take(64).ToList();
        if (!Sites.Any(s => s.Url == DefaultSite))
            DefaultSite = Sites.FirstOrDefault()?.Url ?? "https://www.bilibili.com/";
        if (!HotKeys.Parse(Hotkey, out _, out _))
            Hotkey = "Ctrl+Alt+Space";
        if (!HotKeys.Parse(EditorHotkey, out _, out _))
            EditorHotkey = "Ctrl+Alt+W";
        if (!HotKeys.Parse(HideHotkey, out _, out _))
            HideHotkey = "Ctrl+Alt+H";
        SiteLayouts = (SiteLayouts ?? []).Where(x => x.Key.Length <= 253 && x.Value != null).Take(256).ToDictionary(x => x.Key, x => new SiteLayout(Math.Clamp(x.Value.Zoom, 25, 300), Math.Clamp(x.Value.PageWidth, 0, 3600)), StringComparer.OrdinalIgnoreCase);
    }
}
internal static class Commands
{
    public static readonly string[] Optional = ["toggle", "always", "top", "pause", "content", "lock", "region", "hideMode", "import", "recent", "updates", "folder"];
    public static bool Editor(string kind) => kind is "document" or "sheet" or "slides" or "code";
}
internal sealed class DataStore
{
    internal static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web) { WriteIndented = true, MaxDepth = 24, Encoder = System.Text.Encodings.Web.JavaScriptEncoder.UnsafeRelaxedJsonEscaping };
    internal string Root
    {
        get;
    }
    internal bool Recovered
    {
        get; private set;
    }
    internal Preferences P
    {
        get; set;
    }
    internal readonly Dictionary<string, string> Ui;
    internal readonly Dictionary<string, string> Drafts;
    internal DataStore(string root)
    {
        Root = Path.GetFullPath(root);
        P = Load("settings/settings.json", new Preferences(), p => p.Normalize());
        Ui = Load("settings/ui.json", new Dictionary<string, string>(), ValidateItems);
        Drafts = Load("workspace/drafts.json", new Dictionary<string, string>(), ValidateItems);
    }
    static void ValidateItems(Dictionary<string, string> store)
    {
        if (store.Count > 30000 || store.Any(pair => pair.Key.Length is < 1 or > 220 || pair.Value == null || pair.Value.Length > 4_500_000) || store.Sum(pair => (long)pair.Value.Length) > 6_000_000)
            throw new InvalidDataException("storage");
    }
    T Load<T>(string relative, T fallback, Action<T>? verify = null)
    {
        var path = Path.Combine(Root, relative);
        foreach (var candidate in new[] { path, path + ".bak" })
        {
            if (!File.Exists(candidate))
                continue;
            try
            {
                var f = new FileInfo(candidate);
                if (f.Length > 40 * 1024 * 1024)
                    throw new InvalidDataException();
                var v = JsonSerializer.Deserialize<T>(File.ReadAllText(candidate), Json)!;
                if (v == null)
                    throw new InvalidDataException();
                verify?.Invoke(v);
                return v;
            }
            catch (Exception e) when (e is JsonException or IOException or InvalidDataException or ArgumentException or UnauthorizedAccessException) { Recovered = true; if (candidate == path) try { File.Copy(path, path + ".corrupt-" + Guid.NewGuid().ToString("N"), false); } catch (IOException) { } catch (UnauthorizedAccessException) { } }
        }
        return fallback;
    }
    internal void SaveWithFreshRecoveryCopy(string relative, object value)
    {
        // Save rotates the former primary into the fallback. Both generations must be clean.
        Save(relative, value);
        Save(relative, value);
    }
    internal void Save(string relative, object value)
    {
        var path = Path.Combine(Root, relative);
        Directory.CreateDirectory(Path.GetDirectoryName(path)!);
        var temp = path + "." + Guid.NewGuid().ToString("N") + ".tmp";
        try
        {
            using (var f = new FileStream(temp, FileMode.CreateNew, FileAccess.Write, FileShare.None))
            {
                JsonSerializer.Serialize(f, value, Json);
                f.Flush(true);
            }
            if (File.Exists(path))
                File.Replace(temp, path, path + ".bak", true);
            else
                File.Move(temp, path);
        }
        finally { if (File.Exists(temp)) File.Delete(temp); }
    }
}
