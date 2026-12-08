// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using System.Runtime.InteropServices;
using System.Text.Json;

internal static class Program {
    [DllImport("user32.dll")] static extern bool RegisterHotKey(IntPtr hwnd,int id,uint mod,uint key);
    [DllImport("user32.dll")] static extern bool UnregisterHotKey(IntPtr hwnd,int id);
    [STAThread] static int Main(string[] args) {
        if(args.Length!=1) return 2;
        var output=Path.GetFullPath(args[0]); Directory.CreateDirectory(output);
        ApplicationConfiguration.Initialize();
        using var form=new Form {Text="cyberloafing · render probe",Size=new Size(520,360),StartPosition=FormStartPosition.CenterScreen};
        using var browser=new WebView2 {Dock=DockStyle.Fill};
        using var overlay=new TextBox {Multiline=true,Dock=DockStyle.Fill,Visible=false};
        form.Controls.Add(browser); form.Controls.Add(overlay);
        int code=0;
        form.Shown+=async (_,_)=>{
            try {
                var env=await CoreWebView2Environment.CreateAsync(null,Path.Combine(output,"profile"));
                await browser.EnsureCoreWebView2Async(env);
                var done=new TaskCompletionSource(); browser.CoreWebView2.NavigationCompleted+=(_,e)=>{if(e.IsSuccess)done.TrySetResult();};
                browser.NavigateToString("<body style='background:#0285ff;color:white'><canvas width=80 height=80></canvas><video autoplay muted></video><script>const c=document.querySelector('canvas');c.getContext('2d').fillRect(0,0,60,60);const v=document.querySelector('video');v.srcObject=c.captureStream(4);v.play();</script><h1>cyberloafing</h1>");
                await done.Task.WaitAsync(TimeSpan.FromSeconds(15)); await Task.Delay(400);
                var playing=await browser.ExecuteScriptAsync("!document.querySelector('video').paused");
                using(var stream=File.Create(Path.Combine(output,"view.png"))) await browser.CoreWebView2.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,stream);
                browser.CoreWebView2.IsMuted=true; await browser.ExecuteScriptAsync("document.querySelector('video').pause()");
                browser.Visible=false; overlay.Visible=true; overlay.Focus(); overlay.Text="工作台 · workspace";
                form.Width+=40; form.Left+=8;
                bool hotkey=RegisterHotKey(form.Handle,34,0x4000|2|4,0x78); if(hotkey) UnregisterHotKey(form.Handle,34);
                using var menu=new ContextMenuStrip(); menu.Items.Add("cyberloafing"); menu.Show(form,new Point(20,20)); await Task.Delay(100);
                bool menuOpen=menu.Visible; menu.Close(); bool replaced=!browser.Visible&&overlay.Visible;
                form.Opacity=.4; bool opacity=Math.Abs(form.Opacity-.4)<.02; form.Hide(); bool hidden=!form.Visible;
                form.Opacity=1; form.Show(); overlay.Visible=false; browser.Visible=true;
                var paused=await browser.ExecuteScriptAsync("document.querySelector('video').paused");
                await browser.ExecuteScriptAsync("document.querySelector('video').play().catch(()=>{})"); var resumed=await browser.ExecuteScriptAsync("!document.querySelector('video').paused");
                var report=new {runtime=env.BrowserVersionString,os=Environment.OSVersion.VersionString,dpi=form.DeviceDpi,playing,paused,resumed,menuOpen,hotkey,replaced,opacity,hidden,unicode=overlay.Text};
                File.WriteAllText(Path.Combine(output,"result.json"),JsonSerializer.Serialize(report)); Console.WriteLine(JsonSerializer.Serialize(report));
                if(!(menuOpen&&hotkey&&replaced&&opacity&&hidden&&playing=="true"&&paused=="true"&&resumed=="true"))code=1;
            } catch(Exception ex){Console.Error.WriteLine(ex);code=1;} finally{form.Close();}
        };
        Application.Run(form); return code;
    }
}
