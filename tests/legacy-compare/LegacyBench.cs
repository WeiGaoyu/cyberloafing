// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
// This C# 5 driver is compiled alongside isolated copies of the V0.2 source.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.Sockets;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Web.WebView2.WinForms;

namespace HoverVideo {
    static class LegacyBench {
        internal static string DataDir, MutexName;
        static string output;
        static readonly JavaScriptSerializer json=new JavaScriptSerializer();
        [STAThread] public static int Main(string[] args){
            if(args.Length!=2 || (args[1]!="fresh" && args[1]!="warm"))return 2;
            var root=Path.GetFullPath(args[0]);
            var compiledUnder=new DirectoryInfo(AppDomain.CurrentDomain.BaseDirectory).Parent.FullName;
            if(!String.Equals(compiledUnder,root,StringComparison.OrdinalIgnoreCase) || !File.Exists(Path.Combine(root,".legacy-comparison")))return 3;
            DataDir=Path.Combine(root,"data");Directory.CreateDirectory(DataDir);
            MutexName=@"Local\cyberloafing.LegacyCompare."+Path.GetFileName(root);
            output=Path.Combine(root,args[1]+".json");
            using(var mutex=new Mutex(true,MutexName))
            using(var server=new LocalContent(Path.Combine(root,"river.html"))){
                Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);
                var work=Screen.PrimaryScreen.WorkingArea;
                int width=Math.Min(work.Width-40,900),height=Math.Min(work.Height-40,660);
                string rect=String.Join(",",work.X+(work.Width-width)/2,work.Y+(work.Height-height)/2,width,height);
                File.WriteAllLines(Path.Combine(DataDir,"settings-v02.txt"),new[]{
                    "url="+server.Url+"/idle","window="+rect,"region="+rect,"follow=1","pinned=1","top=0","pageWidth=0","zoom=100"
                },Encoding.UTF8);
                var watch=Stopwatch.StartNew();int status=1;
                using(var player=new Player())
                using(var timer=new System.Windows.Forms.Timer {Interval=100}){
                    timer.Tick+=async (s,e)=>{
                        timer.Stop();
                        try {
                            var view=(WebView2)typeof(Player).GetField("view",BindingFlags.Instance|BindingFlags.NonPublic).GetValue(player);
                            await Wait(view,"document.body.dataset.idle==='1'");
                            double ready=watch.Elapsed.TotalMilliseconds;
                            if(!player.Visible||!view.Visible)throw new InvalidOperationException("Legacy controls were hidden");
                            await Task.Delay(500);
                            var idle=await Measure("static local page");
                            view.CoreWebView2.Navigate(server.Url+"/river");
                            await Wait(view,"document.body.dataset.ready==='1' && !document.querySelector('video').paused && document.querySelector('video').currentTime>0");
                            await Task.Delay(500);
                            var film=await Measure("local 720x264 VP8 playback");
                            var playing=await view.ExecuteScriptAsync("!document.querySelector('video').paused && document.querySelector('video').videoWidth===720");
                            if(playing!="true")throw new InvalidOperationException("Fixture stopped playing during sample");
                            var metrics=new{utc=DateTime.UtcNow.ToString("O"),session=args[1],viewReadyMs=Math.Round(ready),
                                windowWidth=player.Width,windowHeight=player.Height,viewWidth=view.Width,viewHeight=view.Height,
                                screen=Screen.PrimaryScreen.Bounds.Size.ToString(),logicalProcessors=Environment.ProcessorCount,
                                dpi=GetDpiForWindow(player.Handle),system=Environment.OSVersion.VersionString,framework=Environment.Version.ToString(),
                                webView2=view.CoreWebView2.Environment.BrowserVersionString,idle=idle,film=film};
                            File.WriteAllText(output,json.Serialize(metrics));status=0;
                        }catch(Exception ex){File.WriteAllText(output,json.Serialize(new{error=ex.GetType().Name,detail=ex.Message}));}
                        finally{
                            typeof(Player).GetMethod("Quit",BindingFlags.Instance|BindingFlags.NonPublic).Invoke(player,null);
                            Application.ExitThread();
                        }
                    };
                    player.Start();timer.Start();Application.Run();
                }
                return status;
            }
        }
        [DllImport("user32")] static extern uint GetDpiForWindow(IntPtr hwnd);
        static async Task Wait(WebView2 view,string predicate){
            var stop=Stopwatch.StartNew();while(stop.Elapsed.TotalSeconds<24){
                if(view.CoreWebView2!=null && await view.ExecuteScriptAsync("Boolean("+predicate+")")=="true")return;
                await Task.Delay(100);
            }
            throw new TimeoutException("Fixture was not ready in the initialized view");
        }
        [StructLayout(LayoutKind.Sequential,CharSet=CharSet.Unicode)]
        struct Entry{
            public uint Size,Usage,Pid;public IntPtr Heap;
            public uint Module,Threads,Parent;public int Priority;public uint Flags;
            [MarshalAs(UnmanagedType.ByValTStr,SizeConst=260)]public string Exe;
        }
        [DllImport("kernel32.dll")]static extern IntPtr CreateToolhelp32Snapshot(uint flags,uint process);
        [DllImport("kernel32.dll",CharSet=CharSet.Unicode)]static extern bool Process32First(IntPtr handle,ref Entry entry);
        [DllImport("kernel32.dll",CharSet=CharSet.Unicode)]static extern bool Process32Next(IntPtr handle,ref Entry entry);
        [DllImport("kernel32.dll")]static extern bool CloseHandle(IntPtr handle);
        static Dictionary<string,long[]> Tree(){
            var ids=new HashSet<int>{Process.GetCurrentProcess().Id};var edges=new List<Entry>();
            var h=CreateToolhelp32Snapshot(2,0);if(h==new IntPtr(-1))throw new IOException("Process snapshot failed");
            try{
                var p=new Entry{Size=(uint)Marshal.SizeOf(typeof(Entry)),Exe=""};
                if(Process32First(h,ref p))do{edges.Add(p);}while(Process32Next(h,ref p));
            }finally{CloseHandle(h);}
            int count;do{count=ids.Count;foreach(var e in edges)if(ids.Contains((int)e.Parent))ids.Add((int)e.Pid);}while(count!=ids.Count);
            var result=new Dictionary<string,long[]>();
            foreach(int id in ids)try{
                using(var p=Process.GetProcessById(id))result[id+"/"+p.StartTime.ToUniversalTime().Ticks]=new[]{p.TotalProcessorTime.Ticks,p.WorkingSet64};
            }catch(ArgumentException){}catch(InvalidOperationException){}catch(System.ComponentModel.Win32Exception){}
            return result;
        }
        static async Task<object> Measure(string mode){
            var watch=Stopwatch.StartNew();var before=Tree();long cpu=0;
            var memory=new List<double>();var counts=new List<int>();
            for(int i=0;i<5;i++){
                await Task.Delay(1000);var now=Tree();
                foreach(var item in now){long[] prior;if(before.TryGetValue(item.Key,out prior))cpu+=Math.Max(0,item.Value[0]-prior[0]);}
                memory.Add(now.Values.Sum(p=>p[1])/1048576.0);counts.Add(now.Count);before=now;
            }
            return new{mode=mode,seconds=Math.Round(watch.Elapsed.TotalSeconds,2),processCount=counts.Max(),
                meanWorkingSetMiB=Math.Round(memory.Average(),1),peakWorkingSetMiB=Math.Round(memory.Max(),1),
                cpuPercentMachine=Math.Round(cpu/(double)TimeSpan.TicksPerSecond/watch.Elapsed.TotalSeconds/Environment.ProcessorCount*100,3)};
        }
    }
    sealed class LocalContent:IDisposable{
        readonly TcpListener listener=new TcpListener(IPAddress.Loopback,0);
        readonly byte[] movie,idle=Encoding.UTF8.GetBytes("<!doctype html><meta charset=utf-8><body data-idle=1><h1>Riverside journal</h1><p>The tide is still.</p></body>");
        public readonly string Url;volatile bool closed;
        public LocalContent(string sample){movie=File.ReadAllBytes(sample);listener.Start();Url="http://127.0.0.1:"+((IPEndPoint)listener.LocalEndpoint).Port;Task.Run((Func<Task>)Serve);}
        async Task Serve(){
            while(!closed)try{
                using(var client=await listener.AcceptTcpClientAsync())
                using(var stream=client.GetStream())
                using(var reader=new StreamReader(stream)){
                    var request=await reader.ReadLineAsync();while(!String.IsNullOrEmpty(await reader.ReadLineAsync())){}
                    var body=request=="GET /idle HTTP/1.1"?idle:request=="GET /river HTTP/1.1"?movie:null;
                    var header=Encoding.ASCII.GetBytes("HTTP/1.1 "+(body==null?"404 Not Found":"200 OK")+"\r\nContent-Type: text/html; charset=utf-8\r\nCache-Control: no-store\r\nConnection: close\r\nContent-Length: "+(body==null?0:body.Length)+"\r\n\r\n");
                    await stream.WriteAsync(header,0,header.Length);if(body!=null)await stream.WriteAsync(body,0,body.Length);
                }
            }catch(ObjectDisposedException){break;}catch(SocketException){if(closed)break;}catch(IOException){}
        }
        public void Dispose(){closed=true;listener.Stop();}
    }
}
