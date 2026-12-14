// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
using Cyberloafing;
using Microsoft.Web.WebView2.Core;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;

internal sealed class WebFlowFixture
{
    internal string Path { get; } = "/web-check-" + Guid.NewGuid().ToString("N") + "/";
    internal static readonly byte[] Note = Encoding.UTF8.GetBytes("River field notes\nDecember survey of the north quay.\n");
    int allowed, acknowledged, toolbar;
    internal int Allowed => Volatile.Read(ref allowed);
    internal int Acknowledged => Volatile.Read(ref acknowledged);
    internal int Toolbar => Volatile.Read(ref toolbar);

    internal (byte[]? Body, string Header) Respond(string target)
    {
        const string html = "Content-Type: text/html; charset=utf-8";
        if (!target.StartsWith(Path, StringComparison.Ordinal))
            return (null, html);
        switch (target[Path.Length..])
        {
            case "index":
                return (Encoding.UTF8.GetBytes("""
                    <!doctype html><html lang="en"><meta charset="utf-8"><meta name="referrer" content="no-referrer">
                    <title>River field notes · local test</title><h1>River field notes</h1>
                    <p><button id="open" onclick="window.open('allowed','_blank')">Open catalogue</button></p>
                    <p><a id="allow" href="allowed" target="_blank" rel="noopener">Open article</a></p>
                    <p><a id="download" href="notes" download="river-notes.txt">Download today's notes</a></p>
                    <script>if (!window.chrome?.webview) fetch('toolbar-receipt', {cache:'no-store',credentials:'omit'}).then(() => setTimeout(() => window.close(), 450));</script>
                    """), html);
            case "allowed":
                Interlocked.Increment(ref allowed);
                return (Encoding.UTF8.GetBytes("""
                    <!doctype html><html lang="en"><meta charset="utf-8"><meta name="referrer" content="no-referrer">
                    <title>River field notes · browser check</title><p>The local browser check has finished. You can close this tab.</p>
                    <script>if (!window.chrome?.webview) fetch('receipt', {cache:'no-store',credentials:'omit'}).then(() => setTimeout(() => window.close(), 450));</script>
                    """), html);
            case "receipt":
                Interlocked.Increment(ref acknowledged);
                return ([], "Content-Type: text/plain");
            case "toolbar-receipt":
                Interlocked.Increment(ref toolbar);
                return ([], "Content-Type: text/plain");
            case "notes":
                return (Note, "Content-Type: text/plain; charset=utf-8\r\nContent-Disposition: attachment; filename=\"river-notes.txt\"");
            default:
                return (null, html);
        }
    }
}

