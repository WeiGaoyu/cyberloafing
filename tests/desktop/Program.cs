// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
using Cyberloafing;
using System.Text.Json;
using System.Text.RegularExpressions;
var checks=0;
void Check(bool pass,string title){if(!pass)throw new Exception(title);checks++;Console.WriteLine("PASS "+title);}
var p=new Preferences();var state=new WindowState{Armed=true};
state.Tick(10,false,false,p);state.Tick(109,false,false,p);Check(state.Current==Surface.Waiting,"before 100ms");
state.Tick(110,false,false,p);Check(state.Current==Surface.Hidden,"at 100ms");
state.Tick(111,false,true,p);Check(state.Current==Surface.Content,"trigger recovers");
state.Tick(120,false,false,p);state.Tick(210,true,true,p);state.Tick(215,false,false,p);Check(state.Current==Surface.Waiting,"jitter restarts delay");
state.Protected=true;state.Tick(700,false,false,p);Check(state.Current==Surface.Content,"menu or drag cancels pending hide");
state.Protected=false;p.AlwaysVisible=true;state.Tick(1000,false,false,p);Check(state.Current==Surface.Content,"pin overrides automatic loss");
state.HideNow();state.Tick(1001,true,true,p);Check(state.Current==Surface.Manual,"manual hide overrides pin and cursor");
state.Tick(1002,false,false,p);state.Tick(1003,false,true,p);Check(state.Current==Surface.Content,"leave and enter rearms");
p.AlwaysVisible=false;p.HiddenMode="workbench";state.Tick(1200,false,false,p);state.Tick(1300,false,false,p);Check(state.Current==Surface.Cover,"cover state");
state.Tick(1310,true,true,p);Check(state.Current==Surface.Cover,"automatic workspace survives pointer reentry");
state.Tick(1350,false,false,p);state.Tick(1400,true,true,p);Check(state.Current==Surface.Cover,"repeated hovering keeps automatic workspace");
state.Show();Check(state.Current==Surface.Content,"explicit return restores content");
p.HiddenMode="edit";p.Normalize();Check(p.HiddenMode=="workbench","saved automatic editor choice migrates");
state.Lock();state.Tick(2000,true,true,p);state.Tick(3000,false,false,p);Check(state.Current==Surface.Locked,"locked workspace survives mouse moves");
state.Show();state.Paused=true;state.Tick(4000,false,false,p);Check(state.Current==Surface.Content,"paused triggers");
state.Paused=false;state.InSession=false;state.HideNow();state.Tick(5000,false,false,p);state.Tick(5100,false,true,p);Check(state.Current==Surface.Manual,"desktop lock");
p.HiddenMode="opacity";p.HiddenOpacity=35;state.InSession=true;state.Show();state.Tick(6000,false,false,p);state.Tick(6100,false,false,p);Check(state.Current==Surface.Ghost,"nonzero opacity");
Check(HotKeys.Parse("Ctrl+Shift+F10",out var m,out var k)&&m==6&&k==121&&!HotKeys.Parse("F10",out _,out _)&&!HotKeys.Parse("Ctrl+Alt+?",out _,out _),"hotkey validation");
Check(!Preferences.WebUrl("file:///C:/Windows")&&!Preferences.WebUrl("javascript:example")&&!Preferences.WebUrl("https://user:pwd@example.net")&&Preferences.WebUrl("http://localhost:4000/test"),"navigation policy");
p.Tray=["about","exit","not-a-command","top","top"];p.Zoom=999;p.Window=new(2000000,0,800,600);p.Normalize();Check(p.Tray.SequenceEqual(["top"])&&p.Zoom==300&&p.Window==null,"persisted input normalization");
var root=Path.Combine(Path.GetTempPath(),"cyberloafing-tests-"+Guid.NewGuid().ToString("N"));
var s=new DataStore(root);s.P.Delay=175;s.Save("settings/settings.json",s.P);s.P.Delay=333;s.Save("settings/settings.json",s.P);
File.WriteAllText(Path.Combine(root,"settings","settings.json"),"{");var recovered=new DataStore(root);Check(recovered.Recovered&&recovered.P.Delay==175&&Directory.GetFiles(Path.Combine(root,"settings"),"*.corrupt-*").Length==1,"atomic backup and corruption recovery");
var path=Path.GetFullPath("src/ui/labels.json");var labels=JsonSerializer.Deserialize<Dictionary<string,string[]>>(File.ReadAllText(path))!;
File.WriteAllText(Path.Combine(root,"settings","ui.json"),"{\"bad\":null}");Check(new DataStore(root).Ui.Count==0,"corrupt UI values recover to an empty or backup store");
Check(labels.All(x=>x.Value.Length==2&&x.Value.All(v=>!string.IsNullOrWhiteSpace(v)))&&Commands.Optional.Concat(["settings","about","exit"]).All(labels.ContainsKey),"tray commands have two labels");
Check(labels.Values.All(pair=>Regex.Matches(pair[0],@"\{\d+\}").Select(x=>x.Value).SequenceEqual(Regex.Matches(pair[1],@"\{\d+\}").Select(x=>x.Value))),"translation placeholders");
Console.WriteLine($"{checks} desktop policy checks passed.");
