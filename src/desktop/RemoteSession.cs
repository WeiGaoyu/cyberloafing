// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using System.Text.Json;

namespace Cyberloafing;

internal sealed class RemoteSession : IDisposable
{
    readonly WebView2 view;
    readonly DataStore data;
    readonly Action<string> changed;
    readonly Action<string> notice;
    readonly Func<string, string, bool> confirm;
    readonly Action<bool> interact;
    readonly HashSet<CoreWebView2Frame> frames = [];
    Task? initializing;
    readonly SemaphoreSlim historyClear = new(1, 1);
    bool closingPrivatePage;
    bool blocked = true, previousMute, hasForcedMute, disposed, navigated;
    long epoch;
    long inactiveAt = Environment.TickCount64;
    bool suspensionAttempted;
    string pending;
    string findTerm = "";
    long findVersion;
    bool findReady, findEventsAttached;
    internal event Action<string, int, int>? FindChanged;
    CoreWebView2? Core => view.CoreWebView2;
    public RemoteSession(WebView2 view, DataStore data, Action<string> changed, Action<string> notice, Func<string, string, bool> confirm, Action<bool> interact)
    {
        this.view = view;
        this.data = data;
        this.changed = changed;
        this.notice = notice;
        this.confirm = confirm;
        this.interact = interact;
        pending = data.P.Url;
    }
    public async Task Ensure(bool navigate = true)
    {
        try
        {
            await (initializing ??= Initialize());
            if (navigate && !disposed && !navigated)
            {
                navigated = true;
                Core!.Navigate(pending);
            }
        }
        catch { initializing = null; throw; }
    }
    async Task Initialize()
    {
        var env = await CoreWebView2Environment.CreateAsync(null, Path.Combine(data.Root, "WebView"));
        if (disposed)
            return;
        await view.EnsureCoreWebView2Async(env);
        if (disposed)
            return;
        var c = Core!;
        c.Settings.AreHostObjectsAllowed = false;
        c.Settings.IsWebMessageEnabled = true;
        c.Settings.IsStatusBarEnabled = false;
        c.Settings.AreDevToolsEnabled = false;
        c.Settings.IsZoomControlEnabled = true;
        c.Settings.IsPasswordAutosaveEnabled = false;
        c.NavigationStarting += (_, e) =>
        {
            if (closingPrivatePage ? e.Uri != "about:blank" : !Preferences.WebUrl(e.Uri)) e.Cancel = true;
            if (blocked) c.IsMuted = true;
        };
        c.SourceChanged += (_, _) => { if (Preferences.WebUrl(c.Source)) { pending = c.Source; changed(pending); } };
        c.NavigationCompleted += async (_, e) =>
        {
            if (closingPrivatePage) return;
            PostState();
            if (!data.P.History)
                ForgetHistory();
            if (e.IsSuccess && findTerm.Length > 0)
                await Find(findTerm);
            if (!e.IsSuccess && e.WebErrorStatus != CoreWebView2WebErrorStatus.OperationCanceled)
                notice("webError");
        };
        c.WebMessageReceived += (_, e) => { if (IsReady(e)) PostState(); };
        void AttachFrame(CoreWebView2Frame frame)
        {
            if (!frames.Add(frame))
                return;
            frame.WebMessageReceived += (_, m) => { if (IsReady(m)) PostFrame(frame); };
            frame.Destroyed += (_, _) => frames.Remove(frame);
            frame.NavigationCompleted += (_, _) => PostFrame(frame);
            frame.FrameCreated += (_, child) => AttachFrame(child.Frame);
        }
        c.FrameCreated += (_, e) => AttachFrame(e.Frame);
        c.NewWindowRequested += (_, e) =>
        {
            // A link targeting another tab belongs to this browsing session. Never
            // hand a site-supplied popup to ShellExecute, even on a user gesture.
            e.Handled = true;
            if (!e.IsUserInitiated || blocked || disposed || closingPrivatePage || !Preferences.WebUrl(e.Uri))
                return;
            var target = e.Uri;
            var source = c.Source;
            var requestEpoch = epoch;
            view.BeginInvoke(() =>
            {
                if (disposed || blocked || closingPrivatePage || epoch != requestEpoch || c.Source != source)
                    return;
                Navigate(target);
            });
        };
        c.LaunchingExternalUriScheme += (_, e) => { e.Cancel = true; if (e.IsUserInitiated && Uri.TryCreate(e.Uri, UriKind.Absolute, out var u) && u.Scheme is "mailto" or "tel") view.BeginInvoke(() => { if (!blocked && confirm("externalProtocol", u.Scheme)) OpenExternal(u.AbsoluteUri); }); };
        c.DownloadStarting += (_, e) =>
        {
            var pendingDialog = e.GetDeferral();
            interact(true);
            view.BeginInvoke(() =>
            {
                try
                {
                    using var d = new SaveFileDialog { FileName = Path.GetFileName(e.ResultFilePath), OverwritePrompt = true };
                    if (!blocked && d.ShowDialog(view.FindForm()) == DialogResult.OK)
                    {
                        e.ResultFilePath = d.FileName;
                        e.Handled = true;
                    }
                    else
                        e.Cancel = true;
                }
                finally { pendingDialog.Complete(); interact(false); }
            });
        };
        c.PermissionRequested += (_, e) =>
        {
            if (!e.IsUserInitiated)
            {
                e.State = CoreWebView2PermissionState.Deny;
                return;
            }
            var dialog = e.GetDeferral();
            var host = Uri.TryCreate(e.Uri, UriKind.Absolute, out var u) ? u.Host : "";
            view.BeginInvoke(() => { try { e.State = !blocked && confirm("permission", host + " · " + e.PermissionKind) ? CoreWebView2PermissionState.Allow : CoreWebView2PermissionState.Deny; } finally { dialog.Complete(); } });
        };
        FormWindowState? beforeFullScreen = null;
        c.ContainsFullScreenElementChanged += (_, _) => view.BeginInvoke(() =>
        {
            var form = view.FindForm();
            if (form == null || disposed)
                return;
            if (c.ContainsFullScreenElement && !blocked && beforeFullScreen == null && confirm("fullscreen", ""))
            {
                beforeFullScreen = form.WindowState;
                form.WindowState = FormWindowState.Maximized;
            }
            else if (!c.ContainsFullScreenElement && beforeFullScreen is { } prior)
            {
                form.WindowState = prior;
                beforeFullScreen = null;
            }
        });
        c.ContextMenuRequested += (_, e) =>
        {
            e.Handled = true;
            var menu = new ContextMenuStrip();
            foreach (var key in new[] { "back", "reload", "external" })
                menu.Items.Add(Catalog.Text(data.P.Language, key), null, (_, _) => Action(key));
            interact(true);
            menu.Closed += (_, _) => { interact(false); menu.Dispose(); };
            menu.Show(view, e.Location);
        };
        c.ProcessFailed += (_, e) => { notice("webError"); };
        await c.AddScriptToExecuteOnDocumentCreatedAsync(File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "media", "control.js")));
        if (disposed)
            return;
        if (blocked)
        {
            previousMute = c.IsMuted;
            hasForcedMute = true;
            c.IsMuted = true;
        }
    }
    static bool IsReady(CoreWebView2WebMessageReceivedEventArgs e)
    {
        try
        {
            return e.WebMessageAsJson == "\"media-ready\"";
        }
        catch { return false; }
    }
    string Payload() => JsonSerializer.Serialize(new { kind = "media", epoch, block = blocked, resume = data.P.Resume });
    void PostFrame(CoreWebView2Frame frame)
    {
        try
        {
            frame.PostWebMessageAsJson(Payload());
        }
        catch (InvalidOperationException) { }
        catch (System.Runtime.InteropServices.COMException) { }
    }
    void PostState()
    {
        try
        {
            Core?.PostWebMessageAsJson(Payload());
        }
        catch (InvalidOperationException) { }
        foreach (var f in frames.ToArray())
            PostFrame(f);
    }
    public void SetBlocked(bool next)
    {
        if (blocked == next)
            return;
        blocked = next;
        epoch++;
        suspensionAttempted = false;
        inactiveAt = Environment.TickCount64;
        if (Core is not { } c)
            return;
        if (next)
        {
            previousMute = c.IsMuted;
            hasForcedMute = true;
            c.IsMuted = true;
        }
        else
        {
            c.Resume();
            if (hasForcedMute)
            {
                c.IsMuted = previousMute;
                hasForcedMute = false;
            }
        }
        PostState();
    }
    public async void SuspendWhenIdle(long now)
    {
        if (!blocked || suspensionAttempted || now - inactiveAt < 60_000 || Core is not { } core || view.Visible)
            return;
        suspensionAttempted = true;
        try
        {
            if (await core.TrySuspendAsync() && !blocked && !disposed)
                core.Resume();
        }
        catch (InvalidOperationException) { }
        catch (System.Runtime.InteropServices.COMException) { }
    }
    public void Navigate(string url)
    {
        if (!Preferences.WebUrl(url))
            return;
        pending = url;
        if (Core is { } c && initializing?.IsCompletedSuccessfully == true)
        {
            navigated = true;
            c.Navigate(url);
        }
    }
    public string Url => pending;
    internal async Task ClearHistory()
    {
        if (Core == null && Directory.Exists(Path.Combine(data.Root, "WebView")))
            await Ensure(false);
        await historyClear.WaitAsync();
        try
        {
            if (Core is { } c)
                await c.Profile.ClearBrowsingDataAsync(CoreWebView2BrowsingDataKinds.BrowsingHistory);
        }
        finally { historyClear.Release(); }
    }
    internal async Task FinishPrivateHistory()
    {
        if (data.P.History) return;
        // Leave the active document before the last clear so Chromium has committed its final visit.
        if (Core is { } c && navigated)
        {
            var idle = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
            ulong? blank = null;
            void Starting(object? sender, CoreWebView2NavigationStartingEventArgs e)
            {
                if (e.Uri == "about:blank") blank = e.NavigationId;
            }
            void Completed(object? sender, CoreWebView2NavigationCompletedEventArgs e)
            {
                if (e.NavigationId == blank && e.IsSuccess) idle.TrySetResult();
            }
            closingPrivatePage = true;
            c.NavigationStarting += Starting;
            c.NavigationCompleted += Completed;
            try
            {
                c.Resume();
                c.Navigate("about:blank");
                await idle.Task.WaitAsync(TimeSpan.FromSeconds(6));
            }
            finally
            {
                c.NavigationStarting -= Starting;
                c.NavigationCompleted -= Completed;
                closingPrivatePage = false;
            }
        }
        await ClearHistory();
    }
    internal async void ForgetHistory()
    {
        try
        {
            await ClearHistory();
        }
        catch { notice("actionError"); }
    }
    public void Zoom(int zoom)
    {
        if (Core != null)
            view.ZoomFactor = zoom / 100.0;
    }
    public void Action(string id)
    {
        if (Core is not { } c)
            return;
        switch (id)
        {
            case "back":
                if (c.CanGoBack)
                    c.GoBack();
                break;
            case "forward":
                if (c.CanGoForward)
                    c.GoForward();
                break;
            case "reload":
                c.Reload();
                break;
            case "copy":
                Clipboard.SetText(pending);
                break;
            case "external":
                if (Preferences.WebUrl(pending))
                    OpenExternal(pending);
                break;
            case "findNext":
                if (findReady)
                    c.Find.FindNext();
                break;
            case "findPrevious":
                if (findReady)
                    c.Find.FindPrevious();
                break;
        }
    }

    void ReportFind(CoreWebView2 core)
    {
        if (findReady && !disposed)
            FindChanged?.Invoke(findTerm, Math.Max(0, core.Find.ActiveMatchIndex), core.Find.MatchCount);
    }

    internal async Task Find(string term)
    {
        var version = ++findVersion;
        findTerm = term;
        findReady = false;
        if (disposed || Core is not { } core)
            return;
        try
        {
            if (!findEventsAttached)
            {
                core.Find.MatchCountChanged += (_, _) => ReportFind(core);
                core.Find.ActiveMatchIndexChanged += (_, _) => ReportFind(core);
                findEventsAttached = true;
            }
            if (term.Length == 0)
            {
                core.Find.Stop();
                FindChanged?.Invoke("", 0, 0);
                return;
            }
            var options = core.Environment.CreateFindOptions();
            options.FindTerm = term;
            options.ShouldHighlightAllMatches = true;
            options.SuppressDefaultFindDialog = true;
            await core.Find.StartAsync(options);
            if (version != findVersion || disposed)
                return;
            findReady = true;
            ReportFind(core);
        }
        catch (Exception error) when (error is InvalidOperationException or System.Runtime.InteropServices.COMException or NotImplementedException)
        {
            if (!disposed && version == findVersion)
                notice("actionError");
        }
    }
    internal static void OpenExternal(string uri) => System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo(uri) { UseShellExecute = true });
    public void Dispose()
    {
        disposed = true;
        frames.Clear();
        view.Dispose();
    }
}