internal sealed partial class Driver
{
    async Task WebFlows()
    {
        string workflow = new Uri(new Uri(server.Url), server.Actions.Path + "index").AbsoluteUri;
        string destination = Path.Combine(shell.data.Root, "approved-download");
        Directory.CreateDirectory(destination);
        shell.data.P.Url = workflow;
        shell.remote.Navigate(workflow);
        shell.OpenPage("web");
        PointInside();
        await Until("!!document.getElementById('download')", "local link and download page", shell.site);
        await Wait(() => Task.FromResult(shell.site.Visible && Equals(Field(shell.remote, "blocked"), false)), "remote viewport visible and interactive");
        await Task.Delay(650);
        var core = shell.site.CoreWebView2;
        core.Profile.DefaultDownloadFolderPath = destination;
        var selections = new List<bool>();
        core.NewWindowRequested += (_, e) => selections.Add(e.IsUserInitiated);
        var downloads = new List<CoreWebView2DownloadOperation>();
        core.DownloadStarting += (_, e) => downloads.Add(e.DownloadOperation);

        foreach (var selector in new[] { "#allow", "#open" })
        {
            await Case(selector + " opens in the current WebView and Back returns to the original page", async () =>
            {
                var count = selections.Count;
                await Click(selector, shell.site);
                await Wait(() => Task.FromResult(core.Source == new Uri(new Uri(workflow), "allowed").AbsoluteUri && core.CanGoBack),
                    "internal destination");
                if (selections.Count != count + 1 || !selections[^1] || server.Actions.Acknowledged != 0 ||
                    (GetWindowLong(shell.Handle, -20) & 8) == 0)
                    throw new InvalidOperationException("popup ownership, external launch or topmost mismatch");
                using var overlapping = new Form { StartPosition = FormStartPosition.Manual, Bounds = shell.Bounds, ShowInTaskbar = false };
                overlapping.Show();
                await Task.Delay(150);
                var point = shell.PointToScreen(new Point(52, 160));
                if (GetAncestor(WindowFromPoint(point), 2) != shell.Handle)
                    throw new InvalidOperationException("An ordinary window covered the pinned player");
                overlapping.Close();
                shell.remote.Action("back");
                await Until("!!document.getElementById('download')", "back to local page", shell.site);
            });
        }
        await Case("native Save As cancellation stops the download without a saved file", async () =>
        {
            await ClickDialog("#download", 2, null);
            await Wait(() => Task.FromResult(downloads.Count == 1 && downloads[0].State == CoreWebView2DownloadState.Interrupted), "download cancellation");
            if (downloads[0].InterruptReason != CoreWebView2DownloadInterruptReason.UserCanceled || Directory.EnumerateFileSystemEntries(destination).Any())
                throw new InvalidOperationException("cancellation did not leave the isolated download directory empty");
        });
        await Case("native Save As writes only the selected text file with its original bytes", async () =>
        {
            string selected = Path.Combine(destination, "river-survey.txt");
            await ClickDialog("#download", 1, selected);
            await Wait(() => Task.FromResult(downloads.Count == 2 && downloads[1].State == CoreWebView2DownloadState.Completed && File.Exists(selected)), "approved download");
            var bytes = File.ReadAllBytes(selected);
            if (!bytes.SequenceEqual(WebFlowFixture.Note) || Directory.EnumerateFiles(destination).Count() != 1)
                throw new InvalidOperationException("downloaded bytes or filename differ");
            metadata["download"] = new
            {
                bytes = bytes.Length,
                sha256 = Convert.ToHexString(SHA256.HashData(bytes)).ToLowerInvariant()
            };
        });
        await Case("web tools open-current-page button hands the active URL to the registered system browser", async () =>
        {
            if (server.Actions.Toolbar != 0)
                throw new InvalidOperationException("control page received a browser receipt before its toolbar action");
            await Click("#webnav form button:last-of-type");
            await Has(".pad .actions button");
            var actions = await Js(shell.ui, "Array.from(document.querySelectorAll('.pad .actions:first-of-type button'), b => b.textContent.trim())");
            var titles = actions.EnumerateArray().Select(a => a.GetString()).ToList();
            int external = titles.IndexOf(Catalog.Text(shell.data.P.Language, "external"));
            if (external < 0)
                throw new InvalidOperationException("system browser action missing");
            await Click(".pad .actions:first-of-type button:nth-of-type(" + (external + 1) + ")");
            await Wait(() => Task.FromResult(server.Actions.Toolbar > 0), "external browser received the current address", 22000);
        });
        metadata["browserReceipt"] = new
        {
            allowedDestinationRequests = server.Actions.Allowed,
            externalPageReceipts = server.Actions.Acknowledged,
            toolbarReceipts = server.Actions.Toolbar,
            userInitiated = selections.ToArray(),
            originalWebViewRetained = core.Source == workflow
        };
        metadata["downloadStates"] = downloads.Select(d => new { state = d.State.ToString(), reason = d.InterruptReason.ToString() }).ToArray();
    }

