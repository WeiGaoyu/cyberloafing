// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using Microsoft.Win32;
using System.Diagnostics;
using System.Text.Json;

namespace Cyberloafing;

internal sealed partial class Shell : Form
{
    internal const string Origin = "https://panel.cyberloafing.invalid";
    internal readonly DataStore data;
    internal readonly WindowState state = new();
    internal readonly WebView2 ui = new() { Dock = DockStyle.Fill };
    internal readonly WebView2 site = new();
    readonly Panel viewport = new() { Visible = false, AutoScroll = true, BackColor = Color.White };
    readonly Label loading = new() { Dock = DockStyle.Fill, TextAlign = ContentAlignment.MiddleCenter, Text = "cyberloafing", BackColor = Color.FromArgb(247, 250, 253) };
    readonly Ghost ghost = new();
    readonly NotifyIcon tray = new();
    readonly TrayMenu menu = new();
    readonly CaptionPin captionPin;
    readonly PointerWakeup pointerWakeup;
    readonly System.Windows.Forms.Timer timer = new() { Interval = 40 }, saver = new() { Interval = 280 };
    readonly HashSet<string> dirty = [];
    internal readonly RemoteSession remote;
    internal string page = "home";
    string previous = "home", readyPage = "";
    TaskCompletionSource<bool>? flushAck;
    long grace, routeId;
    int interaction, header = 96;
    bool dragging, domBusy, exiting, initialized, keysReady, systemLocked;
    Rectangle normalBounds;
    Rectangle? lastVisibleBounds;
    long fullyHiddenAt;
    bool localSuspendAttempt;
    Surface? parkedWorkbench;
    Preferences P => data.P;
    string T(string key) => Catalog.Text(P.Language, key);
    internal Shell(DataStore data)
    {
        this.data = data;
        Text = "cyberloafing " + Catalog.Product.DisplayVersion;
        Font = SystemFonts.MessageBoxFont!;
        Icon = new Icon(Path.Combine(AppContext.BaseDirectory, "app.ico"));
        BackColor = Color.FromArgb(247, 250, 253);
        StartPosition = FormStartPosition.Manual;
        MinimumSize = new Size(360, 240);
        Bounds = Clamp(P.Window?.Rect ?? DefaultBounds());
        normalBounds = Bounds;
        TopMost = P.Topmost;
        captionPin = new CaptionPin(this, ToggleTopmost);
        VisibleChanged += (_, _) => SyncCaptionPin();
        Activated += (_, _) => SyncCaptionPin();
        Controls.Add(ui);
        Controls.Add(viewport);
        viewport.Controls.Add(site);
        Controls.Add(loading);
        loading.BringToFront();
        remote = new RemoteSession(site, data, OnUrl, Notify, Confirm, Interacting);
        site.NavigationCompleted += (_, _) => RefreshWindowOrder();
        remote.FindChanged += (term, current, total) =>
        {
            if (page == "web")
                Post(new
                {
                    type = "webFind",
                    term,
                    current,
                    total
                });
        };
        tray.Icon = new Icon(Path.Combine(AppContext.BaseDirectory, "tray.ico"));
        tray.Text = Text;
        tray.ContextMenuStrip = menu;
        Application.AddMessageFilter(menu);
        tray.DoubleClick += (_, _) => RestoreExplicit();
        menu.Opening += (_, args) =>
        {
            grace = Environment.TickCount64 + 250;
            BuildMenu();
            args.Cancel = menu.Items.Count == 0;
        };
        menu.Closed += (_, _) =>
        {
            grace = Environment.TickCount64 + 250;
            TickWindow();
        };
        Shown += async (_, _) => { await StartPanel(); };
        Resize += (_, _) => { LayoutRemote(); SaveBounds(); SyncCaptionPin(); };
        LocationChanged += (_, _) => { SaveBounds(); SyncCaptionPin(); };
        ResizeBegin += (_, _) => dragging = true;
        ResizeEnd += (_, _) => { dragging = false; SaveBounds(); };
        DpiChanged += (_, _) => BeginInvoke(() => { Bounds = Clamp(Bounds); LayoutRemote(); SyncCaptionPin(); });
        pointerWakeup = new PointerWakeup(this, TickWindow);
        timer.Tick += (_, _) =>
        {
            if (P.Topmost && interaction == 0 && !menu.Visible)
                WindowOrder.KeepPinned(this, raise: false);
            TickWindow();
        };
        saver.Tick += (_, _) => Flush();
        SystemEvents.SessionSwitch += OnSession;
        SystemEvents.DisplaySettingsChanged += OnDisplay;
        FormClosing += OnClosing;
        FormClosed += (_, _) => Cleanup();
    }
    protected override bool ShowWithoutActivation => true;
    static Rectangle DefaultBounds()
    {
        var a = Screen.PrimaryScreen!.WorkingArea;
        int w = Math.Min(900, a.Width), h = Math.Min(640, a.Height);
        return new(a.X + (a.Width - w) / 2, a.Y + (a.Height - h) / 2, w, h);
    }
    internal static Rectangle Clamp(Rectangle r)
    {
        var a = Screen.FromRectangle(r).WorkingArea;
        int w = Math.Min(a.Width, Math.Max(360, r.Width)), h = Math.Min(a.Height, Math.Max(240, r.Height));
        return new(Math.Clamp(r.X, a.Left, a.Right - w), Math.Clamp(r.Y, a.Top, a.Bottom - h), w, h);
    }
    void SaveBounds()
    {
        if (!initialized || WindowState != FormWindowState.Normal || !Visible)
            return;
        normalBounds = Bounds;
        P.Window = Box.From(Bounds);
        Mark("prefs");
    }
    void OnDisplay(object? s, EventArgs e)
    {
        if (!IsDisposed && IsHandleCreated)
            BeginInvoke(() => { Bounds = Clamp(normalBounds); if (P.Region is { } region && !Screen.AllScreens.Any(s => s.Bounds.IntersectsWith(region.Rect))) { P.Region = Box.From(Bounds); Mark("prefs"); } });
    }
    void OnSession(object sender, SessionSwitchEventArgs e)
    {
        if (IsDisposed || !IsHandleCreated)
            return;
        BeginInvoke(() =>
        {
            if (e.Reason is SessionSwitchReason.SessionLock or SessionSwitchReason.RemoteDisconnect or SessionSwitchReason.ConsoleDisconnect)
            {
                systemLocked = true;
                state.InSession = false;
                Emergency();
            }
            else if (e.Reason is SessionSwitchReason.SessionUnlock or SessionSwitchReason.ConsoleConnect or SessionSwitchReason.RemoteConnect)
            {
                systemLocked = false;
                state.InSession = true;
                state.Armed = false;
            }
        });
    }
    internal async Task StartPanel()
    {
        try
        {
            var env = await CoreWebView2Environment.CreateAsync(null, Path.Combine(data.Root, "LocalUI"));
            await ui.EnsureCoreWebView2Async(env);
            var c = ui.CoreWebView2;
            c.Settings.AreHostObjectsAllowed = false;
            c.Settings.IsStatusBarEnabled = false;
            c.Settings.IsZoomControlEnabled = false;
            c.Settings.AreDevToolsEnabled = false;
            c.Settings.AreDefaultContextMenusEnabled = false;
            c.SetVirtualHostNameToFolderMapping("panel.cyberloafing.invalid", Path.Combine(AppContext.BaseDirectory, "ui"), CoreWebView2HostResourceAccessKind.DenyCors);
            c.NavigationStarting += (_, e) => { if (!Trusted(e.Uri)) e.Cancel = true; };
            c.FrameNavigationStarting += (_, e) => { if (e.Uri != Origin + "/readers/viewer.html" && e.Uri != "about:blank") e.Cancel = true; };
            c.NewWindowRequested += (_, e) => e.Handled = true;
            c.PermissionRequested += (_, e) => e.State = e.IsUserInitiated && e.PermissionKind == CoreWebView2PermissionKind.ClipboardRead && Trusted(c.Source) &&
                (Trusted(e.Uri) || e.Uri == Origin + "/") ? CoreWebView2PermissionState.Allow : CoreWebView2PermissionState.Deny;
            c.WebMessageReceived += OnMessage;
            c.ProcessFailed += (_, _) => { remote.SetBlocked(true); viewport.Hide(); loading.Text = T("panelError"); loading.Show(); loading.BringToFront(); };
            c.Navigate(Origin + "/index.html");
            tray.Visible = true;
            keysReady = RegisterKeys();
            timer.Start();
        }
        catch (Exception e) { loading.Text = T("panelError") + "\n" + e.GetType().Name; loading.BringToFront(); tray.Visible = true; }
    }
    internal static bool Trusted(string? uri) => Uri.TryCreate(uri, UriKind.Absolute, out var parsed) && parsed.GetLeftPart(UriPartial.Path) == Origin + "/index.html" && parsed.UserInfo.Length == 0 && parsed.Query.Length == 0;
    void Post(object message)
    {
        if (initialized && !ui.IsDisposed)
            ui.CoreWebView2.PostWebMessageAsJson(JsonSerializer.Serialize(message, DataStore.Json));
    }
    void Notify(string key) => Post(new { type = "notice", key });
    void Interacting(bool begin)
    {
        interaction = Math.Max(0, interaction + (begin ? 1 : -1));
        grace = Environment.TickCount64 + 250;
        if (!begin) TickWindow();
    }
    bool Confirm(string key, string detail)
    {
        Interacting(true);
        try
        {
            return MessageBox.Show(this, T(key) + "\n" + detail, Text, MessageBoxButtons.YesNo, MessageBoxIcon.Question, MessageBoxDefaultButton.Button2) == DialogResult.Yes;
        }
        finally { Interacting(false); }
    }
    void OnUrl(string url)
    {
        RefreshWindowOrder();
        if (P.History)
        {
            P.Url = url;
            Mark("prefs");
        }
        ApplyZoom();
        Post(new
        {
            type = "url",
            url
        });
    }
    void ApplyZoom()
    {
        var profile = Uri.TryCreate(remote.Url, UriKind.Absolute, out var u) ? P.SiteLayouts.GetValueOrDefault(u.Host) : null;
        remote.Zoom(profile?.Zoom ?? P.Zoom);
        LayoutRemote();
    }
    void LayoutRemote()
    {
        if (viewport.Parent == null)
            return;
        var top = Math.Min(ClientSize.Height, LogicalToDeviceUnits(header));
        viewport.Bounds = new Rectangle(0, top, ClientSize.Width, Math.Max(0, ClientSize.Height - top));
        int requested = P.PageWidth;
        if (remote != null && Uri.TryCreate(remote.Url, UriKind.Absolute, out var uri) && P.SiteLayouts.TryGetValue(uri.Host, out var v))
            requested = v.PageWidth;
        var width = Math.Max(viewport.ClientSize.Width, LogicalToDeviceUnits(requested));
        var sc = width > viewport.ClientSize.Width;
        site.Size = new Size(Math.Max(1, width), Math.Max(1, viewport.Height - (sc ? SystemInformation.HorizontalScrollBarHeight : 0)));
    }
    void Mark(string area)
    {
        dirty.Add(area);
        saver.Stop();
        saver.Start();
    }
    internal void Flush()
    {
        saver.Stop();
        foreach (var area in dirty.ToArray())
        {
            try
            {
                switch (area)
                {
                    case "prefs":
                        data.Save("settings/settings.json", P);
                        break;
                    case "ui":
                        data.Save("settings/ui.json", data.Ui);
                        break;
                    case "draft":
                        data.Save("workspace/drafts.json", data.Drafts);
                        break;
                }
                dirty.Remove(area);
            }
            catch (IOException) { Notify("saveError"); saver.Start(); }
            catch (UnauthorizedAccessException) { Notify("saveError"); }
        }
    }
    void RefreshWindowOrder()
    {
        if (P.Topmost && !exiting && interaction == 0 && !menu.Visible && !dragging)
            WindowOrder.KeepPinned(this, raise: true);
    }
    void TickWindow()
    {
        if (exiting || IsDisposed || !timer.Enabled) return;
        var now = Environment.TickCount64;
        var point = Cursor.Position;
        var bounds = Bounds;
        var inside = Visible && bounds.Contains(point);
        var area = P.Follow ? (Visible ? bounds : lastVisibleBounds ?? normalBounds) : P.Region?.Rect ?? normalBounds;
        remote.SuspendWhenIdle(now);
        if (!Visible && fullyHiddenAt > 0 && now - fullyHiddenAt >= 60_000 && !localSuspendAttempt)
            SuspendLocal();
        var reading = Visible && (page is "web" or "novel" or "comic") &&
            state.Current is Surface.Content or Surface.Waiting;
        var interacting = interaction > 0 || menu.Visible || dragging || domBusy;
        if (inside && !interacting) grace = 0;
        state.Protected = interacting || now < grace ||
            (page is "settings" or "about" or "webtools" or "home" && state.Current is Surface.Content or Surface.Waiting);
        var was = state.Current;
        long preciseNow = Stopwatch.GetElapsedTime(0).Ticks / TimeSpan.TicksPerMillisecond;
        state.Tick(preciseNow, inside, area.Contains(point), P);
        if (was != state.Current)
            ApplyState(was);

        // The normal timer also handles idle suspension and serves as a fallback.
        bool fast = reading && Visible && !state.Paused && !P.AlwaysVisible && !interacting && state.InSession;
        int interval = P.Delay < 100 ? 4 : 10;
        if (state.Current == Surface.Waiting)
            interval = Math.Min(interval, state.Remaining(preciseNow, P.Delay));
        bool fallback = fast && !pointerWakeup.Schedule(interval);
        timer.Interval = !Visible ? 60 : fallback ? 10 : 100;
    }
    internal void RestoreExplicit(bool leaveAutomaticWorkspace = false)
    {
        if (systemLocked)
            return;
        var old = state.Current;
        if (old == Surface.Cover && !leaveAutomaticWorkspace) return;
        state.Show();
        state.Armed = true;
        grace = Environment.TickCount64 + 450;
        ApplyState(old);
        if (!Visible)
            Show();
        RefreshWindowOrder();
        TickWindow();
    }
    void SyncCaptionPin()
    {
        if (!exiting && !IsDisposed) captionPin.Sync(P.Topmost, T(P.Topmost ? "unpinWindow" : "pinWindow"));
    }
    void ToggleTopmost()
    {
        P.Topmost = !P.Topmost;
        TopMost = P.Topmost;
        Mark("prefs");
        SendPrefs();
        SyncCaptionPin();
    }
    internal void Emergency()
    {
        var was = state.Current;
        if (was != Surface.Manual)
            parkedWorkbench = (was is Surface.Locked or Surface.Cover) ? was : null;
        grace = 0;
        state.HideNow();
        ApplyState(was);
    }
    async void SuspendLocal()
    {
        localSuspendAttempt = true;
        var c = ui.CoreWebView2;
        if (c == null)
            return;
        try
        {
            await ui.ExecuteScriptAsync("window.cyberFlush?.()");
            if (!Visible && !exiting && await c.TrySuspendAsync() && Visible && !IsDisposed)
                c.Resume();
        }
        catch (InvalidOperationException) { }
        catch (System.Runtime.InteropServices.COMException) { }
    }
    void WakePanel()
    {
        fullyHiddenAt = 0;
        localSuspendAttempt = false;
        ui.CoreWebView2?.Resume();
        ui.Show();
    }
    void Shield()
    {
        remote.SetBlocked(true);
        site.Hide();
        viewport.Hide();
        loading.Show();
        loading.BringToFront();
    }
    internal void OpenPage(string next, string? recent = null)
    {
        if (systemLocked)
            return;
        bool automatic = state.Current == Surface.Cover || parkedWorkbench == Surface.Cover;
        if (automatic && !Commands.Editor(next))
        {
            RestoreExplicit();
            return;
        }
        Shield();
        WakePanel();
        parkedWorkbench = null;
        if (Commands.Editor(next))
        {
            if (!Commands.Editor(page))
                previous = page is "web" or "novel" or "comic" ? page : "home";
            P.Workbench = next;
            state.Lock(automatic);
        }
        else
        {
            state.Show();
            previous = next;
        }
        ghost.Hide();
        Opacity = 1;
        if (!Visible)
            Show();
        state.Armed = true;
        grace = Environment.TickCount64 + 500;
        Route(next, recent);
        RefreshWindowOrder();
        TickWindow();
    }
    void ApplyState(Surface was)
    {
        var next = state.Current;
        if (next == Surface.Waiting || was == Surface.Waiting && next == Surface.Content)
            return;
        if (next is Surface.Hidden or Surface.Manual or Surface.Ghost)
        {
            remote.SetBlocked(true);
            if (next == Surface.Ghost)
                ShowGhost();
            else
                ghost.Hide();
            if (Visible) lastVisibleBounds = Bounds;
            // Remove the native frame promptly. WebView child layout can take
            // several milliseconds on a busy video page.
            Hide();
            site.Hide();
            ui.Hide();
            fullyHiddenAt = Environment.TickCount64;
            return;
        }
        if (next is Surface.Cover or Surface.Locked)
            Shield();
        WakePanel();
        ghost.Hide();
        if (!Visible)
            Show();
        RefreshWindowOrder();
        if (was == Surface.Manual && parkedWorkbench is Surface parked)
        {
            parkedWorkbench = null;
            state.Lock(parked == Surface.Cover);
            return;
        }
        if (next is Surface.Cover or Surface.Locked)
        {
            if (!Commands.Editor(page))
                previous = page;
            Route(P.Workbench);
            return;
        }
        if (was is Surface.Locked or Surface.Cover)
        {
            Route(previous);
            return;
        }
        if (page == "web" && readyPage == "web")
            ShowRemote(routeId);
    }
    async void ShowGhost()
    {
        ghost.Picture(null);
        ghost.Bounds = Bounds;
        ghost.Opacity = Math.Clamp(P.HiddenOpacity / 100.0, .01, 1);
        ghost.TopMost = P.Topmost;
        ghost.Show();
        var core = page == "web" ? site.CoreWebView2 : ui.CoreWebView2;
        if (core == null)
            return;
        try
        {
            using var s = new MemoryStream();
            await core.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png, s).WaitAsync(TimeSpan.FromMilliseconds(550));
            if (state.Current == Surface.Ghost && s.Length > 0)
            {
                s.Position = 0;
                using var img = Image.FromStream(s);
                ghost.Picture(new Bitmap(img));
            }
        }
        catch (Exception e) when (e is TimeoutException or InvalidOperationException or System.Runtime.InteropServices.COMException or ArgumentException) { }
    }
    void Route(string next, string? recent = null)
    {
        Shield();
        page = next;
        readyPage = "";
        domBusy = false;
        routeId++;
        if (next is "home" or "web" or "novel" or "comic" || Commands.Editor(next))
        {
            P.LastMode = next;
            Mark("prefs");
        }
        Post(new
        {
            type = "route",
            page = next,
            token = routeId,
            recentId = recent,
            locked = state.Current == Surface.Locked,
            cover = state.Current == Surface.Cover
        });
    }
    async void ShowRemote(long token)
    {
        try
        {
            await remote.Ensure();
            if (IsDisposed || exiting || token != routeId || page != "web" || state.Current is not (Surface.Content or Surface.Waiting) || !Visible)
                return;
            ApplyZoom();
            viewport.Show();
            site.Show();
            viewport.BringToFront();
            remote.SetBlocked(false);
            RefreshWindowOrder();
            TickWindow();
        }
        catch (Exception) { Notify("webError"); }
    }
    void Placement(int index)
    {
        var a = Screen.FromRectangle(Bounds).WorkingArea;
        var r = Bounds;
        int mid = a.Left + (a.Width - r.Width) / 2;
        r.Location = index switch
        {
            1 => new(mid, a.Top + (a.Height - r.Height) / 2),
            2 => new(mid, a.Top),
            3 => new(a.Left, a.Top),
            4 => new(a.Right - r.Width, a.Top),
            5 => new(a.Left, a.Bottom - r.Height),
            6 => new(a.Right - r.Width, a.Bottom - r.Height),
            _ => r.Location
        };
        Bounds = Clamp(r);
    }
    void Pick()
    {
        Interacting(true);
        remote.SetBlocked(true);
        try
        {
            using var picker = new RegionPicker(T("pickHelp"), P.Region?.Rect ?? Bounds);
            if (picker.ShowDialog(this) == DialogResult.OK)
            {
                P.Region = Box.From(picker.Selection);
                P.Follow = false;
                Mark("prefs");
                SendPrefs();
            }
        }
        finally { Interacting(false); if (page == "web" && Visible) ShowRemote(routeId); }
    }
    void SendPrefs() => Post(new { type = "prefs", prefs = P, paused = state.Paused });
    void OnClosing(object? sender, FormClosingEventArgs e)
    {
        if (exiting)
            return;
        if (e.CloseReason == CloseReason.UserClosing && P.CloseToTray)
        {
            e.Cancel = true;
            Emergency();
            return;
        }
        if (e.CloseReason == CloseReason.UserClosing)
        {
            e.Cancel = true;
            Quit();
            return;
        }
        Flush();
    }
    internal async void Quit(string? uninstall = null)
    {
        if (exiting)
            return;
        exiting = true;
        remote.SetBlocked(true);
        WakePanel();
        timer.Stop();
        if (initialized)
        {
            flushAck = new(TaskCreationOptions.RunContinuationsAsynchronously);
            try
            {
                await ui.ExecuteScriptAsync("window.cyberFlush(true)").WaitAsync(TimeSpan.FromSeconds(2));
                if (!await flushAck.Task.WaitAsync(TimeSpan.FromSeconds(2)))
                    throw new IOException();
            }
            catch { if (!Confirm("quitUnsaved", "")) { exiting = false; timer.Start(); return; } }
            finally { flushAck = null; }
        }
        Flush();
        if (dirty.Count > 0 && !Confirm("quitUnsaved", ""))
        {
            exiting = false;
            timer.Start();
            return;
        }
        try { await remote.FinishPrivateHistory(); }
        catch (Exception error) when (error is InvalidOperationException or TimeoutException or System.Runtime.InteropServices.COMException)
        {
            if (!Confirm("quitHistory", "")) { exiting = false; timer.Start(); return; }
        }
        Close();
        if (uninstall != null)
            Process.Start(new ProcessStartInfo(uninstall) { UseShellExecute = true, WorkingDirectory = Path.GetTempPath() });
    }
    void Cleanup()
    {
        exiting = true;
        SystemEvents.SessionSwitch -= OnSession;
        SystemEvents.DisplaySettingsChanged -= OnDisplay;
        pointerWakeup.Dispose();
        timer.Dispose();
        saver.Dispose();
        Flush();
        foreach (int id in new[] { 11, 12, 13 })
            HotKeys.UnregisterHotKey(Handle, id);
        Application.RemoveMessageFilter(menu);
        captionPin.Dispose();
        tray.Visible = false;
        tray.Dispose();
        menu.Dispose();
        remote.Dispose();
        ghost.Close();
        ghost.Dispose();
    }
    protected override void WndProc(ref Message m)
    {
        if (m.Msg == 0x312)
        {
            switch (m.WParam.ToInt32())
            {
                case 11:
                    if (state.Current is Surface.Hidden or Surface.Manual or Surface.Ghost or Surface.Locked)
                        RestoreExplicit();
                    else
                        Emergency();
                    break;
                case 12:
                    if (state.Current == Surface.Locked)
                        RestoreExplicit();
                    else
                        OpenPage(P.Workbench);
                    break;
                case 13:
                    Emergency();
                    break;
            }
            return;
        }
        if (m.Msg == 0x112 && P.FixedPosition && ((m.WParam.ToInt32() & 0xfff0) is 0xf010 or 0xf000))
            return;
        base.WndProc(ref m);
    }
}
