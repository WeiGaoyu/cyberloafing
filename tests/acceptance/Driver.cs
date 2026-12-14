// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
using Cyberloafing;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using System.Drawing.Imaging;
using System.Text.Json;
using System.Diagnostics;
internal sealed partial class Driver
{
    readonly Shell shell; readonly string output; readonly Loopback server; readonly DateTime start; readonly Point originalCursor;
    readonly List<object> checks = [], performance = [], websites = [];
    readonly JsonSerializerOptions json = new() { WriteIndented = true };
    readonly Dictionary<string, object> metadata = [];
    int failures;
    internal Driver(Shell shell, string output, Loopback server, long started)
    {
        this.shell = shell;
        this.output = output;
        this.server = server;
        start = new DateTime(started, DateTimeKind.Utc);
        originalCursor = Cursor.Position;
    }
    static async Task<JsonElement> Js(WebView2 v, string js)
    {
        var text = await v.ExecuteScriptAsync(js).WaitAsync(TimeSpan.FromSeconds(4));
        return JsonDocument.Parse(text).RootElement.Clone();
    }
    async Task<bool> Is(string expr, WebView2? view = null)
    {
        try
        {
            return (await Js(view ?? shell.ui, expr)).ValueKind == JsonValueKind.True;
        }
        catch (Exception e) when (e is InvalidOperationException or TimeoutException or System.Runtime.InteropServices.COMException or JsonException) { return false; }
    }
    async Task Wait(Func<Task<bool>> condition, string test, int ms = 16000)
    {
        var timer = Stopwatch.StartNew();
        while (timer.ElapsedMilliseconds < ms)
        {
            if (await condition())
                return;
            await Task.Delay(110);
        }
        var details = new Dictionary<string, object?>
        {
            ["state"] = shell.state.Current.ToString(),
            ["protected"] = shell.state.Protected,
            ["paused"] = shell.state.Paused,
            ["armed"] = shell.state.Armed,
            ["inside"] = shell.Bounds.Contains(Cursor.Position),
            ["always"] = shell.data.P.AlwaysVisible,
            ["follow"] = shell.data.P.Follow,
            ["visible"] = shell.Visible
        };
        foreach (var field in new[] { "interaction", "domBusy", "dragging", "systemLocked" })
            details[field] = typeof(Shell).GetField(field, System.Reflection.BindingFlags.Instance | System.Reflection.BindingFlags.NonPublic)?.GetValue(shell);
        throw new TimeoutException(test + " " + JsonSerializer.Serialize(details));
    }
    Task Until(string expr, string name, WebView2? view = null, int ms = 16000) => Wait(() => Is(expr, view), name, ms);
    Task Has(string selector) => Until("!!document.querySelector(" + JsonSerializer.Serialize(selector) + ")", "DOM " + selector);
    static async Task Protocol(WebView2 v, string method, object parameters) => await v.CoreWebView2.CallDevToolsProtocolMethodAsync(method, JsonSerializer.Serialize(parameters)).WaitAsync(TimeSpan.FromSeconds(5));
    async Task Click(string selector, WebView2? target = null, int times = 1)
    {
        var v = target ?? shell.ui;
        var q = JsonSerializer.Serialize(selector);
        var pos = await Js(v, "(()=>{const a=document.querySelector(" + q + ");if(!a)return null;a.scrollIntoView({block:'nearest'});const r=a.getBoundingClientRect();return {x:(Math.max(0,r.left)+Math.min(innerWidth,r.right))/2,y:(Math.max(0,r.top)+Math.min(innerHeight,r.bottom))/2}})()");
        if (pos.ValueKind != JsonValueKind.Object)
            throw new InvalidOperationException("Missing control " + selector);
        double x = pos.GetProperty("x").GetDouble(), y = pos.GetProperty("y").GetDouble();
        for (var i = 1; i <= times; i++)
        {
            await Protocol(v, "Input.dispatchMouseEvent", new
            {
                type = "mousePressed",
                x,
                y,
                button = "left",
                buttons = 1,
                clickCount = i
            });
            await Protocol(v, "Input.dispatchMouseEvent", new
            {
                type = "mouseReleased",
                x,
                y,
                button = "left",
                buttons = 0,
                clickCount = i
            });
        }
    }
    async Task Key(string value, int code, int modifiers = 0, WebView2? target = null)
    {
        var v = target ?? shell.ui;
        await Protocol(v, "Input.dispatchKeyEvent", new
        {
            type = "rawKeyDown",
            key = value,
            windowsVirtualKeyCode = code,
            modifiers
        });
        await Protocol(v, "Input.dispatchKeyEvent", new
        {
            type = "keyUp",
            key = value,
            windowsVirtualKeyCode = code,
            modifiers
        });
    }
    Task Type(string text) => Protocol(shell.ui, "Input.insertText", new { text });
    void PointInside()
    {
        Cursor.Position = shell.PointToScreen(new Point(Math.Min(90, shell.ClientSize.Width / 2), Math.Min(150, shell.ClientSize.Height / 2)));
    }
    void PointOutside()
    {
        var area = Screen.FromControl(shell).WorkingArea;
        Cursor.Position = new Point(area.Left + 3, area.Bottom - 4);
    }
    async Task Case(string name, Func<Task> action)
    {
        var clock = Stopwatch.StartNew();
        try
        {
            await action();
            checks.Add(new
            {
                name,
                status = "pass",
                ms = clock.ElapsedMilliseconds
            });
            Console.WriteLine("PASS " + name);
        }
        catch (Exception e) { failures++; var reason = e.Message.Replace(shell.data.Root, "<isolated profile>"); checks.Add(new { name, status = "fail", reason, ms = clock.ElapsedMilliseconds }); Console.WriteLine("FAIL " + name + " " + reason); }
    }
    void Save(string name, object value) => File.WriteAllText(Path.Combine(output, name), JsonSerializer.Serialize(value, json));
    async Task Capture(string name, bool withToast = false, bool currentSize = false)
    {
        var screen = Screen.PrimaryScreen!.WorkingArea;
        int w = Math.Min(900, screen.Width - 40), h = Math.Min(660, screen.Height - 40);
        var target = new Rectangle(screen.X + (screen.Width - w) / 2, screen.Y + (screen.Height - h) / 2, w, h);
        if (!currentSize && shell.Bounds != target)
        {
            shell.Bounds = target;
            await Task.Delay(420);
            if (shell.Bounds != target)
                shell.Bounds = target;
        }
        if (!withToast) await Until("!document.querySelector('#toast')?.textContent", "wait for transient status", shell.ui, 6500);
        await Task.Delay(220);
        if (!shell.Visible)
            throw new InvalidOperationException("Window hidden before capture");
        using var image = new Bitmap(shell.ClientSize.Width, shell.ClientSize.Height);
        using var g = Graphics.FromImage(image);
        g.Clear(shell.BackColor);
        async Task Layer(WebView2 view)
        {
            using var stream = new MemoryStream();
            await view.CoreWebView2.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png, stream).WaitAsync(TimeSpan.FromSeconds(6));
            stream.Position = 0;
            using var layer = Image.FromStream(stream);
            var p = shell.PointToClient(view.PointToScreen(Point.Empty));
            var clip = view.Parent!;
            var r = new Rectangle(shell.PointToClient(clip.PointToScreen(Point.Empty)), clip.ClientSize);
            var save = g.Save();
            g.SetClip(r);
            g.DrawImage(layer, new Rectangle(p, view.ClientSize));
            g.Restore(save);
        }
        await Layer(shell.ui);
        if (shell.site.Visible && shell.site.CoreWebView2 != null)
            await Layer(shell.site);
        image.Save(Path.Combine(output, name + ".png"), ImageFormat.Png);
    }
    async Task Go(string page, string selector)
    {
        shell.OpenPage(page);
        await Has(selector);
        await Task.Delay(150);
    }
    async Task Web()
    {
        shell.data.P.Url = server.Url;
        shell.remote.Navigate(server.Url);
        shell.OpenPage("web");
        PointInside();
        await Wait(() => Task.FromResult(shell.site.Visible && shell.site.CoreWebView2 != null), "remote view");
        await Until("document.body?.dataset.ready==='1'", "original test film decoded", shell.site, 18000);
    }
    async Task Initial()
    {
        await Wait(() => Task.FromResult(shell.ui.CoreWebView2 != null), "WebView2 initialization", 30000);
        await Has(".hero h1");
        metadata["startupMs"] = Math.Round((DateTime.UtcNow - start).TotalMilliseconds);
        metadata["runtime"] = shell.ui.CoreWebView2.Environment.BrowserVersionString;
        metadata["system"] = Environment.OSVersion.VersionString;
        metadata["dotnet"] = Environment.Version.ToString();
        metadata["logicalProcessors"] = Environment.ProcessorCount;
        metadata["deviceDpi"] = shell.DeviceDpi;
        metadata["screenCount"] = Screen.AllScreens.Length;
        metadata["screenPx"] = Screen.FromControl(shell).Bounds.Size.ToString();
        metadata["utc"] = DateTime.UtcNow.ToString("O");
    }
    internal async Task<int> Run(string mode)
    {
        try
        {
            await Initial();
            Console.WriteLine("Ready " + metadata["startupMs"] + " ms");
            PointInside();
            if (mode == "warm")
            {
                await Case("reopened document draft", async () => { await Go("document", ".ProseMirror"); await Until("document.querySelector('.ProseMirror').innerText.includes('河岸观察记录')", "stored draft on relaunch"); });
            }
            else if (mode == "links")
            {
                await VideoLinks();
            }
            else if (mode == "latency")
            {
                await Case("pointer exit to native hide", HideLatency);
            }
            else if (mode == "office")
            {
                await OfficeLayouts();
            }
            else if (mode == "sites")
            {
                await SiteMatrix();
            }
            else if (mode == "suspend")
            {
                await Case("native one-minute suspend/wake", ShortSuspend);
            }
            else if (mode == "system")
            {
                await SystemChecks();
            }
            else if (mode == "webflow")
            {
                await WebFlows();
            }
            else if (mode == "perf")
            {
                await Perf();
            }
            else
            {
                await Scenes();
            }
        }
        catch (Exception e) { Console.WriteLine("FAIL initialization " + e.Message); checks.Add(new { name = "initialization", status = "fail", reason = e.Message }); failures++; }
        finally { Cursor.Position = originalCursor; Save(mode + ".json", new { metadata, checks, performance, websites }); }
        return failures > 0 ? 1 : 0;
    }
}
