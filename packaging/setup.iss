; SPDX-License-Identifier: Apache-2.0
; Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
#include "generated.iss"
#ifdef QaSession
  #define ProductId "cyberloafing-QA-" + QaSession
#else
  #define ProductId "{B3CCD1B4-6A73-4251-AB95-51686D47EB15}"
#endif

[Setup]
#ifdef QaSession
AppId={#ProductId}
#else
AppId={{B3CCD1B4-6A73-4251-AB95-51686D47EB15}
#endif
AppName=cyberloafing
AppVersion={#ProductVersion}
AppVerName=cyberloafing {#DisplayVersion}
AppPublisher={#PublisherName}
#if Len(RepoUrl) > 0
AppPublisherURL={#RepoUrl}
AppSupportURL={#RepoUrl}/issues
AppUpdatesURL={#RepoUrl}/releases
#endif
VersionInfoCompany={#PublisherName}
VersionInfoVersion={#ProductVersion}.0
VersionInfoProductName=cyberloafing
VersionInfoDescription=cyberloafing Windows Setup
VersionInfoCopyright=Copyright 2026 {#PublisherName}
PrivilegesRequired=lowest
ArchitecturesAllowed=x64os
ArchitecturesInstallIn64BitMode=x64os
MinVersion=10.0.19045
DefaultDirName={code:DefaultAppDir}
UninstallFilesDir={code:MaintenanceDir}
; Relocation prunes the prior manifest explicitly. A stale uninstall entry must
; never remove a new user file placed in the former program directory.
UninstallLogMode=overwrite
UninstallDisplayIcon={app}\cyberloafing.exe
DisableDirPage=no
UsePreviousAppDir=yes
DisableProgramGroupPage=yes
DisableWelcomePage=no
AllowUNCPath=no
CloseApplications=no
RestartApplications=no
AlwaysShowDirOnReadyPage=yes
SetupLogging=yes
UninstallLogging=yes
OutputDir={#OutDir}
OutputBaseFilename=cyberloafing-{#ProductVersion}-windows-x64-setup
Compression=lzma2/fast
SolidCompression=yes
WizardStyle=modern
ShowLanguageDialog=yes
LanguageDetectionMethod=uilanguage
#ifdef ProductIcon
SetupIconFile={#ProductIcon}
#endif
#ifdef WizardArt
WizardImageFile={#WizardArt}
WizardSmallImageFile={#WizardSmall}
#endif
#ifdef QaSession
SetupMutex=Local\cyberloafing.QA.Setup.{#QaSession}
#else
SetupMutex=Local\cyberloafing.Setup
#endif

[Languages]
Name: "en"; MessagesFile: "compiler:Default.isl"; InfoBeforeFile: "{#BundleDir}\install-en.txt"
Name: "zh"; MessagesFile: "compiler:Languages\ChineseSimplified.isl"; InfoBeforeFile: "{#BundleDir}\install-zh.txt"

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; Flags: unchecked
Name: "startmenu"; Description: "{cm:StartShortcut}"

[Files]
Source: "{#BundleDir}\maintenance.exe"; Flags: dontcopy
Source: "{#BundleDir}\payload\distribution.sha256"; Flags: dontcopy
Source: "{#BundleDir}\MicrosoftEdgeWebview2Setup.exe"; Flags: dontcopy
Source: "{#BundleDir}\payload\*"; DestDir: "{tmp}\stage"; Flags: dontcopy recursesubdirs
#include "staged-files.iss"
Source: "{#BundleDir}\maintenance.exe"; DestDir: "{code:MaintenanceDir}"; Flags: ignoreversion; AfterInstall: ValidateInstalledPayload

[Icons]
Name: "{code:DesktopLink}\cyberloafing"; Filename: "{app}\cyberloafing.exe"; Tasks: desktopicon
Name: "{code:StartLink}\cyberloafing"; Filename: "{app}\cyberloafing.exe"; Tasks: startmenu

[Run]
Filename: "{app}\cyberloafing.exe"; Description: "{cm:LaunchProgram,cyberloafing}"; Flags: nowait postinstall skipifsilent

[CustomMessages]
en.StartShortcut=Create a Start menu shortcut
zh.StartShortcut=创建开始菜单快捷方式
en.ExitApps=Exit cyberloafing and HoverVideo from their tray menus, then choose Retry. Settings and website sessions are kept.
zh.ExitApps=请从托盘退出正在运行的 cyberloafing 和 HoverVideo，然后选择重试。已有设置和网页会话将保留。
en.WebRuntime=Microsoft Edge WebView2 Runtime could not be installed. Connect to the internet or install the Evergreen Runtime from https://developer.microsoft.com/microsoft-edge/webview2/ and retry.
zh.WebRuntime=无法安装微软 Edge WebView2 运行时。请联网后重试，或从 https://developer.microsoft.com/microsoft-edge/webview2/ 安装 Evergreen 运行时后重试。
en.BadTarget=Choose an empty, writable program folder or the previous cyberloafing install. Check free disk space, file permissions and open files.
zh.BadTarget=请选择可写的空程序目录或原 cyberloafing 安装目录，并检查可用空间、目录权限及文件是否被占用。
en.BadMigration=File validation or settings migration failed. Exit the application and check free space and file permissions before retrying. The legacy copy is retained.
zh.BadMigration=程序文件校验或数据迁移未成功。请退出应用，检查可用空间及文件权限后重试。旧版原始数据仍保留。
en.CleanupWarning=The new installation is ready. Some previous program files or shortcuts are still present. Existing user data was retained.
zh.CleanupWarning=新版本已安装。部分旧程序文件或入口仍保留，用户数据已保留。
en.Older=This computer already has a newer cyberloafing version. To return to a previous version, uninstall first and keep your data.
zh.Older=已安装更新版本的 cyberloafing。如需返回旧版，请先卸载并保留数据。
en.Legacy=Detected HoverVideo %1. After file checks, setup will migrate its settings and attempt to preserve the website profile for this Windows user. Some sites may request sign-in again. Target: cyberloafing {#DisplayVersion}.
zh.Legacy=检测到 HoverVideo %1。文件校验后将迁移设置，并尽可能保留当前 Windows 用户的网站登录状态。部分站点可能要求重新登录。目标版本为 cyberloafing {#DisplayVersion}。
en.LegacyTitle=Upgrade from HoverVideo
zh.LegacyTitle=从 HoverVideo 升级
en.PreviousVersion=Previous installation
zh.PreviousVersion=已有安装
en.DataTitle=Data to remove
zh.DataTitle=选择要删除的数据
en.DataIntro=Unchecked categories stay on this computer. Select only local data you want to delete.
zh.DataIntro=未勾选的类别将保留在本机。请仅勾选要删除的数据。
en.SettingsCategory=Settings, favorites, reading positions and migration settings backup
zh.SettingsCategory=设置、收藏、阅读进度及旧设置备份
en.DraftCategory=Workbench drafts, managed book copies and local interface cache
zh.DraftCategory=工作台草稿、应用管理的书籍副本及界面缓存
en.WebCategory=Website login sessions, cookies and web cache
zh.WebCategory=网站登录状态、Cookie 及网页缓存
en.DataError=Some selected data could not be removed. Close processes using the app's data, then retry.
zh.DataError=部分选中数据无法删除。请关闭占用应用数据的进程后重试。

[Code]
var
  PriorDir, Transaction, WipeMask: String;
  Prepared, Committed: Boolean;
  PrepareCount: Integer;

function LocalRoot: String;
begin
#ifdef QaSession
  Result := GetEnv('CYBERLOAFING_QA_ROOT');
  if (Result = '') or not FileExists(AddBackslash(Result)+'.cyberloafing-qa') then RaiseException('Missing isolated QA root');
#else
  Result := ExpandConstant('{localappdata}');
#endif
end;
function DefaultAppDir(Param: String): String; begin Result := AddBackslash(LocalRoot)+'Programs\cyberloafing'; end;
function MaintenanceDir(Param: String): String; begin Result := AddBackslash(LocalRoot)+'Programs\cyberloafing-maintenance'; end;
function DesktopLink(Param: String): String;
begin
#ifdef QaSession
  Result := AddBackslash(LocalRoot)+'DesktopDirectory';
#else
  Result := ExpandConstant('{userdesktop}');
#endif
end;
function StartLink(Param: String): String;
begin
#ifdef QaSession
  Result := AddBackslash(LocalRoot)+'Programs\qa-menu';
#else
  Result := ExpandConstant('{userprograms}');
#endif
end;
function ProductKey: String; begin Result := 'Software\Microsoft\Windows\CurrentVersion\Uninstall\{#ProductId}_is1'; end;
function RunKey: String;
begin
#ifdef QaSession
  Result := 'Software\cyberloafing-QA\'+ExtractFileName(LocalRoot)+'\Run';
#else
  Result := 'Software\Microsoft\Windows\CurrentVersion\Run';
#endif
end;
function LegacyKey: String;
begin
#ifdef QaSession
  Result := 'Software\cyberloafing-QA\'+ExtractFileName(LocalRoot)+'\Uninstall\HoverVideo';
#else
  Result := 'Software\Microsoft\Windows\CurrentVersion\Uninstall\HoverVideo';
#endif
end;
function Quoted(Value: String): String; begin Result := '"'+RemoveBackslashUnlessRoot(Value)+'"'; end;
function ActiveApp: Boolean;
begin
#ifdef QaSession
  Result := CheckForMutexes('Local\cyberloafing-QA-{#QaSession}');
#else
  Result := CheckForMutexes('Local\cyberloafing.Desktop,Local\HoverVideo_2026');
#endif
end;
function ClosedApps: Boolean;
var Count: Integer;
begin
  Count := 0;
  while ActiveApp and (Count < 30) do begin Sleep(100); Count := Count+1; end;
  Result := True;
  while ActiveApp do begin
    if SuppressibleMsgBox(CustomMessage('ExitApps'),mbInformation,MB_RETRYCANCEL,IDCANCEL) <> IDRETRY then begin Result:=False; Exit; end;
  end;
end;
function RuntimePresent: Boolean;
var Key, V: String;
begin
  Key := 'Software\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}';
  Result := (RegQueryStringValue(HKLM32,Key,'pv',V) and (V<>'') and (V<>'0.0.0.0')) or
            (RegQueryStringValue(HKCU32,Key,'pv',V) and (V<>'') and (V<>'0.0.0.0')) or
            (RegQueryStringValue(HKCU64,Key,'pv',V) and (V<>'') and (V<>'0.0.0.0'));
end;
function InitializeSetup: Boolean;
var Existing: String; oldVersion, thisVersion: Int64;
begin
  Result:=True;
  if RegQueryStringValue(HKCU64,ProductKey,'DisplayVersion',Existing) and
     StrToVersion(Existing,oldVersion) and StrToVersion('{#ProductVersion}',thisVersion) and (oldVersion>thisVersion) then begin
    SuppressibleMsgBox(CustomMessage('Older'),mbInformation,MB_OK,IDOK); Result:=False; end;
end;
procedure InitializeWizard;
var Version, Location: String;
begin
  RegQueryStringValue(HKCU64,ProductKey,'InstallLocation',PriorDir);
  if not RegQueryStringValue(HKCU64,LegacyKey,'DisplayVersion',Version) then RegQueryStringValue(HKCU32,LegacyKey,'DisplayVersion',Version);
  Location:=AddBackslash(LocalRoot)+'HoverVideo\data';
  if (Version<>'') or DirExists(Location) then begin
    if (Version='') then Version:='(legacy)';
    CreateOutputMsgPage(wpInfoBefore,CustomMessage('LegacyTitle'),CustomMessage('PreviousVersion'),FmtMessage(CustomMessage('Legacy'),[Version]));
  end;
end;
function Helper(FileName,Args: String): Integer;
var RC: Integer;
begin
  if Exec(FileName,Args,'',SW_HIDE,ewWaitUntilTerminated,RC) then Result:=RC else Result:=-1;
  Log('Maintenance result: '+IntToStr(Result));
end;
function PrepareToInstall(var NeedsRestart: Boolean): String;
var Temp: String; RC: Integer;
begin
  Result:='';
  if not ClosedApps then begin Result:=CustomMessage('ExitApps'); Exit; end;
  Temp:=ExpandConstant('{tmp}\');
  ExtractTemporaryFile('maintenance.exe');
  ExtractTemporaryFile('distribution.sha256');
  ExtractTemporaryFiles('{tmp}\stage\*');
  RC:=Helper(Temp+'maintenance.exe','verify '+Quoted(Temp+'stage'));
  if RC<>0 then begin Result:=CustomMessage('BadMigration')+' ('+IntToStr(RC)+')'; Exit; end;
  PrepareCount:=PrepareCount+1;
  Transaction:=Temp+'transaction-'+IntToStr(PrepareCount);
  RC:=Helper(Temp+'maintenance.exe','prepare '+Quoted(WizardDirValue)+' '+Quoted(PriorDir)+' '+Quoted(Temp+'distribution.sha256')+' '+Quoted(Transaction));
  if RC<>0 then begin Result:=CustomMessage('BadTarget')+' ('+IntToStr(RC)+')'; Exit; end;
  if not RuntimePresent then begin
    ExtractTemporaryFile('MicrosoftEdgeWebview2Setup.exe');
    Exec(Temp+'MicrosoftEdgeWebview2Setup.exe','/silent /install','',SW_HIDE,ewWaitUntilTerminated,RC);
    if not RuntimePresent then begin Result:=CustomMessage('WebRuntime'); Exit; end;
  end;
  RC:=Helper(Temp+'maintenance.exe','migrate');
  if RC<>0 then begin Result:=CustomMessage('BadMigration')+' ('+IntToStr(RC)+')'; Exit; end;
  Prepared:=True;
end;
procedure ValidateInstalledPayload;
var RC: Integer;
begin
  RC:=Helper(ExpandConstant('{tmp}\maintenance.exe'),'verify '+Quoted(ExpandConstant('{app}')));
  if RC<>0 then RaiseException(CustomMessage('BadMigration')+' ('+IntToStr(RC)+')');
end;
procedure CurStepChanged(CurStep: TSetupStep);
var HelperExe,Startup,Mask: String; RC: Integer;
begin
  HelperExe:=ExpandConstant('{tmp}\maintenance.exe');
  if CurStep=ssDone then begin
    Committed:=True;
    if (PriorDir<>'') and RegQueryStringValue(HKCU64,RunKey,'cyberloafing',Startup) and
       (CompareText(RemoveQuotes(Startup),AddBackslash(PriorDir)+'cyberloafing.exe')=0) then
       RegWriteStringValue(HKCU64,RunKey,'cyberloafing',Quoted(ExpandConstant('{app}\cyberloafing.exe')));
    Mask:='00';
    if WizardIsTaskSelected('desktopicon') then Mask[1]:='1';
    if WizardIsTaskSelected('startmenu') then Mask[2]:='1';
    RC:=Helper(HelperExe,'finish '+Quoted(PriorDir)+' '+Quoted(ExpandConstant('{app}'))+' '+Quoted(Transaction)+' '+Mask);
    if RC<>0 then SuppressibleMsgBox(CustomMessage('CleanupWarning'),mbInformation,MB_OK,IDOK);
  end;
end;
procedure DeinitializeSetup;
begin
  if Prepared and not Committed then
    Helper(ExpandConstant('{tmp}\maintenance.exe'),'rollback '+Quoted(WizardDirValue)+' '+Quoted(ExpandConstant('{tmp}\distribution.sha256'))+' '+Quoted(Transaction));
end;
function InitializeUninstall: Boolean;
var F: TSetupForm; Intro: TNewStaticText; Boxes: array[0..2] of TNewCheckBox;
  I: Integer; Okay, Cancel: TNewButton;
begin
  Result:=ClosedApps;
  if not Result then Exit;
  WipeMask:='000';
  if UninstallSilent then begin
#ifdef QaSession
    if Length(GetEnv('CYBERLOAFING_QA_MASK'))=3 then WipeMask:=GetEnv('CYBERLOAFING_QA_MASK');
#endif
    Exit;
  end;
  F:=CreateCustomForm(500,216,False,True); try
    F.Caption:=CustomMessage('DataTitle'); F.ClientWidth:=ScaleX(500); F.ClientHeight:=ScaleY(216);
    Intro:=TNewStaticText.Create(F); Intro.Parent:=F; Intro.AutoSize:=False; Intro.WordWrap:=True;
    Intro.SetBounds(ScaleX(16),ScaleY(14),ScaleX(464),ScaleY(42)); Intro.Caption:=CustomMessage('DataIntro');
    for I:=0 to 2 do begin Boxes[I]:=TNewCheckBox.Create(F); Boxes[I].Parent:=F; Boxes[I].Checked:=False;
      Boxes[I].SetBounds(ScaleX(16),ScaleY(64+30*I),ScaleX(464),ScaleY(26)); end;
    Boxes[0].Caption:=CustomMessage('SettingsCategory'); Boxes[1].Caption:=CustomMessage('DraftCategory'); Boxes[2].Caption:=CustomMessage('WebCategory');
    Okay:=TNewButton.Create(F); Okay.Parent:=F; Okay.SetBounds(ScaleX(295),ScaleY(174),ScaleX(88),ScaleY(28));
    Okay.Caption:=SetupMessage(msgButtonOK); Okay.Default:=True; Okay.ModalResult:=mrOk;
    Cancel:=TNewButton.Create(F); Cancel.Parent:=F; Cancel.SetBounds(ScaleX(391),ScaleY(174),ScaleX(88),ScaleY(28));
    Cancel.Caption:=SetupMessage(msgButtonCancel); Cancel.Cancel:=True; Cancel.ModalResult:=mrCancel;
    F.ActiveControl:=Cancel;
    F.FlipAndCenterIfNeeded(False,nil,False);
    Result:=F.ShowModal=mrOk;
    if Result then for I:=0 to 2 do if Boxes[I].Checked then WipeMask[I+1]:='1';
  finally F.Free; end;
end;
procedure CurUninstallStepChanged(Step: TUninstallStep);
var RC: Integer; Value: String;
begin
  if Step=usUninstall then begin
    if WipeMask<>'000' then begin
      RC:=Helper(AddBackslash(MaintenanceDir(''))+'maintenance.exe','wipe '+WipeMask);
      if RC<>0 then RaiseException(CustomMessage('DataError')+' ('+IntToStr(RC)+')');
    end;
    if RegQueryStringValue(HKCU64,RunKey,'cyberloafing',Value) and
       (CompareText(RemoveQuotes(Value),ExpandConstant('{app}\cyberloafing.exe'))=0) then RegDeleteValue(HKCU64,RunKey,'cyberloafing');
  end;
end;
