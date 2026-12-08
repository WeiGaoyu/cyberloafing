// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Wei Gaoyu
using Cyberloafing;
using System.Diagnostics;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;
using System.Text.Json;
internal sealed partial class Driver {
    [DllImport("user32")] static extern bool PostMessage(IntPtr hwnd,uint msg,IntPtr w,IntPtr l);
    async Task OpenSample(string kind) {
        await Go(kind,".reader-shell");
        var selector=kind=="novel"?".r-page:not([hidden])":"canvas";
        if(!await Is("!!document.querySelector("+JsonSerializer.Serialize(selector)+")")){
            await Has(".r-card-main");await Click(".r-card-main");
        }
        await Has(selector);
        await Task.Delay(550);
        if(!await Is("!document.querySelector('.r-error')"))throw new InvalidOperationException("reader reported an error");
    }
    async Task Scenes(){
        await Case("home and keyboard navigation",async()=>{
            await Capture("home-zh");await Click("[data-nav=settings]");await Has(".fields select");
        });
        await Case("English settings / custom tray commands",async()=>{
            await Go("settings",".fields select");
            await Js(shell.ui,"document.querySelector('.fields select').focus()");
            await Key("End",35);await Key("Enter",13);
            await Wait(()=>Task.FromResult(shell.data.P.Language=="en-US"),"language switch");await Has(".fields select");
            await Capture("settings-en");await Click("[data-section=trayTitle]");await Has(".checks input");
            var old=shell.data.P.Tray.Count;await Click(".checks input");
            await Wait(()=>Task.FromResult(shell.data.P.Tray.Count==old-1),"unchecked optional tray item");await Capture("tray-settings");
            await Click("[data-section=general]");await Has(".fields select");await Js(shell.ui,"document.querySelector('.fields select').focus()");await Key("Home",36);await Key("Enter",13);
            await Wait(()=>Task.FromResult(shell.data.P.Language=="zh-CN"),"Chinese switch");await Capture("settings-zh");
        });
        await Case("EPUB sample and chapter switch",async()=>{
            await OpenSample("novel");await Capture("novel");var sel=".r-toolbar select,.r-footer select";await Has(sel);
            await Js(shell.ui,"document.querySelector("+JsonSerializer.Serialize(sel)+").focus()");
            await Key("End",35);await Key("Enter",13);await Until("document.querySelector('.r-footer select').selectedIndex>0 && !document.querySelector('.r-page').hidden","chapter changed");
        });
        await Case("CBZ sample and next page",async()=>{await OpenSample("comic");await Capture("comic");await Click(".r-footer button:last-of-type");await Until("document.querySelector('.r-footer select').selectedIndex===1 && !!document.querySelector('canvas')","next comic page");});
        await Case("real monitor working areas, coordinates and DPI",async()=>{
            var prior=shell.Bounds;var screens=new List<object>();
            try{foreach(var s in Screen.AllScreens){var a=s.WorkingArea;shell.Bounds=Shell.Clamp(new Rectangle(a.X+25,a.Y+25,760,520));await Task.Delay(630);
                if(!a.Contains(shell.Bounds))throw new InvalidOperationException("window outside monitor work area");screens.Add(new{left=a.Left,top=a.Top,width=a.Width,height=a.Height,dpi=shell.DeviceDpi});}}
            finally{metadata["workingAreas"]=screens;shell.Bounds=prior;}
        });
        await Case("four locked workbenches and native draft persistence",async()=>{
            await Go("document",".ProseMirror");await Click(".ProseMirror");await Key("End",35,2);await Key("Enter",13);
            await Type("河岸观察记录");await Until("document.querySelector('.ProseMirror').innerText.includes('河岸观察记录')","document input");
            PointOutside();await Task.Delay(400);if(shell.state.Current!=Surface.Locked)throw new InvalidOperationException("editor unlocked by cursor");
            await Capture("workbench-document");await Go("sheet",".wb-grid");await Click("[data-id=B2]",times:2);
            await Key("a",65,2);await Type("5");await Key("Enter",13);await Until("document.querySelector('[data-id=D5]').innerText.includes('128')","sheet recalculation");await Capture("workbench-sheet");
            await Go("slides",".wb-canvas");await Capture("workbench-slides");await Click(".wb-slides .wb-toolbar button");await Until("document.querySelectorAll('.wb-slide-link').length===3","new slide");
            await Go("code",".cm-editor");await Click(".cm-content");await Key("End",35,2);await Type("\n// River log");await Until("document.querySelector('.cm-content').innerText.includes('River log')","CodeMirror input");await Capture("workbench-code");
            await Go("document",".ProseMirror");await Until("document.querySelector('.ProseMirror').innerText.includes('河岸观察记录')","draft after switching");shell.Flush();
            if(!File.Exists(Path.Combine(shell.data.Root,"workspace","drafts.json")))throw new InvalidOperationException("missing native draft file");
        });
        await Case("360 × 240, 480 × 360, 760 × 520 native window sizes",async()=>{
            var prior=shell.Bounds;
            try{foreach(var size in new[]{new Size(360,240),new Size(480,360),new Size(760,520)}){
                shell.Size=size;await Task.Delay(250);if(shell.Size!=size)throw new InvalidOperationException("native window size");
                var dims=await Js(shell.ui,"({inner:innerWidth,wide:document.documentElement.scrollWidth,stage:document.querySelector('.wb-stage').clientHeight,main:document.querySelector('#main').clientHeight,header:document.querySelector('#bar').scrollWidth})");
                metadata["layout"+size.Width]=dims;
                if(dims.GetProperty("wide").GetInt32()>dims.GetProperty("inner").GetInt32()+1||dims.GetProperty("stage").GetInt32()<20)throw new InvalidOperationException("compact editor "+dims.GetRawText());
            }}finally{shell.Bounds=prior;}
        });
        await Case("normal webpage video, hide and resume with mouse, explicit workbench",MediaFlow);
        await Case("VOD pause retained on restore and manual hide requires leave/re-enter",async()=>{
            shell.data.P.AlwaysVisible=true;await Web();await Js(shell.site,"document.querySelector('video').pause()");
            PointInside();PostMessage(shell.Handle,0x312,new IntPtr(13),IntPtr.Zero);
            await Wait(()=>Task.FromResult(!shell.Visible&&shell.state.Current==Surface.Manual),"manual hide");
            await Task.Delay(350);if(shell.Visible)throw new InvalidOperationException("reopened before leaving");
            PointOutside();await Task.Delay(210);PointInside();await Wait(()=>Task.FromResult(shell.Visible),"trigger reentry");
            await Until("document.querySelector('video').paused","user pause preserved",shell.site);await Task.Delay(200);
            if(!await Is("document.querySelector('video').paused",shell.site))throw new InvalidOperationException("unexpected play");
        });
    }
    async Task MediaFlow(){
        await Web();var v=shell.site;await Until("!document.querySelector('video').paused && document.querySelector('video').currentTime>0","playing",v);
        await Capture("web-video");await Capture("frame-01");
        var frame=shell.Bounds;using var back=new Form{StartPosition=FormStartPosition.Manual,Bounds=frame,ShowInTaskbar=false,Text="验收背景 · Acceptance backdrop",BackColor=Color.FromArgb(230,238,239)};
        using var label=new Label{Dock=DockStyle.Fill,TextAlign=ContentAlignment.MiddleCenter,Text="窗口已隐藏\\ncyberloafing · test background".Replace("\\n","\n"),Font=new Font("Segoe UI",17),ForeColor=Color.FromArgb(77,96,103)};
        back.Controls.Add(label);back.Show();shell.BringToFront();PointInside();
        shell.data.P.Delay=100;shell.data.P.AlwaysVisible=false;shell.data.P.HiddenMode="hide";await Task.Delay(550);
        PointOutside();await Wait(()=>Task.FromResult(!shell.Visible&&shell.state.Current==Surface.Hidden),"mouse-leave hide",3000);
        if(!v.CoreWebView2.IsMuted)throw new InvalidOperationException("native mute not engaged");await Until("document.querySelector('video').paused","media paused",v);
        using(var bmp=new Bitmap(back.ClientSize.Width,back.ClientSize.Height)){back.DrawToBitmap(bmp,back.ClientRectangle);bmp.Save(Path.Combine(output,"frame-02.png"),ImageFormat.Png);}
        PointInside();await Wait(()=>Task.FromResult(shell.Visible&&shell.state.Current==Surface.Content),"hover restore",4000);
        await Until("!document.querySelector('video').paused","automatic resume",v);await Capture("frame-03");
        shell.data.P.AlwaysVisible=true;await Click("[data-nav=workbench]");
        await Wait(()=>Task.FromResult(shell.state.Current==Surface.Locked),"workbench locked");await Has(".cl-wb");
        if(!v.CoreWebView2.IsMuted)throw new InvalidOperationException("workbench did not mute native view");
        await Go("document",".ProseMirror");await Capture("frame-04");await Click(".ProseMirror");await Key("End",35,2);await Key("Enter",13);await Type("记录潮线和渡船靠岸时间。");
        await Capture("frame-05");await Click("[data-act=restore]");await Wait(()=>Task.FromResult(shell.page=="web"&&v.Visible),"explicit restore to same remote view");
        await Until("!document.querySelector('video').paused","resumed after workbench",v);await Capture("frame-06");
    }
    async Task Perf(){
        async Task Timed(string name,Func<Task> prepare){await Case(name,async()=>{await prepare();await Task.Delay(500);performance.Add(await Measures.Sample(name));Save("performance-progress.json",performance);});}
        await Timed("home idle",()=>Go("home",".hero"));await Timed("local 720×264 VP8 playback",async()=>{await Web();await Until("!document.querySelector('video').paused","video is playing",shell.site);});
        await Timed("EPUB reading",()=>OpenSample("novel"));await Timed("CBZ reading",()=>OpenSample("comic"));
        foreach(var (name,selector) in new[]{("document",".ProseMirror"),("sheet",".wb-grid"),("slides",".wb-canvas"),("code",".cm-content")})await Timed(name,()=>Go(name,selector));
        await Case("hidden for five minutes",async()=>{
            await Web();PointInside();shell.data.P.Follow=false;var corner=Screen.FromControl(shell).WorkingArea.Location;shell.data.P.Region=new Box(corner.X,corner.Y,12,12);
            shell.Emergency();await Wait(()=>Task.FromResult(!shell.Visible&&shell.site.CoreWebView2.IsMuted),"hidden and muted");
            var clock=Stopwatch.StartNew();for(int i=1;i<=5;i++){await Task.Delay(60000);Console.WriteLine("Hidden minute "+i);if(shell.Visible)throw new InvalidOperationException("window became visible while waiting");}
            metadata["hiddenWaitSeconds"]=clock.Elapsed.TotalSeconds;performance.Add(await Measures.Sample("hidden after five minutes"));
        });
    }
}
