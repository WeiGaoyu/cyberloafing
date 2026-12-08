// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
using System.Net;
using System.Net.Sockets;
using System.Text;

namespace Cyberloafing.NavigationChecks;

sealed class FixtureSite : IDisposable
{
    readonly TcpListener listener;
    readonly CancellationTokenSource stop = new();
    readonly Task serving;
    readonly string name;
    int count;

    public string Url { get; }
    public int Requests => Volatile.Read(ref count);

    public FixtureSite(string name, string loopback)
    {
        this.name = name;
        var address = IPAddress.Parse(loopback);
        if (!IPAddress.IsLoopback(address)) throw new ArgumentException("Loopback required");
        listener = new(address, 0);
        listener.Start();
        Url = $"http://{listener.LocalEndpoint}/{name}";
        serving = Serve();
    }

    async Task Serve()
    {
        while (!stop.IsCancellationRequested)
        {
            try
            {
                using var client = await listener.AcceptTcpClientAsync(stop.Token);
                using var stream = client.GetStream();
                using var input = new StreamReader(stream, Encoding.ASCII, leaveOpen: true);
                var request = await input.ReadLineAsync(stop.Token);
                if (request == null) continue;
                while (await input.ReadLineAsync(stop.Token) is { Length: > 0 }) { }
                var path = request.Split(' ').ElementAtOrDefault(1)?.Split('?')[0];
                bool page = path == "/" + name;
                string body = page ? $$"""
                    <!doctype html><html lang="en" data-fixture="{{name}}" data-request="{{Interlocked.Increment(ref count)}}">
                    <meta charset="utf-8"><title>Local quay {{name}}</title>
                    <style>body{margin:0;width:2400px;height:2400px}p{margin:28px}</style>
                    <h1>Navigation fixture {{name}}</h1>
                    <p>Harbor lantern one.</p><p>Harbor lantern two.</p>{{(name == "a" ? "<p>Harbor lantern three.</p>" : "")}}
                    <p lang="zh-CN">码头手记</p>
                    </html>
                    """ : "";
                var bytes = Encoding.UTF8.GetBytes(body);
                string status = page ? "200 OK" : "404 Not Found";
                var headers = Encoding.ASCII.GetBytes($"HTTP/1.1 {status}\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: {bytes.Length}\r\nCache-Control: no-store\r\nConnection: close\r\n\r\n");
                await stream.WriteAsync(headers, stop.Token);
                await stream.WriteAsync(bytes, stop.Token);
            }
            catch (OperationCanceledException) when (stop.IsCancellationRequested) { break; }
            catch (IOException) { /* A navigation can be canceled by the control. */ }
            catch (SocketException) when (stop.IsCancellationRequested) { break; }
        }
    }

    public void Dispose()
    {
        stop.Cancel();
        listener.Stop();
        serving.GetAwaiter().GetResult();
        stop.Dispose();
    }
}
