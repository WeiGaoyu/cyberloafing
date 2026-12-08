// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Web.Script.Serialization;

namespace Cyberloafing.Setup {
    internal static class Files {
        internal static readonly JavaScriptSerializer Json = new JavaScriptSerializer();
        internal static string Full(string path) { return Path.GetFullPath(path).TrimEnd('\\'); }
        internal static bool Same(string a, string b) { return String.Equals(Full(a), Full(b), StringComparison.OrdinalIgnoreCase); }
        internal static void NoLinks(string path) {
            string current = Path.GetFullPath(path);
            while (!String.IsNullOrEmpty(current)) {
                try {
                    if ((File.GetAttributes(current) & FileAttributes.ReparsePoint) != 0) throw new IOException("Unexpected filesystem link");
                } catch (FileNotFoundException) {} catch (DirectoryNotFoundException) {}
                current = Path.GetDirectoryName(current);
            }
        }
        internal static string Under(string root, string relative) {
            if (String.IsNullOrEmpty(relative) || Path.IsPathRooted(relative) || relative.Contains(":") ||
                relative.Split('\\','/').Any(x => x == "" || x == "." || x == ".." || x.TrimEnd(' ','.') != x))
                throw new InvalidDataException("Invalid relative file name");
            string path = Path.GetFullPath(Path.Combine(root, relative));
            if (!path.StartsWith(Full(root) + "\\", StringComparison.OrdinalIgnoreCase)) throw new InvalidDataException("Path escapes installation");
            NoLinks(path);
            return path;
        }
        internal static void Write(string path, string value) {
            NoLinks(path);
            Directory.CreateDirectory(Path.GetDirectoryName(path));
            File.WriteAllText(path,value,new UTF8Encoding(false));
        }
        internal static string Digest(string path) {
            using (var input=File.Open(path,FileMode.Open,FileAccess.Read,FileShare.Read))
            using (var hash=SHA256.Create()) return BitConverter.ToString(hash.ComputeHash(input)).Replace("-","").ToLowerInvariant();
        }
        internal static void CopyFile(string from,string to) {
            NoLinks(from); NoLinks(to);
            Directory.CreateDirectory(Path.GetDirectoryName(to));
            File.Copy(from,to,false);
            if (!String.Equals(Digest(from),Digest(to),StringComparison.Ordinal)) throw new IOException("Copy validation failed");
        }
        internal static void CopyTree(string from,string to) {
            NoLinks(from); NoLinks(to);
            Directory.CreateDirectory(to);
            foreach (var f in Directory.EnumerateFiles(from)) CopyFile(f,Under(to,Path.GetFileName(f)));
            foreach (var d in Directory.EnumerateDirectories(from)) CopyTree(d,Under(to,Path.GetFileName(d)));
        }
        internal static void RemoveOwnedTree(string root,string category) {
            string path=Under(root,category);
            if (!Directory.Exists(path)) return;
            // Enumerate explicitly; checking each entry also handles junctions nested in app data.
            foreach (var file in Directory.EnumerateFiles(path)) {
                NoLinks(file);
                AfterSharing(() => {
                    var flags=File.GetAttributes(file);
                    if((flags&FileAttributes.ReadOnly)!=0) File.SetAttributes(file,flags&~FileAttributes.ReadOnly);
                    File.Delete(file);
                });
            }
            foreach (var dir in Directory.EnumerateDirectories(path)) RemoveOwnedTree(path,Path.GetFileName(dir));
            AfterSharing(() => Directory.Delete(path,false));
        }
        internal static void AfterSharing(Action operation) {
            for(int attempt=0;;attempt++) {
                try {operation();return;}
                catch(IOException error) {
                    int code=error.HResult&0xffff;
                    if(attempt>=6 || (code!=32 && code!=33)) throw;
                    Thread.Sleep(80*(1<<attempt));
                }
            }
        }
        internal static void RemoveEmpty(string dir) {
            NoLinks(dir);
            if (Directory.Exists(dir) && !Directory.EnumerateFileSystemEntries(dir).Any()) Directory.Delete(dir,false);
        }
    }

