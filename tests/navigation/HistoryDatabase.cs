// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
using System.Runtime.InteropServices;

namespace Cyberloafing.NavigationChecks;

static class HistoryDatabase
{
    const int Ok = 0, Row = 100, ReadOnly = 1;
    public static string LastStatus { get; private set; } = "";

    [DllImport("winsqlite3", CallingConvention=CallingConvention.Cdecl)]
    static extern int sqlite3_open_v2([MarshalAs(UnmanagedType.LPUTF8Str)] string path, out IntPtr database, int flags, IntPtr vfs);
    [DllImport("winsqlite3", CallingConvention=CallingConvention.Cdecl)]
    static extern int sqlite3_prepare_v2(IntPtr database, [MarshalAs(UnmanagedType.LPUTF8Str)] string sql, int size, out IntPtr statement, IntPtr tail);
    [DllImport("winsqlite3", CallingConvention=CallingConvention.Cdecl)]
    static extern int sqlite3_step(IntPtr statement);
    [DllImport("winsqlite3", CallingConvention=CallingConvention.Cdecl)]
    static extern int sqlite3_column_int(IntPtr statement, int column);
    [DllImport("winsqlite3", CallingConvention=CallingConvention.Cdecl)]
    static extern int sqlite3_finalize(IntPtr statement);
    [DllImport("winsqlite3", CallingConvention=CallingConvention.Cdecl)]
    static extern int sqlite3_close(IntPtr database);

    // Scope the query to these fixtures in the freshly created remote WebView2 profile.
    public static int? FixtureRows(string root)
    {
        var remote = Path.Combine(root, "WebView");
        if (!Directory.Exists(remote)) { LastStatus="missing test remote profile"; return null; }
        var path = Directory.EnumerateFiles(remote, "History", SearchOption.AllDirectories).SingleOrDefault();
        if (path == null) { LastStatus="missing History file"; return null; }
        int open = sqlite3_open_v2(path, out var database, ReadOnly, IntPtr.Zero);
        try
        {
            if (open != Ok) { LastStatus="open "+open; return null; }
            const string sql = "SELECT count(*) FROM urls WHERE url LIKE 'http://127.0.0.1:%/a' OR url LIKE 'http://127.0.0.2:%/b'";
            int prepare=sqlite3_prepare_v2(database, sql, -1, out var statement, IntPtr.Zero);
            if (prepare!=Ok) { LastStatus="prepare "+prepare; return null; }
            try
            {
                int result=sqlite3_step(statement);
                LastStatus="step "+result;
                return result==Row ? sqlite3_column_int(statement,0) : null;
            }
            finally { sqlite3_finalize(statement); }
        }
        finally { if (database != IntPtr.Zero) sqlite3_close(database); }
    }
}
