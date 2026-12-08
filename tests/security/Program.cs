// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
using Cyberloafing;

static void Check(bool value, string name)
{
    if (!value) throw new InvalidOperationException(name);
    Console.WriteLine("PASS " + name);
}

RegisteredUninstaller.VerifySyntax();
if (args is ["--verify-host-location", var expectedFolder])
{
    var expected = Path.GetFullPath(expectedFolder).TrimEnd('\\');
    Check(Path.GetFullPath(AppContext.BaseDirectory).TrimEnd('\\').Equals(expected, StringComparison.OrdinalIgnoreCase) &&
          string.Equals(typeof(Shell).Assembly.Location, Path.Combine(expected, "cyberloafing.dll"), StringComparison.OrdinalIgnoreCase),
        "test harness loads the installed product assembly from its registered application directory");
    Console.WriteLine(".NET runtime " + Environment.Version + " in " + System.Runtime.InteropServices.RuntimeEnvironment.GetRuntimeDirectory());
    return;
}
if (args is ["--installed-about-ui"])
{
    InstalledAbout.Verify();
    return;
}
if (args is ["--installed-uninstaller", var expectedUninstaller])
{
    RegisteredUninstaller.VerifyInstalled(expectedUninstaller);
    return;
}
var panel = Shell.Origin + "/index.html";
Check(Shell.Trusted(panel) && Shell.Trusted(panel + "#settings"), "installed top-level panel is recognized");
var otherSources = new[] {
    "null", "about:blank", "file:///C:/books/index.html", Shell.Origin + "/readers/viewer.html",
    Shell.Origin + "/other.html", panel + "?q=1", "http://panel.cyberloafing.invalid/index.html",
    "https://panel.cyberloafing.invalid:444/index.html", "https://example.org/index.html"
};
Check(otherSources.All(url => !Shell.Trusted(url)), "book pages, unrelated local content and external origins cannot be trusted UI senders");
Check(Preferences.WebUrl("https://example.org/read?q=1#note") && Preferences.WebUrl("http://localhost:8080/test"),
    "ordinary HTTP and HTTPS content remains accessible");
Check(new[] { "about:blank", "file:///C:/books/title.txt", "mailto:demo@example.org", "https://user@example.org/read", new string('a',4097) }
    .All(url => !Preferences.WebUrl(url)), "browser address policy excludes credentials, oversized values and non-web schemes");
Check(!Shell.ValidPage("C:/Book") && !Shell.ValidPage("shell") && !Shell.ValidPage("viewer.html") && Shell.ValidPage("novel"),
    "the panel can route only to defined content and settings pages");

var isolated = Directory.CreateTempSubdirectory("cyberloafing-boundary-");
try
{
    var store = new DataStore(isolated.FullName);
    store.Ui["reader.v1.novel.last"] = "\"r1-reading\"";
    store.Save("settings/ui.json", store.Ui);
    store.Ui["reader.v1.novel.last"] = "\"r1-later\"";
    store.Save("settings/ui.json", store.Ui);
    var configDir = Path.Combine(isolated.FullName, "settings");
    File.WriteAllText(Path.Combine(configDir, "ui.json"), """{"reader.v1.novel.last":null}""");
    var recovered = new DataStore(isolated.FullName);
    Check(recovered.Recovered && recovered.Ui.GetValueOrDefault("reader.v1.novel.last") == "\"r1-reading\"",
        "a syntactically valid invalid UI record restores the prior atomically saved reading state");
    store.Drafts["workbench.v1.code"] = """{"version":1,"data":{"files":[]}}""";
    store.Save("workspace/drafts.json", store.Drafts);
    var workspaceDir = Path.Combine(isolated.FullName, "workspace");
    File.WriteAllText(Path.Combine(workspaceDir, "drafts.json"), """{"workbench.v1.code":null}""");
    var safe = new DataStore(isolated.FullName);
    Check(safe.Recovered && safe.Drafts.Count == 0 && Directory.GetFiles(workspaceDir, "drafts.json.corrupt-*").Length > 0,
        "an invalid draft store without a backup gets a fresh store and preserves its damaged input");
}
finally
{
    // Only the two fixture directories and directly created regular files can be removed.
    foreach (var name in new[] { "settings", "workspace" })
    {
        var folder = new DirectoryInfo(Path.Combine(isolated.FullName, name));
        if (!folder.Exists || folder.Attributes.HasFlag(FileAttributes.ReparsePoint)) continue;
        foreach (var file in folder.EnumerateFiles())
            if (!file.Attributes.HasFlag(FileAttributes.ReparsePoint)) file.Delete();
        if (!folder.EnumerateFileSystemInfos().Any()) folder.Delete(false);
    }
    if (!isolated.EnumerateFileSystemInfos().Any()) isolated.Delete(false);
}
if (args.Contains("--webview", StringComparer.Ordinal))
    EmbeddedReader.Verify();
