// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
using System.Diagnostics;
using System.Text.Json;
internal sealed partial class Driver
{
    async Task SiteMatrix()
    {
        shell.data.P.AlwaysVisible = true;
        shell.OpenPage("web");
        PointInside();
        await Wait(() => Task.FromResult(shell.site.Visible && shell.site.CoreWebView2 != null), "remote initialization");
        foreach (var (name, domain, home, live) in new[]{
            ("Bilibili","bilibili.com","https://www.bilibili.com/video/BV1Zs411o7Ee/","https://live.bilibili.com/"),
            ("Douyin","douyin.com","https://www.douyin.com/video/7713912293218436800","https://live.douyin.com/"),
            ("YouTube","youtube.com","https://www.youtube.com/watch?v=aqz-KE-bpKQ","https://www.youtube.com/@NASA/live")})
            foreach (var (mode, url) in new[] { ("VOD", home), ("live", live) })
                await Probe(name, domain, mode, url);
    }
    async Task Probe(string platform, string domain, string mode, string url)
    {
        const string player = "Array.from(document.querySelectorAll('video')).filter(v=>v.getBoundingClientRect().width>30).sort((a,b)=>b.clientWidth*b.clientHeight-a.clientWidth*a.clientHeight)[0]";
        var core = shell.site.CoreWebView2;
        var status = "Pending";
        int response = 0;
        string destination = "";
        bool success = false, liveIndicator = false;
        async Task Open(string target)
        {
            ulong? id = null;
            var done = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
            void Started(object? s, Microsoft.Web.WebView2.Core.CoreWebView2NavigationStartingEventArgs e)
            {
                if (!e.IsRedirected && Uri.TryCreate(e.Uri, UriKind.Absolute, out var request) && request == new Uri(target))
                    id = e.NavigationId;
            }
            void Completed(object? s, Microsoft.Web.WebView2.Core.CoreWebView2NavigationCompletedEventArgs e)
            {
                if (e.NavigationId != id)
                    return;
                status = e.WebErrorStatus.ToString();
                response = e.HttpStatusCode;
                success = e.IsSuccess;
                destination = Uri.TryCreate(core.Source, UriKind.Absolute, out var u) ? u.Host : "";
                done.TrySetResult();
            }
            core.NavigationStarting += Started;
            core.NavigationCompleted += Completed;
            try
            {
                shell.remote.Navigate(target);
                await done.Task.WaitAsync(TimeSpan.FromSeconds(22));
            }
            finally { core.NavigationCompleted -= Completed; core.NavigationStarting -= Started; }
        }
        var watch = Stopwatch.StartNew();
        try
        {
            await Open(url);
            var eligible = destination == domain || destination.EndsWith("." + domain, StringComparison.OrdinalIgnoreCase);
            if (!eligible || !success || response >= 400)
            {
                Append("navigation unavailable", false, 0, 0);
                return;
            }
            await Task.Delay(2200);
            bool media = await Is("!!(" + player + ")", shell.site);
            if (!media || mode == "live" && domain != "youtube.com")
            {
                var route = mode == "live" ? "u.hostname==='live.'+d && /^\\/[0-9]+/.test(u.pathname)" : domain == "bilibili.com" ? "/^\\/video\\/BV/.test(u.pathname)" : "/^\\/video\\/[0-9]+/.test(u.pathname)";
                var find = "(()=>{let d=" + JsonSerializer.Serialize(domain) + ";for(const a of document.links){let u;try{u=new URL(a.href)}catch{continue}if((u.hostname===d||u.hostname.endsWith('.'+d))&&(" + route + "))return u.origin+u.pathname;}return ''})()";
                var candidate = (await Js(shell.site, find)).GetString();
                if (!string.IsNullOrEmpty(candidate))
                {
                    await Open(candidate);
                    if (!success || response >= 400)
                    {
                        Append("player navigation unavailable", false, 0, 0);
                        return;
                    }
                    await Task.Delay(2200);
                    media = await Is("!!(" + player + ")", shell.site);
                }
            }
            if (!media)
            {
                Append("no playable video element observed", false, 0, 0);
                return;
            }
            liveIndicator = await Is("(()=>{const v=" + player + ";return v?.duration===Infinity||!!document.querySelector('meta[itemprop=isLiveBroadcast][content=true]')||Array.from(document.querySelectorAll('.ytp-live-badge')).some(b=>b.offsetWidth>0)||(/^live\\.(bilibili|douyin)\\.com$/.test(location.hostname)&&/^\\/[0-9]+/.test(location.pathname));})()", shell.site);
            await core.CallDevToolsProtocolMethodAsync("Runtime.evaluate", JsonSerializer.Serialize(new
            {
                expression = "(()=>{const v=" + player + "; v.muted=true;v.play().catch(()=>{});return true})()",
                userGesture = true
            }));
            var before = (await Js(shell.site, "Number((" + player + ")?.currentTime||0)")).GetDouble();
            await Task.Delay(4400);
            var after = (await Js(shell.site, "Number((" + player + ")?.currentTime||0)")).GetDouble();
            var quality = await Is("(()=>{const v=" + player + ";return v?.readyState>=2&&!v.paused && !document.querySelector('.ad-showing');})()", shell.site);
            if (after <= before + .15 || !quality)
            {
                Append("video present, time advancement unconfirmed", false, before, after);
                return;
            }
            shell.Emergency();
            await Task.Delay(520);
            bool muted = core.IsMuted && await Is("(" + player + ")?.paused===true", shell.site);
            shell.RestoreExplicit();
            await Task.Delay(1700);
            var resumed = await Is("(" + player + ")?.paused===false", shell.site);
            Append(muted && resumed ? "play, hide and resume observed" : "play observed; hide/restore incomplete", true, before, after);
        }
        catch (Exception e) { Append(e is TimeoutException ? "timed out before verification" : "browser operation incomplete", false, 0, 0); }
        void Append(string result, bool playing, double before, double after)
        {
            var item = new
            {
                platform,
                mode,
                destination,
                http = response,
                navigation = status,
                result,
                playing,
                liveIndicator,
                timeDeltaSeconds = Math.Round(after - before, 3),
                elapsedSeconds = Math.Round(watch.Elapsed.TotalSeconds, 1)
            };
            websites.Add(item);
            Console.WriteLine(platform + " " + mode + " " + result);
            Save("sites-progress.json", websites);
        }
    }
}
