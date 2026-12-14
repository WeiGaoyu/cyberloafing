// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
using Cyberloafing;
internal static class AcceptanceProgram
{
    [STAThread]
    static int Main(string[] args)
    {
        if (args.Length != 4 || args[0] is not ("suite" or "warm" or "perf" or "sites" or "suspend" or "system" or "webflow" or "links" or "latency" or "office") || !long.TryParse(args[3], out var ticks))
            return 2;
        var root = Path.GetFullPath(args[1]);
        var outDir = Path.GetFullPath(args[2]);
        Directory.CreateDirectory(outDir);
        var bounded = Path.GetFullPath(Path.GetTempPath()) + Path.DirectorySeparatorChar;
        if (!root.StartsWith(bounded.TrimEnd('\\') + "\\", StringComparison.OrdinalIgnoreCase) || !Path.GetFileName(root).StartsWith("cyberloafing-acceptance-", StringComparison.Ordinal))
            return 3;
        Directory.CreateDirectory(root);
        using var server = new Loopback();
        Application.SetHighDpiMode(HighDpiMode.PerMonitorV2);
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        var data = new DataStore(root);
        data.P.Url = server.Url;
        data.P.AlwaysVisible = true;
        data.P.Window = Box.From(Center());
        data.P.Follow = true;
        data.P.Language = "zh-CN";
        data.P.PageWidth = 0;
        using var shell = new Shell(data);
        var driver = new Driver(shell, outDir, server, ticks);
        var exit = 1;
        shell.Shown += async (_, _) => { exit = await driver.Run(args[0]); shell.Quit(); };
        Application.Run(shell);
        return exit;
    }
    static Rectangle Center()
    {
        var a = Screen.PrimaryScreen!.WorkingArea;
        int w = Math.Min(a.Width - 40, 900), h = Math.Min(a.Height - 40, 660);
        return new(a.X + (a.Width - w) / 2, a.Y + (a.Height - h) / 2, w, h);
    }
}
