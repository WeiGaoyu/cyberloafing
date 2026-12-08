// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
using System;
using System.Runtime.InteropServices;
using System.Runtime.InteropServices.ComTypes;
using System.Text;

namespace Cyberloafing.Setup {
    public static class Shortcut {
        [ComImport, Guid("00021401-0000-0000-C000-000000000046")]
        class ShellLink {}
        [ComImport, Guid("000214F9-0000-0000-C000-000000000046"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
        interface IShellLinkW {
            void GetPath([Out,MarshalAs(UnmanagedType.LPWStr)] StringBuilder file,int size,IntPtr findData,uint flags);
        }
        [DllImport("kernel32.dll",CharSet=CharSet.Unicode,SetLastError=true)]
        static extern uint GetLongPathName(string path,StringBuilder result,uint size);
        public static string Target(string file) {
            object link=new ShellLink();
            try {
                ((IPersistFile)link).Load(file,0);
                var value=new StringBuilder(32768);
                ((IShellLinkW)link).GetPath(value,value.Capacity,IntPtr.Zero,4);
                var target=value.ToString();
                var full=new StringBuilder(32768);
                return GetLongPathName(target,full,(uint)full.Capacity)>0?full.ToString():target;
            } finally { Marshal.FinalReleaseComObject(link); }
        }
    }
}
