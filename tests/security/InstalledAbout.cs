// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
using Cyberloafing;
using Microsoft.Win32;
using Microsoft.Web.WebView2.WinForms;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.Json;

internal static class InstalledAbout
{
    private delegate bool Visit(IntPtr window, IntPtr argument);
    [DllImport("user32.dll")] private static extern bool EnumWindows(Visit visit, IntPtr argument);
    [DllImport("user32.dll")] private static extern bool EnumChildWindows(IntPtr parent, Visit visit, IntPtr argument);
    [DllImport("user32.dll")] private static extern uint GetWindowThreadProcessId(IntPtr window, out uint process);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] private static extern int GetClassName(IntPtr window, StringBuilder name, int length);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] private static extern int GetWindowText(IntPtr window, StringBuilder name, int length);
    [DllImport("user32.dll")] private static extern IntPtr GetDlgItem(IntPtr window, int id);
    [DllImport("user32.dll")] private static extern bool PostMessage(IntPtr window, uint msg, IntPtr wp, IntPtr lp);

    private static bool AcceptOwnPrompt()
    {
        bool accepted = false;
        EnumWindows((window, _) =>
        {
            GetWindowThreadProcessId(window, out uint process);
            if (process != Environment.ProcessId) return true;
            var text = new StringBuilder(500);
            GetClassName(window, text, text.Capacity);
            if (text.ToString() != "#32770") return true;
            bool matches = false;
            EnumChildWindows(window, (child, unused) =>
            {
                text.Clear(); GetWindowText(child, text, text.Capacity);
                matches = text.ToString().Contains("Save and quit the app to open the uninstaller?", StringComparison.Ordinal);
                return !matches;
            }, IntPtr.Zero);
            var yes = GetDlgItem(window, 6);
            if (matches && yes != IntPtr.Zero)
                accepted = PostMessage(yes, 0x00F5, IntPtr.Zero, IntPtr.Zero);
            return !accepted;
        }, IntPtr.Zero);
        return accepted;
    }

    private static IEnumerable<Control> Descendants(Control root)
    {
        foreach (Control child in root.Controls)
        {
            yield return child;
            foreach (var nested in Descendants(child)) yield return nested;
        }
    }

    internal static void Verify()
    {
        var here = Path.GetFullPath(AppContext.BaseDirectory).TrimEnd('\\');
        var marker = Path.Combine(here, ".disposable-about-test");
        var nonce = Environment.GetEnvironmentVariable("CYBERLOAFING_DISPOSABLE_UI");
        if (!Guid.TryParseExact(nonce, "N", out _) || !File.Exists(marker) || File.ReadAllText(marker) != nonce)
            throw new InvalidOperationException("Missing disposable installation marker");
        using var hive = RegistryKey.OpenBaseKey(RegistryHive.CurrentUser, RegistryView.Registry64);
        using var key = hive.OpenSubKey(@"Software\Microsoft\Windows\CurrentVersion\Uninstall\{B3CCD1B4-6A73-4251-AB95-51686D47EB15}_is1");
        var registered = key?.GetValue("InstallLocation") as string;
        if (registered is null || !Path.GetFullPath(registered).TrimEnd('\\').Equals(here, StringComparison.OrdinalIgnoreCase))
            throw new InvalidOperationException("The harness must run beside the registered production executable");

        var buttonRequested = new ManualResetEventSlim();
        var confirm = Task.Run(() =>
        {
            if (!buttonRequested.Wait(TimeSpan.FromSeconds(48))) return false;
            var clock = Stopwatch.StartNew();
            while (clock.Elapsed.TotalSeconds < 15)
            {
                if (AcceptOwnPrompt()) { Console.WriteLine("PASS accepted the product's native uninstall confirmation"); return true; }
                Thread.Sleep(80);
            }
            return false;
        });
        var stages = new[] { "Settings", "About", "Uninstall app" };
        int stage = 0;
        Exception? failure = null;
        var ui = new Thread(() =>
        {
            using var poll = new System.Windows.Forms.Timer { Interval = 140 };
            bool busy = false;
            poll.Tick += async (_, _) =>
            {
                if (busy || stage >= stages.Length) return;
                var shell = Application.OpenForms.OfType<Shell>().SingleOrDefault();
                if (shell is null) return;
                var panel = Descendants(shell).OfType<WebView2>().FirstOrDefault(view =>
                    view.CoreWebView2 is not null && Shell.Trusted(view.Source?.AbsoluteUri));
                if (panel is null) return;
                busy = true;
                try
                {
                    var label = JsonSerializer.Serialize(stages[stage]);
                    // Dispatch a click on the same enabled, visible button a user can select.
                    var script = "(()=>{const text=" + label + ";const b=[...document.querySelectorAll('button')].find(x=>" +
                        "!x.disabled&&x.getClientRects().length&&[x.getAttribute('aria-label'),x.title,x.textContent.trim()].includes(text));" +
                        "if(!b)return false;b.click();return true})()";
                    if (stage == 2) buttonRequested.Set();
                    if (await panel.ExecuteScriptAsync(script) == "true")
                    {
                        Console.WriteLine("PASS clicked visible local panel button: " + stages[stage++]);
                        if (stage == stages.Length) poll.Stop();
                    }
                }
                catch (Exception error)
                {
                    failure = error;
                    poll.Stop();
                    shell.Close();
                }
                finally { busy = false; }
            };
            EventHandler? idle = null;
            idle = (_, _) =>
            {
                Application.Idle -= idle;
                poll.Start();
            };
            Application.Idle += idle;
            try
            {
                // Execute the installed application's original STA entry point, including its mutex,
                // exit, draft flushing and registered-uninstaller launch. No test IPC is added.
                typeof(Shell).Assembly.EntryPoint!.Invoke(null, null);
            }
            catch (Exception error) { failure = error.GetBaseException(); }
            finally { Application.Idle -= idle; }
        }) { IsBackground = true };
        ui.SetApartmentState(ApartmentState.STA);
        ui.Start();
        if (!ui.Join(TimeSpan.FromSeconds(65)))
            throw new TimeoutException("Installed product did not exit after stage " + stage);
        if (failure is not null) throw new InvalidOperationException("Installed About interaction failed", failure);
        if (stage != 3 || !confirm.GetAwaiter().GetResult()) throw new InvalidOperationException("Incomplete About interaction");
        Console.WriteLine("PASS installed product entry point returned after its About command");
    }
}