    internal static class Migration {
        static readonly string[] workbenches={"document","sheet","slides","code"};
        static bool Url(string s) {
            Uri u; return s!=null && s.Length<=4096 && Uri.TryCreate(s,UriKind.Absolute,out u) &&
                (u.Scheme=="http" || u.Scheme=="https") && u.Host.Length>0 && u.UserInfo.Length==0;
        }
        static object Rectangle(string s,bool window) {
            string[] v=s.Split(',');
            int[] n=new int[4];
            if (v.Length!=4 || !Enumerable.Range(0,4).All(i=>Int32.TryParse(v[i],out n[i]))) return null;
            if (n[2]<(window?360:8) || n[3]<(window?240:8) || n[2]>20000 || n[3]>20000 ||
                Math.Abs((long)n[0])>100000 || Math.Abs((long)n[1])>100000) return null;
            return new { x=n[0],y=n[1],width=n[2],height=n[3] };
        }
        static IEnumerable<string> ReadSettings(string legacy,string name) {
            string path=Files.Under(legacy,name);
            if (!File.Exists(path)) return new string[0];
            if (new FileInfo(path).Length>128*1024) return new string[0];
            return File.ReadAllLines(path,Encoding.UTF8);
        }
        internal static Dictionary<string,object> ConvertSettings(string legacy) {
            var result=new Dictionary<string,object> {{"schemaVersion",1}};
            var old=ReadSettings(legacy,"settings.txt").ToArray();
            if (old.Length>0) {
                var bounds=Rectangle(old[0],true);
                if(bounds!=null) result["region"]=result["window"]=bounds;
            }
            if (old.Length>1 && Url(old[1])) result["url"]=old[1];
            foreach (var line in ReadSettings(legacy,"settings-v02.txt")) {
                int i=line.IndexOf('=');
                if (i<1) continue;
                string key=line.Substring(0,i),value=line.Substring(i+1);
                int n;
                switch(key) {
                    case "url": if (Url(value)) result[key]=value; break;
                    case "region": case "window":
                        var rectangle=Rectangle(value,key=="window");
                        if (rectangle!=null) result[key]=rectangle;
                        break;
                    case "follow": case "pinned": case "top":
                        if (value=="0" || value=="1") result[key=="pinned"?"alwaysVisible":key=="top"?"topmost":"follow"]=(value=="1");
                        break;
                    case "placement": case "hiddenMode": case "hiddenOpacity": case "delay": case "pageWidth": case "zoom":
                        if (!Int32.TryParse(value,out n)) break;
                        int lo=key=="zoom"?50:0;
                        int hi=key=="placement"?6:key=="hiddenMode"?5:key=="hiddenOpacity"?100:key=="zoom"?150:3000;
                        n=Math.Max(lo,Math.Min(hi,n));
                        if (key=="hiddenMode") {
                            result[key]=n==0?"hide":n==1?"opacity":"workbench";
                            if(n>=2) result["workbench"]=workbenches[n-2];
                        } else result[key]=n;
                        break;
                }
            }
            return result;
        }
        internal static void Run(string legacy,string data) {
            string marker=Files.Under(data,"migration-v1.complete");
            if (File.Exists(marker) || !Directory.Exists(legacy)) return;
            string stageName=".migration-"+Guid.NewGuid().ToString("N");
            string stage=Files.Under(data,stageName);
            var created=new List<string>();
            try {
                Directory.CreateDirectory(stage);
                var settings=Files.Under(data,@"settings\settings.json");
                var profile=Files.Under(data,"WebView");
                var oldProfile=Files.Under(legacy,"WebView");
                var backup=Files.Under(data,@"settings\legacy-backup");
                var selected=new[] {"settings.txt","settings-v02.txt"}.Where(n=>File.Exists(Files.Under(legacy,n))).ToArray();
                var stagedSettings=Files.Under(stage,"settings.json");
                if (selected.Length>0 && !File.Exists(settings)) Files.Write(stagedSettings,Files.Json.Serialize(ConvertSettings(legacy)));
                foreach (string name in selected) Files.CopyFile(Files.Under(legacy,name),Files.Under(stage,@"backup\"+name));
                bool copyProfile=Directory.Exists(oldProfile) && !Directory.Exists(profile);
                if (copyProfile) Files.CopyTree(oldProfile,Files.Under(stage,"WebView"));
                // All source files have been checked before switching any user data.
                if(selected.Length>0) Directory.CreateDirectory(Path.GetDirectoryName(settings));
                if (selected.Length>0 && !Directory.Exists(backup)) {
                    Directory.Move(Files.Under(stage,"backup"),backup); created.Add(backup);
                }
                if(File.Exists(stagedSettings) && !File.Exists(settings)) { File.Move(stagedSettings,settings); created.Add(settings); }
                if(copyProfile && !Directory.Exists(profile)) { Directory.Move(Files.Under(stage,"WebView"),profile); created.Add(profile); }
                Files.Write(Files.Under(stage,"complete"),"schema=1\r\nutc="+DateTime.UtcNow.ToString("O"));
                File.Move(Files.Under(stage,"complete"),marker);
            } catch {
                foreach (string path in Enumerable.Reverse(created)) {
                    if (File.Exists(path)) File.Delete(path);
                    else Files.RemoveOwnedTree(Path.GetDirectoryName(path),Path.GetFileName(path));
                }
                throw;
            } finally { Files.RemoveOwnedTree(data,stageName); }
        }
    }
}
