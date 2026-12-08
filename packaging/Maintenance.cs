// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Wei Gaoyu
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Text.RegularExpressions;
using System.Threading;
using Microsoft.Win32;

namespace Cyberloafing.Setup {
    internal static class Maintenance {
        internal const string Manifest="distribution.sha256";
        const string Header="# cyberloafing distribution B3CCD1B4-6A73-4251-AB95-51686D47EB15";
        const string LegacyKey=@"Software\Microsoft\Windows\CurrentVersion\Uninstall\HoverVideo";
        static string Local { get {
#if QA
            string root=Environment.GetEnvironmentVariable("CYBERLOAFING_QA_ROOT");
            if (String.IsNullOrWhiteSpace(root) || !File.Exists(Files.Under(root,".cyberloafing-qa"))) throw new IOException("Isolated install test root required");
            return root;
#else
            return Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
#endif
        } }
        static string Data {get{return Files.Under(Local,"cyberloafing");}}
        static string Legacy {get{return Files.Under(Local,"HoverVideo");}}
        static string LegacyRegistry {
            get {
#if QA
                return @"Software\cyberloafing-QA\"+new DirectoryInfo(Local).Name+@"\Uninstall\HoverVideo";
#else
                return LegacyKey;
#endif
            }
        }
        internal static Dictionary<string,string> ReadManifest(string path) {
            Files.NoLinks(path);
            var lines=File.ReadAllLines(path);
            if(lines.Length<2 || lines[0]!=Header) throw new InvalidDataException("Unknown installation manifest");
            var result=new Dictionary<string,string>(StringComparer.OrdinalIgnoreCase);
            foreach(string line in lines.Skip(1)) {
                if(line.Length<67 || line.Substring(64,2)!="  " || !Regex.IsMatch(line.Substring(0,64),"^[a-f0-9]{64}$")) throw new InvalidDataException("Invalid installation manifest");
                var name=line.Substring(66).Replace('/','\\');
                Files.Under(Path.GetDirectoryName(path),name);
                result.Add(name,line.Substring(0,64));
            }
            if(!result.ContainsKey("cyberloafing.exe")) throw new InvalidDataException("Incomplete desktop payload");
            return result;
        }
        static void ValidateTarget(string target) {
            Files.NoLinks(target);
            string full=Files.Full(target);
            if (!Path.IsPathRooted(target) || full.Length<4 || full.StartsWith(@"\\") ||
                Files.Same(full,Local) || Files.Same(full,Data) || full.StartsWith(Data+"\\",StringComparison.OrdinalIgnoreCase) ||
                Files.Same(full,Legacy) || full.StartsWith(Legacy+"\\",StringComparison.OrdinalIgnoreCase) ||
                full.StartsWith(Files.Under(Local,@"Programs\cyberloafing-maintenance")+"\\",StringComparison.OrdinalIgnoreCase) ||
                Files.Same(full,Files.Under(Local,@"Programs\cyberloafing-maintenance")))
                throw new InvalidDataException("Choose a separate program directory");
        }
        internal static void Prepare(string target,string previous,string newManifest,string txn) {
            ValidateTarget(target);
            var next=ReadManifest(newManifest);
            var prior=new Dictionary<string,string>(StringComparer.OrdinalIgnoreCase);
            bool same=previous.Length>0 && Files.Same(target,previous);
            if(previous.Length>0) {
                ValidateTarget(previous);
                if(!same && (Files.Full(previous).StartsWith(Files.Full(target)+"\\",StringComparison.OrdinalIgnoreCase) ||
                    Files.Full(target).StartsWith(Files.Full(previous)+"\\",StringComparison.OrdinalIgnoreCase)))
                    throw new InvalidDataException("Choose separate program folders");
                prior=ReadManifest(Files.Under(previous,Manifest));
            }
            string writable=Path.GetFullPath(target);
            while(!Directory.Exists(writable)) {
                if(File.Exists(writable)) throw new IOException("Target directory is a file");
                writable=Path.GetDirectoryName(writable);
                if(String.IsNullOrEmpty(writable)) throw new IOException("Missing target volume");
            }
            using(new FileStream(Files.Under(writable,".cyberloafing-write-"+Guid.NewGuid().ToString("N")),FileMode.CreateNew,
                FileAccess.Write,FileShare.None,4096,FileOptions.DeleteOnClose)) {}
            var owner=same?prior:new Dictionary<string,string>(StringComparer.OrdinalIgnoreCase);
            foreach(var name in next.Keys.Concat(new[]{Manifest})) {
                var dest=Files.Under(target,name);
                if(!File.Exists(dest)) continue;
                if (name==Manifest ? !same : !owner.ContainsKey(name)) throw new IOException("A file in the target belongs to another installation");
                Files.CopyFile(dest,Files.Under(txn,@"prior\"+name));
            }
            Files.Write(Files.Under(txn,"prepared"),"1");
        }
        internal static void Restore(string target,string newManifest,string txn) {
            if(!File.Exists(Files.Under(txn,"prepared"))) return;
            foreach(var name in ReadManifest(newManifest).Keys.Concat(new[]{Manifest})) {
                var saved=Files.Under(txn,@"prior\"+name);
                if(!File.Exists(saved)) continue;
                string dest=Files.Under(target,name);
                Directory.CreateDirectory(Path.GetDirectoryName(dest));
                File.Copy(saved,dest,true);
            }
        }
        internal static void Verify(string target) {
            foreach(var pair in ReadManifest(Files.Under(target,Manifest))) {
                if(Files.Digest(Files.Under(target,pair.Key))!=pair.Value) throw new IOException("Installed file validation failed");
            }
        }
        static void RemoveMatching(string path,string digest) {
            for(int attempt=0;;attempt++) {
                try {
                    if(File.Exists(path) && Files.Digest(path)==digest) File.Delete(path);
                    return;
                } catch(IOException error) {
                    int code=error.HResult&0xffff;
                    if(attempt>=5 || (code!=32 && code!=33)) throw;
                    Thread.Sleep(80*(1<<attempt));
                }
            }
        }
        internal static void Prune(string previous,string target,string txn) {
            if(previous.Length==0) return;
            bool same=Files.Same(previous,target);
            string oldManifest=same?Files.Under(txn,@"prior\"+Manifest):Files.Under(previous,Manifest);
            var old=ReadManifest(oldManifest);
            var next=ReadManifest(Files.Under(target,Manifest));
            foreach (var pair in old) {
                if(same && next.ContainsKey(pair.Key)) continue;
                var path=Files.Under(previous,pair.Key);
                if(File.Exists(path)) {
                    RemoveMatching(path,pair.Value);
                    var dir=Path.GetDirectoryName(path);
                    while (!Files.Same(dir,previous) && Directory.Exists(dir) && !Directory.EnumerateFileSystemEntries(dir).Any()) {
                        Directory.Delete(dir,false); dir=Path.GetDirectoryName(dir);
                    }
                }
            }
            if(!same){File.Delete(oldManifest);Files.RemoveEmpty(previous);}
        }
        static bool LegacyRegistered(RegistryKey key,string app) {
            var location=key.GetValue("InstallLocation") as string;
            var display=key.GetValue("DisplayName") as string;
            return display=="HoverVideo" && !String.IsNullOrEmpty(location) && Files.Same(location,app);
        }
        static readonly HashSet<string> KnownLegacyHashes=new HashSet<string>(StringComparer.Ordinal) {
            "f85a174af15dc3519ce67177a3ebfceb9448927ce2b4aac495e5a3548c52f47f","27bf476b763817c66ea5603a17fb97a27c558d8c8c7485f169284444cde3f8dc",
            "642efa8d36e30605b7bfc4cbd76cff212335f1a0473545e5b508576f4dd029d8","439ac703ccc71077631df5d3a6440b56b9c150cb2002a42bc63b3bc2ca10e17f",
            "e6bd7c6716d4d5b796c00f5f23620f3e9c93182e74558b158bd2c264c7567a82","53d93acc34e7937dded64e3d0e24bf31e8332c339adcea856c175d85fd9aaf0b",
            "be5443298b94cfbb4a4b609b918bed904df2ea101777a58ce1323778550d125d","a8272c059721a7eae903a713a8e9038b106b4d612cc722e7993300cbb10afa13"
        };
        static bool KnownLegacyFile(string path) {
            string name=Path.GetFileName(path);
            if(name=="HoverVideo.exe") {
                try {return AssemblyName.GetAssemblyName(path).Name=="HoverVideo";}catch(BadImageFormatException){return false;}
            }
            if(name.StartsWith("Microsoft.Web.WebView2.") && name.EndsWith(".dll")) {
                try { var id=AssemblyName.GetAssemblyName(path); return id.Name==Path.GetFileNameWithoutExtension(name) &&
                    BitConverter.ToString(id.GetPublicKeyToken()).Replace("-","").ToLowerInvariant()=="2a8ab48044d2601e"; }
                catch(BadImageFormatException){return false;}
            }
            if(name=="WebView2Loader.dll") {
                var info=FileVersionInfo.GetVersionInfo(path);
                return info.CompanyName=="Microsoft Corporation" && info.OriginalFilename=="WebView2Loader.dll";
            }
            return KnownLegacyHashes.Contains(Files.Digest(path));
        }
        static void RemoveShortcut(string root,string relative,string expected) {
            string link=Files.Under(root,relative);
            if(!File.Exists(link)) return;
            string target=Shortcut.Target(link);
            if(!String.IsNullOrEmpty(target) && Files.Same(target,expected)) File.Delete(link);
        }
        static string SpecialFolder(Environment.SpecialFolder kind) {
#if QA
            return Files.Under(Local,kind.ToString());
#else
            return Environment.GetFolderPath(kind);
#endif
        }
        static void TidyShortcuts(string previous,string target,string selected) {
            if(!Regex.IsMatch(selected,"^[01]{2}$")) throw new InvalidDataException();
            var dirs=new[]{SpecialFolder(Environment.SpecialFolder.DesktopDirectory),SpecialFolder(Environment.SpecialFolder.Programs)};
#if QA
            dirs[1]=Files.Under(Local,@"Programs\qa-menu");
#endif
            for(int i=0;i<dirs.Length;i++) {
                if(selected[i]!='0') continue;
                RemoveShortcut(dirs[i],"cyberloafing.lnk",Files.Under(target,"cyberloafing.exe"));
                if(previous.Length>0) RemoveShortcut(dirs[i],"cyberloafing.lnk",Files.Under(previous,"cyberloafing.exe"));
            }
        }
        internal static void CleanLegacy() {
            string app=Files.Under(Legacy,"app");
            bool registered=false;
            foreach(var view in new[]{RegistryView.Registry64,RegistryView.Registry32}) {
                using(var baseKey=RegistryKey.OpenBaseKey(RegistryHive.CurrentUser,view))
                using(var key=baseKey.OpenSubKey(LegacyRegistry)) {
                    if(key!=null && LegacyRegistered(key,app)) registered=true;
                }
            }
            if(!registered) return;
            string exe=Files.Under(app,"HoverVideo.exe");
            if(File.Exists(exe) && !KnownLegacyFile(exe)) return;
            var backup=Files.Under(Legacy,@"cyberloafing-migration-backup\program");
            var files=new[]{"HoverVideo.exe","media.js","HoverVideo.exe.config","hovervideo.ico","README.md","Uninstall.cmd","Uninstall.ps1",
                "Microsoft.Web.WebView2.Core.dll","Microsoft.Web.WebView2.WinForms.dll","WebView2Loader.dll",
                @"runtimes\win-x64\native\WebView2Loader.dll",@"runtimes\win-x86\native\WebView2Loader.dll"};
            foreach(string name in files) {
                string file=Files.Under(app,name),copy=Files.Under(backup,name);
                if(!File.Exists(file) || !KnownLegacyFile(file)) continue;
                if(!File.Exists(copy)) Files.CopyFile(file,copy);
                if(Files.Digest(copy)==Files.Digest(file)) File.Delete(file);
            }
            var desktop=SpecialFolder(Environment.SpecialFolder.DesktopDirectory);
            var programs=SpecialFolder(Environment.SpecialFolder.Programs);
            RemoveShortcut(desktop,"HoverVideo.lnk",exe);
            RemoveShortcut(programs,@"HoverVideo\HoverVideo.lnk",exe);
            RemoveShortcut(programs,@"HoverVideo\Uninstall HoverVideo.lnk",Files.Under(app,"Uninstall.cmd"));
            Files.RemoveEmpty(Files.Under(programs,"HoverVideo"));
            foreach(string arch in new[]{"win-x64","win-x86"}) {
                Files.RemoveEmpty(Files.Under(app,@"runtimes\"+arch+@"\native"));Files.RemoveEmpty(Files.Under(app,@"runtimes\"+arch));
            }
            Files.RemoveEmpty(Files.Under(app,"runtimes")); Files.RemoveEmpty(app);
            foreach(var view in new[]{RegistryView.Registry64,RegistryView.Registry32}) {
                using(var baseKey=RegistryKey.OpenBaseKey(RegistryHive.CurrentUser,view)) {
                    bool ours;
                    using(var key=baseKey.OpenSubKey(LegacyRegistry)) ours=key!=null && LegacyRegistered(key,app) && key.SubKeyCount==0;
                    if(ours) baseKey.DeleteSubKey(LegacyRegistry,false);
                }
            }
        }
        static int Wipe(string mask) {
            if (!Regex.IsMatch(mask,"^[01]{3}$")) return 2;
            if(mask[0]=='1') Files.RemoveOwnedTree(Data,"settings");
            if(mask[1]=='1') {Files.RemoveOwnedTree(Data,"workspace");Files.RemoveOwnedTree(Data,"LocalUI");}
            if(mask[2]=='1') Files.RemoveOwnedTree(Data,"WebView");
            return 0;
        }
        static int Main(string[] args) {
            try {
                if(args.Length==5 && args[0]=="prepare") Prepare(args[1],args[2],args[3],args[4]);
                else if(args.Length==4 && args[0]=="rollback") Restore(args[1],args[2],args[3]);
                else if(args.Length==2 && args[0]=="verify") Verify(args[1]);
                else if(args.Length==1 && args[0]=="migrate") Migration.Run(Files.Under(Legacy,"data"),Data);
                else if(args.Length==5 && args[0]=="finish") {TidyShortcuts(args[1],args[2],args[4]);Prune(args[1],args[2],args[3]);CleanLegacy();}
                else if(args.Length==2 && args[0]=="wipe") return Wipe(args[1]);
                else return 2;
                return 0;
            } catch (Exception ex) {
                // Logs contain error classes only. Source paths and imported URLs can be private.
                Console.Error.WriteLine("cyberloafing setup: "+ex.GetType().Name);
                return ex is UnauthorizedAccessException?5:ex is InvalidDataException?13:ex is IOException?32:1;
            }
        }
    }
}
