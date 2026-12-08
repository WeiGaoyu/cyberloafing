// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
using Cyberloafing;
using Microsoft.Win32;

internal static class RegisteredUninstaller
{
    internal static void VerifySyntax()
    {
        const string file = @"C:\测试 profile\Programs\cyberloafing-maintenance\unins000.exe";
        var quoted = "\"" + file + "\"";
        if (Shell.UninstallExecutable(quoted + " /LOG") != file || Shell.UninstallExecutable(quoted) != file)
            throw new InvalidOperationException("The app did not recognize the two Inno registration forms");
        foreach (var invalid in new[] { quoted + " /SILENT", quoted + " /LOG /extra", file + " /LOG", quoted + "\n/LOG" })
            if (Shell.UninstallExecutable(invalid) != null)
                throw new InvalidOperationException("The app accepted an unexpected uninstall command");
        Console.WriteLine("PASS About recognizes Inno's optional /LOG and rejects other argument forms");
    }

    internal static void VerifyInstalled(string expected)
    {
        const string keyName = @"Software\Microsoft\Windows\CurrentVersion\Uninstall\{B3CCD1B4-6A73-4251-AB95-51686D47EB15}_is1";
        using var hive = RegistryKey.OpenBaseKey(RegistryHive.CurrentUser, RegistryView.Registry64);
        using var key = hive.OpenSubKey(keyName);
        var command = key?.GetValue("UninstallString") as string;
        var path = Shell.UninstallExecutable(command);
        if (!string.Equals(path, expected, StringComparison.OrdinalIgnoreCase) || !File.Exists(path))
            throw new InvalidOperationException("About did not resolve the registered production uninstaller");
        Console.WriteLine("PASS About's production parser resolved the current, installed Inno executable");
    }
}
