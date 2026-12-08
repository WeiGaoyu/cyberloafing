// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
using System.Runtime.InteropServices;
using System.Text.Json;
using Cyberloafing;

namespace Cyberloafing.NavigationChecks;

static class Program
{
    [STAThread]
    static int Main(string[] args)
    {
        if (args.Length != 0 && (args.Length != 2 || args[0] != "--evidence"))
            throw new ArgumentException("Usage: Desktop.Navigation [--evidence output.json]");
        Application.SetHighDpiMode(HighDpiMode.PerMonitorV2);
        Application.EnableVisualStyles();
        var fixture = Directory.CreateTempSubdirectory("cyberloafing-navigation-");
        try
        {
            using var a = new FixtureSite("a", "127.0.0.1");
            using var b = new FixtureSite("b", "127.0.0.2");
            var data = new DataStore(fixture.FullName);
            data.P.Url = a.Url;
            data.P.AlwaysVisible = true;
            data.P.Topmost = false;
            data.P.Follow = false;
            data.P.CloseToTray = false;
            data.P.Language = "en-US";
            data.P.Hotkey = "Ctrl+Shift+F7";
            data.P.EditorHotkey = "Ctrl+Shift+F8";
            data.P.HideHotkey = "Ctrl+Shift+F9";
            var checks = Run(data, a, b, check => check.Exercise());
            int? before = ReadHistory(fixture.FullName);
            if (before is not > 0) throw new InvalidOperationException("Expected actual visits in the isolated, closed Chromium history: " + HistoryDatabase.LastStatus);
            Console.WriteLine("Closed Chromium rows before clear: " + before);
            var clear = Run(new DataStore(fixture.FullName), a, b, check => check.ExerciseClear(before.Value));
            int? afterClear=ReadHistory(fixture.FullName);
            if (afterClear!=0) throw new InvalidOperationException("Chromium retained visits after an explicit clear");
            checks.Results.Add("closed-chromium-after-explicit-clear", new {rows=afterClear, recordingStillEnabled=true});
            var privacy = Run(new DataStore(fixture.FullName), a, b, check => check.ExerciseDisabled());
            var restored = new DataStore(fixture.FullName);
            privacy.VerifyRestored(restored);
            foreach (var item in clear.Results) checks.Results.Add(item.Key, item.Value);
            foreach (var item in privacy.Results) checks.Results.Add(item.Key, item.Value);
            string evidence = JsonSerializer.Serialize(new
            {
                measured = DateTimeOffset.UtcNow,
                platform = RuntimeInformation.OSDescription,
                runtime = checks.RuntimeVersion,
                dpi = checks.Dpi,
                counts = new { a = a.Requests, b = b.Requests },
                checks = checks.Results
            }, DataStore.Json);
            if (args.Length == 2) File.WriteAllText(Path.GetFullPath(args[1]), evidence + Environment.NewLine);
            Console.WriteLine(evidence);
            return 0;
        }
        catch (Exception ex) { Console.Error.WriteLine(ex); return 1; }
        finally { Cleanup(fixture); }
    }

    static NavigationChecks Run(DataStore data, FixtureSite a, FixtureSite b, Func<NavigationChecks, Task> exercise)
    {
        using var shell = new Shell(data) { Location = new Point(-12000, -12000), ShowInTaskbar = false };
        var checks = new NavigationChecks(shell, a, b);
        Exception? failure = null;
        shell.Shown += async (_, _) =>
        {
            try { await exercise(checks).WaitAsync(TimeSpan.FromMinutes(2)); }
            catch (Exception ex) { failure=ex; }
            finally { shell.Quit(); }
        };
        Application.Run(shell);
        if (failure!=null) throw new InvalidOperationException("Navigation check failed", failure);
        return checks;
    }

    internal static int? ReadHistory(string root)
    {
        for (int attempt=0; attempt<45; attempt++)
        {
            int? count=HistoryDatabase.FixtureRows(root);
            if (count!=null) return count;
            Thread.Sleep(200);
        }
        return null;
    }

    static void Cleanup(DirectoryInfo root)
    {
        string parent = Path.GetFullPath(Path.GetTempPath()).TrimEnd(Path.DirectorySeparatorChar);
        if (root.Parent?.FullName.Equals(parent, StringComparison.OrdinalIgnoreCase) != true ||
            !root.Name.StartsWith("cyberloafing-navigation-", StringComparison.Ordinal)) return;
        for (int i = 0; i < 25 && Directory.Exists(root.FullName); i++)
        {
            try { RemoveTree(root); }
            catch (IOException) { Thread.Sleep(200); }
            catch (UnauthorizedAccessException) { Thread.Sleep(200); }
        }
    }

    static void RemoveTree(DirectoryInfo dir)
    {
        if (!dir.Attributes.HasFlag(FileAttributes.ReparsePoint))
            foreach (var child in dir.EnumerateFileSystemInfos())
                if (child is DirectoryInfo sub) RemoveTree(sub); else child.Delete();
        dir.Delete();
    }
}
