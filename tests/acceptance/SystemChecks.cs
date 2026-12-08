// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
using Cyberloafing;
using Microsoft.Win32;
using System.Reflection;
using System.Text.Json;
internal sealed partial class Driver
{
    async Task SystemChecks()
    {
        await Case("real RegisterHotKey conflict, free key and native command route", async () =>
        {
            var dummy = new NativeWindow();
            dummy.CreateHandle(new CreateParams());
            uint vk = 0;
            const int id = 301;
            const uint mods = 0x4003;
            try
            {
                for (uint candidate = (uint)Keys.F11; candidate >= (uint)Keys.F5; candidate--)
                    if (HotKeys.RegisterHotKey(dummy.Handle, id, mods, candidate))
                    {
                        vk = candidate;
                        break;
                    }
                if (vk == 0)
                    throw new InvalidOperationException("No unused high function-key combination to test");
                string key = "Ctrl+Alt+" + ((Keys)vk).ToString(), old = shell.data.P.Hotkey;
                await Go("settings", ".side");
                await Click("[data-section=trayTitle]");
                await Has(".fields input[type=text],.fields input:not([type])");
                var selector = ".fields input[type=text],.fields input:not([type])";
                async Task Edit()
                {
                    await Js(shell.ui, "(()=>{const f=document.querySelector(" + JsonSerializer.Serialize(selector) + ");f.focus();f.value=" + JsonSerializer.Serialize(key) + ";f.dispatchEvent(new Event('change',{bubbles:true}));})()");
                }
                await Until("!document.getElementById('toast').textContent", "startup notice expired", shell.ui, 6500);
                await Edit();
                await Until("document.getElementById('toast').textContent===" + JsonSerializer.Serialize(Catalog.Text(shell.data.P.Language, "keyConflict")), "conflict notice");
                await Task.Delay(220);
                if (shell.data.P.Hotkey != old)
                    throw new InvalidOperationException("conflicting key incorrectly accepted");
                HotKeys.UnregisterHotKey(dummy.Handle, id);
                await Edit();
                await Wait(() => Task.FromResult(shell.data.P.Hotkey == key), "free key accepted");
                if (HotKeys.RegisterHotKey(dummy.Handle, id, mods, vk))
                    throw new InvalidOperationException("key reported accepted but OS registration missing");
                PointInside();
                PostMessage(shell.Handle, 0x312, new IntPtr(11), IntPtr.Zero);
                await Wait(() => Task.FromResult(!shell.Visible), "native toggle hides");
                PostMessage(shell.Handle, 0x312, new IntPtr(11), IntPtr.Zero);
                await Wait(() => Task.FromResult(shell.Visible), "native toggle restores");
            }
            finally { HotKeys.UnregisterHotKey(dummy.Handle, id); dummy.DestroyHandle(); }
        });
        await Case("injected Windows session lock/unlock and remote disconnect notifications", async () =>
        {
            var handler = typeof(Shell).GetMethod("OnSession", BindingFlags.Instance | BindingFlags.NonPublic)!;
            foreach (var (away, back) in new[] { (SessionSwitchReason.SessionLock, SessionSwitchReason.SessionUnlock), (SessionSwitchReason.RemoteDisconnect, SessionSwitchReason.RemoteConnect) })
            {
                await Web();
                await Until("!document.querySelector('video').paused", "video playing before disconnect", shell.site);
                handler.Invoke(shell, new object[] { shell, new SessionSwitchEventArgs(away) });
                await Wait(() => Task.FromResult(!shell.Visible && !shell.state.InSession && shell.site.CoreWebView2.IsMuted), "lock/disconnect hidden");
                await Until("document.querySelector('video').paused", "lock/disconnect pauses", shell.site);
                handler.Invoke(shell, new object[] { shell, new SessionSwitchEventArgs(back) });
                await Wait(() => Task.FromResult(shell.state.InSession && !shell.state.Armed), "session returned");
                await Task.Delay(700);
                if (shell.Visible || !await Is("document.querySelector('video').paused", shell.site))
                    throw new InvalidOperationException("unlock exposed or resumed content");
                shell.RestoreExplicit();
                await Until("!document.querySelector('video').paused", "explicit restore after unlock", shell.site);
            }
        });
    }
}