    [DllImport("user32.dll")] static extern IntPtr GetLastActivePopup(IntPtr hwnd);
    [DllImport("user32.dll")] static extern IntPtr GetWindow(IntPtr hwnd, uint command);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr hwnd, out uint process);
    [DllImport("user32.dll")] static extern IntPtr GetDlgItem(IntPtr hwnd, int id);
    [DllImport("user32.dll")] static extern int GetDlgCtrlID(IntPtr hwnd);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr hwnd);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr hwnd, StringBuilder value, int capacity);
    delegate bool WindowVisitor(IntPtr window, IntPtr state);
    [DllImport("user32.dll")] static extern bool EnumChildWindows(IntPtr hwnd, WindowVisitor visitor, IntPtr state);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr SendMessageTimeout(IntPtr window, uint message, IntPtr wParam, string value, uint flags, uint timeout, out IntPtr result);

    static string WindowClass(IntPtr hwnd)
    {
        var name = new StringBuilder(96);
        GetClassName(hwnd, name, name.Capacity);
        return name.ToString();
    }
    static List<IntPtr> Children(IntPtr hwnd)
    {
        var children = new List<IntPtr>();
        EnumChildWindows(hwnd, (child, _) => { children.Add(child); return true; }, IntPtr.Zero);
        return children;
    }
    async Task ClickDialog(string selector, int buttonId, string? selectedPath)
    {
        var owner = shell.Handle;
        using var stop = new CancellationTokenSource(TimeSpan.FromSeconds(12));
        var action = Task.Run(async () =>
        {
            string observed = "";
            try
            {
                while (!stop.IsCancellationRequested)
                {
                    var dialog = GetLastActivePopup(owner);
                    if (dialog != owner && WindowClass(dialog) == "#32770" && IsWindowVisible(dialog) && GetWindow(dialog, 4) == owner &&
                        GetWindowThreadProcessId(dialog, out var pid) != 0 && pid == Environment.ProcessId)
                    {
                        var button = GetDlgItem(dialog, buttonId);
                        if (button != IntPtr.Zero && IsWindowVisible(button))
                        {
                            if (selectedPath != null)
                            {
                                var controls = Children(dialog);
                                var box = controls.FirstOrDefault(h => GetDlgCtrlID(h) == 1148);
                                var edit = WindowClass(box) == "Edit" ? box : box == IntPtr.Zero ? IntPtr.Zero : Children(box).FirstOrDefault(h => WindowClass(h) == "Edit");
                                if (edit == IntPtr.Zero)
                                {
                                    var filenameControls = controls.Where(h => WindowClass(h) == "Edit" && GetDlgCtrlID(h) == 1001 && IsWindowVisible(h)).ToArray();
                                    edit = filenameControls.Length == 1 ? filenameControls[0] : IntPtr.Zero;
                                }
                                if (edit == IntPtr.Zero)
                                {
                                    observed = string.Join(" ", controls.Select(h => WindowClass(h) + "/" + GetDlgCtrlID(h)).Distinct());
                                    await Task.Delay(120, stop.Token);
                                    continue;
                                }
                                if (SendMessageTimeout(edit, 0x000C, IntPtr.Zero, selectedPath, 2, 1600, out _) == IntPtr.Zero)
                                    throw new InvalidOperationException("native filename input refused the selected path");
                            }
                            if (!PostMessage(button, 0x00F5, IntPtr.Zero, IntPtr.Zero))
                                throw new InvalidOperationException("native dialog button unavailable");
                            return;
                        }
                    }
                    await Task.Delay(90, stop.Token);
                }
            }
            catch (OperationCanceledException) when (stop.IsCancellationRequested) { }
            throw new TimeoutException("native workflow dialog " + buttonId + " " + observed);
        });
        try
        {
            await Click(selector, shell.site);
            await action;
        }
        finally
        {
            stop.Cancel();
            var dialog = GetLastActivePopup(owner);
            if (dialog != owner && WindowClass(dialog) == "#32770" && GetWindow(dialog, 4) == owner)
            {
                var dismiss = GetDlgItem(dialog, 2);
                if (action.IsFaulted && dismiss != IntPtr.Zero)
                    PostMessage(dismiss, 0x00F5, IntPtr.Zero, IntPtr.Zero);
            }
        }
    }
}
