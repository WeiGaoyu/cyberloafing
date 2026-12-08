// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
using System;
using System.IO;
using System.Linq;
using Cyberloafing.Setup;

internal static class MigrationTests {
    static int count;
    static void Check(bool okay, string reason) {
        if (!okay) throw new Exception(reason);
        Console.WriteLine("PASS "+reason); count++;
    }
    static void Expect<T>(Action action,string reason) where T:Exception {
        try { action(); throw new Exception("Expected "+typeof(T).Name); }
        catch(T){Check(true,reason);}
    }
    static int Main(string[] args) {
        string root=Path.Combine(args[0],Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(root);
        string old=Path.Combine(root,"old"),data=Path.Combine(root,"new");
        Files.Write(Path.Combine(old,"settings.txt"),"-40,20,710,410\r\nhttps://example.org/a?b=c");
        var prefs=Migration.ConvertSettings(old);
        Check(prefs["url"].Equals("https://example.org/a?b=c") && Files.Json.Serialize(prefs["window"]).Contains("\"x\":-40"),"1.0.0 legacy lines and negative coordinates");
        Files.Write(Path.Combine(old,"settings-v02.txt"),"region=1,2,bad,4\nurl=file:///C:/file\nzoom=999\npinned=x\nhiddenMode=3\ndelay=-1");
        prefs=Migration.ConvertSettings(old);
        Check(prefs["url"].Equals("https://example.org/a?b=c") && (int)prefs["zoom"]==150 && (int)prefs["delay"]==0 &&
            !prefs.ContainsKey("alwaysVisible") && prefs["workbench"].Equals("sheet"),"per-field fallback, range clamping and mode mapping");
        string profile=Path.Combine(old,@"WebView\Default\synthetic");
        Files.Write(profile,"synthetic");
        using(File.Open(profile,FileMode.Open,FileAccess.ReadWrite,FileShare.None)) {
            Expect<IOException>(()=>Migration.Run(old,data),"locked profile aborts migration");
        }
        Check(!File.Exists(Path.Combine(data,@"settings\settings.json")) && !Directory.Exists(Path.Combine(data,"WebView")) &&
            !File.Exists(Path.Combine(data,"migration-v1.complete")) && File.Exists(Path.Combine(old,"settings.txt")),"failed migration leaves previous data and no completion marker");
        Migration.Run(old,data);
        string settings=Path.Combine(data,@"settings\settings.json");
        Check(File.Exists(settings) && File.ReadAllText(Path.Combine(data,@"WebView\Default\synthetic"))=="synthetic","unlocked retry completes profile and settings");
        Files.Write(settings,"{\"schemaVersion\":1,\"zoom\":102}");
        Migration.Run(old,data);
        Check(File.ReadAllText(settings).Contains("102"),"repeat migration preserves newer settings");
        string manifest=Path.Combine(root,"next","distribution.sha256");
        string install=Path.Combine(root,"install"),txn=Path.Combine(root,"transaction");
        Files.Write(Path.Combine(install,"cyberloafing.exe"),"prior application fixture");
        string manifestText="# cyberloafing distribution B3CCD1B4-6A73-4251-AB95-51686D47EB15\r\n"+
            Files.Digest(Path.Combine(install,"cyberloafing.exe"))+"  cyberloafing.exe\r\n";
        Files.Write(manifest,manifestText);
        Files.Write(Path.Combine(install,"distribution.sha256"),manifestText);
        Maintenance.Prepare(install,install,manifest,txn);
        Files.Write(Path.Combine(install,"cyberloafing.exe"),"bad write");
        Expect<IOException>(()=>Maintenance.Verify(install),"payload validation detects corrupted output");
        Maintenance.Restore(install,manifest,txn);
        Maintenance.Verify(install);
        Check(File.ReadAllText(Path.Combine(install,"cyberloafing.exe"))=="prior application fixture","transaction restores overwritten prior files");
        var clean=Path.Combine(root,"other");
        Files.Write(Path.Combine(clean,"cyberloafing.exe"),"unrelated");
        Expect<IOException>(()=>Maintenance.Prepare(clean,"",manifest,Path.Combine(root,"txn2")),"unrelated destination file is never overwritten");
        string external=Path.Combine(root,"outside.txt"); Files.Write(external,"kept");
        Files.Write(manifest,manifestText+new string('0',64)+"  ../outside.txt\r\n");
        Expect<InvalidDataException>(()=>Maintenance.ReadManifest(manifest),"manifest path must stay in program directory");
        Check(File.ReadAllText(external)=="kept","outside file retained");
        var cache=Path.Combine(root,@"owned\WebView\cache");
        Files.Write(cache,"closing WebView2 cache");
        File.SetAttributes(cache,File.GetAttributes(cache)|FileAttributes.ReadOnly);
        var handle=File.Open(cache,FileMode.Open,FileAccess.Read,FileShare.Read);
        var release=new System.Threading.Thread(()=>{System.Threading.Thread.Sleep(180);handle.Dispose();});
        release.Start();
        try{Files.RemoveOwnedTree(Path.Combine(root,"owned"),"WebView");}finally{release.Join();}
        Check(!Directory.Exists(Path.GetDirectoryName(cache)),"explicit profile deletion waits for a closing file handle and handles read-only files");
        Console.WriteLine(count+" distribution unit checks passed");
        return 0;
    }
}
