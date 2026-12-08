// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text.Json;
internal static class Measures
{
    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    struct Entry
    {
        public uint Size, Usage, Pid; public IntPtr Heap;
        public uint Module, Threads, Parent; public int Priority; public uint Flags;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 260)] public string Exe;
    }
    [DllImport("kernel32.dll")] static extern IntPtr CreateToolhelp32Snapshot(uint flags, uint process);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern bool Process32First(IntPtr handle, ref Entry entry);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern bool Process32Next(IntPtr handle, ref Entry entry);
    [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr handle);
    internal static Dictionary<(int, long), (long cpu, long memory)> Tree()
    {
        var ids = new HashSet<int> { Environment.ProcessId };
        var pairs = new List<(int pid, int parent)>();
        var h = CreateToolhelp32Snapshot(2, 0);
        if (h == new IntPtr(-1))
            throw new InvalidOperationException("Could not enumerate child processes");
        try
        {
            var p = new Entry { Size = (uint)Marshal.SizeOf<Entry>(), Exe = "" };
            if (Process32First(h, ref p))
                do
                {
                    pairs.Add(((int)p.Pid, (int)p.Parent));
                } while (Process32Next(h, ref p));
        }
        finally { CloseHandle(h); }
        int count;
        do
        {
            count = ids.Count;
            foreach (var p in pairs)
                if (ids.Contains(p.parent))
                    ids.Add(p.pid);
        } while (ids.Count != count);
        var result = new Dictionary<(int, long), (long, long)>();
        foreach (var pid in ids)
            try
            {
                using var p = Process.GetProcessById(pid);
                result[(pid, p.StartTime.ToUniversalTime().Ticks)] = (p.TotalProcessorTime.Ticks, p.WorkingSet64);
            }
            catch (ArgumentException) { }
            catch (InvalidOperationException) { }
            catch (System.ComponentModel.Win32Exception) { }
        return result;
    }
    internal static async Task<object> Sample(string mode, int seconds = 5)
    {
        var watch = Stopwatch.StartNew();
        var before = Tree();
        long cpu = 0;
        var memory = new List<double>();
        var workers = new List<int>();
        for (int i = 0; i < seconds; i++)
        {
            await Task.Delay(1000);
            var now = Tree();
            foreach (var item in now)
                if (before.TryGetValue(item.Key, out var prior))
                    cpu += Math.Max(0, item.Value.cpu - prior.cpu);
            memory.Add(now.Values.Sum(p => p.memory) / 1048576.0);
            workers.Add(now.Count);
            before = now;
        }
        return new
        {
            mode,
            seconds = Math.Round(watch.Elapsed.TotalSeconds, 2),
            processCount = workers.Max(),
            meanWorkingSetMiB = Math.Round(memory.Average(), 1),
            peakWorkingSetMiB = Math.Round(memory.Max(), 1),
            cpuPercentMachine = Math.Round(cpu / (double)TimeSpan.TicksPerSecond / watch.Elapsed.TotalSeconds / Environment.ProcessorCount * 100, 3)
        };
    }
}
internal sealed class Loopback : IDisposable
{
    readonly System.Net.Sockets.TcpListener server = new(System.Net.IPAddress.Loopback, 0);
    readonly byte[] body = File.ReadAllBytes(Path.Combine(AppContext.BaseDirectory, "river.html")); readonly CancellationTokenSource ending = new();
    internal WebFlowFixture Actions { get; } = new();
    internal string Url
    {
        get;
    }
    internal Loopback()
    {
        server.Start();
        Url = "http://127.0.0.1:" + ((System.Net.IPEndPoint)server.LocalEndpoint).Port + "/river";
        _ = Serve();
    }
    async Task Serve()
    {
        while (!ending.IsCancellationRequested)
            try
            {
                var socket = await server.AcceptTcpClientAsync(ending.Token);
                _ = Reply(socket);
            }
            catch (OperationCanceledException) { break; }
            catch (System.Net.Sockets.SocketException) when (ending.IsCancellationRequested) { break; }
    }
    async Task Reply(System.Net.Sockets.TcpClient client)
    {
        using (client)
            try
            {
                using var s = client.GetStream();
                using var rd = new StreamReader(s, System.Text.Encoding.ASCII, leaveOpen: true);
                using var timeout = CancellationTokenSource.CreateLinkedTokenSource(ending.Token);
                timeout.CancelAfter(3000);
                var request = await rd.ReadLineAsync(timeout.Token);
                while (!string.IsNullOrEmpty(await rd.ReadLineAsync(timeout.Token)))
                {
                }
                var parts = request?.Split(' ', 3);
                var path = parts is ["GET", var target, _] ? target : "";
                var response = path == "/river" ? (Body: body, Header: "Content-Type: text/html; charset=utf-8") : Actions.Respond(path);
                var ok = response.Body != null;
                var header = System.Text.Encoding.ASCII.GetBytes("HTTP/1.1 " + (ok ? "200 OK" : "404 Not Found") + "\r\n" + response.Header + "\r\nCache-Control: no-store\r\nContent-Length: " + (response.Body?.Length ?? 0) + "\r\nConnection: close\r\n\r\n");
                await s.WriteAsync(header, timeout.Token);
                if (ok)
                    await s.WriteAsync(response.Body!, timeout.Token);
            }
            catch (IOException) { }
            catch (OperationCanceledException) { }
    }
    public void Dispose()
    {
        ending.Cancel();
        server.Stop();
    }
}
