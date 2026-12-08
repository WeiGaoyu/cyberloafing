// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
using Cyberloafing;
using System.Reflection;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
internal sealed partial class Driver
{
    const BindingFlags Member = BindingFlags.Instance | BindingFlags.NonPublic | BindingFlags.Public;
    static object? Field(object instance, string name) => instance.GetType().GetField(name, Member)?.GetValue(instance);
    static bool? IsControllerVisible(WebView2 view)
    {
        var t = view.GetType();
        foreach (var p in t.GetProperties(Member))
            if (typeof(CoreWebView2Controller).IsAssignableFrom(p.PropertyType) && p.GetIndexParameters().Length == 0 && p.GetValue(view) is CoreWebView2Controller c)
                return c.IsVisible;
        foreach (var f in t.GetFields(Member))
            if (f.GetValue(view) is CoreWebView2Controller c)
                return c.IsVisible;
        return null;
    }
    async Task ShortSuspend()
    {
        await Web();
        await Until("!document.querySelector('video').paused", "playing before short probe", shell.site);
        await Js(shell.site, "window.beforeSleep='same-page'");
        shell.data.P.Follow = false;
        var anchor = Screen.FromControl(shell).WorkingArea.Location;
        shell.data.P.Region = new Box(anchor.X, anchor.Y, 12, 12);
        PointInside();
        shell.Emergency();
        await Task.Delay(33000);
        await Task.Delay(33000);
        bool native = shell.ui.CoreWebView2.IsSuspended && shell.site.CoreWebView2.IsSuspended;
        metadata["managedHidden"] = !shell.Visible;
        metadata["localAttempt"] = Field(shell, "localSuspendAttempt") ?? false;
        metadata["remoteAttempt"] = Field(shell.remote, "suspensionAttempted") ?? false;
        foreach (var (name, v) in new[] { ("local", shell.ui), ("remote", shell.site) })
        {
            metadata[name + "ControlVisible"] = v.Visible;
            metadata[name + "ControllerVisible"] = IsControllerVisible(v)?.ToString() ?? "unavailable";
            metadata[name + "Suspended"] = v.CoreWebView2.IsSuspended;
            if (!v.CoreWebView2.IsSuspended)
                try
                {
                    metadata[name + "DiagnosticTrySuspend"] = await v.CoreWebView2.TrySuspendAsync();
                }
                catch (Exception e) { metadata[name + "DiagnosticTrySuspend"] = e.GetType().Name + " / 0x" + e.HResult.ToString("X8"); }
        }
        shell.RestoreExplicit();
        await Until("window.beforeSleep==='same-page' && !document.querySelector('video').paused", "wake local VOD", shell.site, 6000);
        if (!native)
            throw new InvalidOperationException("One or both native controllers were awake after 66 seconds; see metadata");
    }
}
