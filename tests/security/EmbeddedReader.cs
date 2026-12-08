// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
using Cyberloafing;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using System.Diagnostics;
using System.Text.Json;

internal static class EmbeddedReader
{
    private sealed class ProbeWindow : Form
    {
        protected override bool ShowWithoutActivation => true;
    }

    internal static void Verify()
    {
        var profile = Directory.CreateTempSubdirectory("cyberloafing-reader-probe-");
        Exception? failure = null;
        var thread = new Thread(() =>
        {
            Application.SetHighDpiMode(HighDpiMode.PerMonitorV2);
            using var window = new ProbeWindow {
                ShowInTaskbar = false, StartPosition = FormStartPosition.Manual,
                Location = new Point(-30000, -30000), Size = new Size(760,520)
            };
            using var view = new WebView2 { Dock = DockStyle.Fill };
            window.Controls.Add(view);
            window.Shown += async (_, _) =>
            {
                try { await Exercise(view, profile.FullName).WaitAsync(TimeSpan.FromSeconds(40)); }
                catch (Exception ex) { failure = ex; }
                finally { window.Close(); }
            };
            Application.Run(window);
        }) { IsBackground = true };
        thread.SetApartmentState(ApartmentState.STA);
        thread.Start();
        if (!thread.Join(TimeSpan.FromSeconds(45))) throw new TimeoutException("Embedded reader test did not exit");
        if (profile.Parent?.FullName.Equals(Path.GetFullPath(Path.GetTempPath()).TrimEnd(Path.DirectorySeparatorChar),StringComparison.OrdinalIgnoreCase) == true &&
            profile.Name.StartsWith("cyberloafing-reader-probe-",StringComparison.Ordinal))
        {
            // WebView2 can still finish closing its own files after the controller is disposed.
            for (int attempt=0;attempt<12 && Directory.Exists(profile.FullName);attempt++)
            {
                try { DeleteFixture(profile); }
                catch (IOException) { Thread.Sleep(200); }
                catch (UnauthorizedAccessException) { Thread.Sleep(200); }
            }
        }
        if (failure != null) throw new InvalidOperationException("Embedded reader check failed", failure);
    }

    private static void DeleteFixture(DirectoryInfo folder)
    {
        if (folder.Attributes.HasFlag(FileAttributes.ReparsePoint)) return;
        foreach (var entry in folder.EnumerateFileSystemInfos())
        {
            if (entry.Attributes.HasFlag(FileAttributes.ReparsePoint)) continue;
            if (entry is DirectoryInfo child) DeleteFixture(child);
            else entry.Delete();
        }
        if (!folder.EnumerateFileSystemInfos().Any()) folder.Delete(false);
    }

    private static async Task Exercise(WebView2 view, string profile)
    {
        var env = await CoreWebView2Environment.CreateAsync(null, profile);
        await view.EnsureCoreWebView2Async(env);
        var core = view.CoreWebView2;
        core.Settings.AreHostObjectsAllowed = false;
        core.SetVirtualHostNameToFolderMapping(new Uri(Shell.Origin).Host,Path.Combine(AppContext.BaseDirectory,"ui"),CoreWebView2HostResourceAccessKind.DenyCors);
        core.NavigationStarting += (_,e) => e.Cancel = !Shell.Trusted(e.Uri);
        core.FrameNavigationStarting += (_,e) => e.Cancel = e.Uri != Shell.Origin + "/readers/viewer.html" && e.Uri != "about:blank";
        var frameReady = new TaskCompletionSource<CoreWebView2Frame>(TaskCreationOptions.RunContinuationsAsynchronously);
        core.FrameCreated += (_,e) => frameReady.TrySetResult(e.Frame);
        var prefs = new Preferences { Language = "en-US" };
        core.WebMessageReceived += (_,e) =>
        {
            if (!Shell.Trusted(e.Source) || !Shell.Trusted(core.Source)) return;
            using var json = JsonDocument.Parse(e.WebMessageAsJson);
            if (json.RootElement.GetProperty("cmd").GetString() != "hello") return;
            void Send(object message) => core.PostWebMessageAsJson(JsonSerializer.Serialize(message,DataStore.Json));
            Send(new { type="init",prefs,product=Catalog.Product,ui=new Dictionary<string,string>(),drafts=new Dictionary<string,string>(),paused=true });
            Send(new { type="route",page="novel",token=1,locked=false,cover=false });
        };
        core.Navigate(Shell.Origin + "/index.html");
        await Until(() => core.ExecuteScriptAsync("!!document.querySelector('.r-card-main')"));
        await core.ExecuteScriptAsync("document.querySelector('.r-card-main').click()");
        var frame = await frameReady.Task.WaitAsync(TimeSpan.FromSeconds(8));
        await Until(() => frame.ExecuteScriptAsync("document.querySelector('h1')?.textContent?.includes('The first mark') === true"));
        var opaque = await core.ExecuteScriptAsync("document.querySelector('iframe.r-page').contentDocument === null");
        var singleRuntime = await frame.ExecuteScriptAsync("self.origin === 'null' && document.scripts.length === 1");
        if (opaque != "true" || singleRuntime != "true")
            throw new InvalidOperationException("Book frame did not have the expected origin and script policy");
        Console.WriteLine("PASS WebView2 " + env.BrowserVersionString + " loaded installed EPUB under DenyCors, isolated frame and hashed script");
    }

    private static async Task Until(Func<Task<string>> predicate)
    {
        var timer = Stopwatch.StartNew();
        while (timer.Elapsed < TimeSpan.FromSeconds(10))
        {
            if (await predicate() == "true") return;
            await Task.Delay(60);
        }
        throw new TimeoutException("Reader DOM did not reach the expected state");
    }
}
