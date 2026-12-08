// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
using System.Text.Json;
using System.Runtime.CompilerServices;
[assembly: InternalsVisibleTo("Desktop.Acceptance")]
[assembly: InternalsVisibleTo("Desktop.Security")]
[assembly: InternalsVisibleTo("Desktop.Navigation")]
namespace Cyberloafing;

internal static class Program
{
    [STAThread]
    static void Main()
    {
        ApplicationConfiguration.Initialize();
        using var mutex = new Mutex(true, @"Local\cyberloafing.Desktop", out var first);
        if (!first)
        {
            try
            {
                using var existing = EventWaitHandle.OpenExisting(@"Local\cyberloafing.Restore");
                existing.Set();
            }
            catch (WaitHandleCannotBeOpenedException) { }
            return;
        }
        using var signal = new EventWaitHandle(false, EventResetMode.AutoReset, @"Local\cyberloafing.Restore");
        var root = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "cyberloafing");
        using var shell = new Shell(new DataStore(root));
        var registration = ThreadPool.RegisterWaitForSingleObject(signal, (_, _) => { if (shell.IsHandleCreated && !shell.IsDisposed) shell.BeginInvoke(() => shell.RestoreExplicit()); }, null, -1, false);
        try
        {
            Application.Run(shell);
        }
        finally { registration.Unregister(null); }
    }
}
internal sealed record Product(string Name, string Author, string Version, string DisplayVersion, string Repository);
internal static class Catalog
{
    public static readonly Product Product = JsonSerializer.Deserialize<Product>(File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "product.json")), DataStore.Json)!;
    public static readonly Dictionary<string, string[]> Labels = JsonSerializer.Deserialize<Dictionary<string, string[]>>(File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "ui", "labels.json")))!;
    public static string Text(string language, string key) => Labels.TryGetValue(key, out var pair) ? pair[language == "zh-CN" ? 0 : 1] : key;
}
