// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
using System.Runtime.InteropServices;
using Microsoft.Win32.SafeHandles;

namespace Cyberloafing;

internal static class WindowOrder
{
    const int ExStyle = -20, Topmost = 0x8;
    const uint NoMove = 0x2, NoSize = 0x1, NoActivate = 0x10;
    [DllImport("user32.dll", EntryPoint = "GetWindowLongW")]
    static extern int GetWindowLong(IntPtr window, int index);
    [DllImport("user32.dll")]
    static extern bool SetWindowPos(IntPtr window, IntPtr after, int x, int y, int width, int height, uint flags);

    internal static void KeepPinned(Form form, bool raise)
    {
        if (!form.Visible || form.WindowState == FormWindowState.Minimized || !form.IsHandleCreated)
            return;
        if (raise || (GetWindowLong(form.Handle, ExStyle) & Topmost) == 0)
            SetWindowPos(form.Handle, new IntPtr(-1), 0, 0, 0, 0, NoMove | NoSize | NoActivate);
    }
}

// One outstanding wake-up at a time. No process-wide timer resolution change,
// global mouse hook, or queued ticks while the UI thread is occupied.
internal sealed class PointerWakeup : WaitHandle
{
    const uint HighResolution = 2, ModifyAndSynchronize = 0x100002;
    [DllImport("kernel32.dll", EntryPoint = "CreateWaitableTimerExW")]
    static extern SafeWaitHandle CreateTimer(IntPtr attributes, IntPtr name, uint flags, uint access);
    [DllImport("kernel32.dll")]
    static extern bool SetWaitableTimer(SafeWaitHandle timer, ref long due, int period, IntPtr callback, IntPtr arg, bool resume);
    readonly RegisteredWaitHandle? registration;

    internal PointerWakeup(Control owner, Action callback)
    {
        SafeWaitHandle = CreateTimer(IntPtr.Zero, IntPtr.Zero, HighResolution, ModifyAndSynchronize);
        if (SafeWaitHandle.IsInvalid) return; // The regular forms timer remains available.
        registration = ThreadPool.RegisterWaitForSingleObject(this, (_, _) =>
        {
            try { owner.BeginInvoke(callback); }
            catch (InvalidOperationException) { /* Closing the form destroys its handle. */ }
        }, null, Timeout.Infinite, false);
    }

    internal bool Schedule(int milliseconds)
    {
        long due = -milliseconds * TimeSpan.TicksPerMillisecond;
        return registration != null && SetWaitableTimer(SafeWaitHandle, ref due, 0, IntPtr.Zero, IntPtr.Zero, false);
    }

    protected override void Dispose(bool explicitDisposing)
    {
        if (explicitDisposing) registration?.Unregister(null);
        base.Dispose(explicitDisposing);
    }
}

internal static class HotKeys
{
    [DllImport("user32.dll", SetLastError = true)] internal static extern bool RegisterHotKey(IntPtr hwnd, int id, uint modifiers, uint key);
    [DllImport("user32.dll")] internal static extern bool UnregisterHotKey(IntPtr hwnd, int id);
    internal static bool Parse(string? text, out uint modifiers, out uint key)
    {
        modifiers = 0;
        key = 0;
        if (string.IsNullOrWhiteSpace(text) || text.Length > 40)
            return false;
        foreach (var token in text.Split('+', StringSplitOptions.TrimEntries))
        {
            switch (token.ToUpperInvariant())
            {
                case "CTRL":
                    modifiers |= 2;
                    break;
                case "ALT":
                    modifiers |= 1;
                    break;
                case "SHIFT":
                    modifiers |= 4;
                    break;
                default:
                    if (key != 0 || !Enum.TryParse<Keys>(token, true, out var k) || !Enum.IsDefined(k))
                        return false;
                    if (!(k == Keys.Space || k >= Keys.A && k <= Keys.Z || k >= Keys.F1 && k <= Keys.F12 || k >= Keys.D0 && k <= Keys.D9))
                        return false;
                    key = (uint)k;
                    break;
            }
        }
        return modifiers != 0 && key != 0;
    }
}
internal sealed class Ghost : Form
{
    readonly PictureBox picture = new() { Dock = DockStyle.Fill, SizeMode = PictureBoxSizeMode.StretchImage };
    public Ghost()
    {
        FormBorderStyle = FormBorderStyle.None;
        ShowInTaskbar = false;
        StartPosition = FormStartPosition.Manual;
        BackColor = Color.FromArgb(223, 236, 239);
        Controls.Add(picture);
    }
    protected override bool ShowWithoutActivation => true;
    protected override CreateParams CreateParams
    {
        get
        {
            var cp = base.CreateParams;
            cp.ExStyle |= 0x08000000 | 0x20 | 0x80000 | 0x80;
            return cp;
        }
    }
    public void Picture(Image? image)
    {
        var previous = picture.Image;
        picture.Image = image;
        previous?.Dispose();
    }
    protected override void WndProc(ref Message m)
    {
        if (m.Msg == 0x84)
        {
            m.Result = new IntPtr(-1);
            return;
        }
        base.WndProc(ref m);
    }
}
internal sealed class RegionPicker : Form
{
    Point? anchor;
    public Rectangle Selection
    {
        get; private set;
    }
    public RegionPicker(string title, Rectangle? current)
    {
        Text = title;
        FormBorderStyle = FormBorderStyle.None;
        StartPosition = FormStartPosition.Manual;
        Bounds = SystemInformation.VirtualScreen;
        BackColor = Color.MidnightBlue;
        ForeColor = Color.White;
        Opacity = .52;
        DoubleBuffered = true;
        TopMost = true;
        Cursor = Cursors.Cross;
        KeyPreview = true;
        if (current.HasValue)
            Selection = current.Value;
        KeyDown += (_, e) => { if (e.KeyCode == Keys.Escape) DialogResult = DialogResult.Cancel; };
        MouseDown += (_, e) => { if (e.Button == MouseButtons.Left) { anchor = PointToScreen(e.Location); Capture = true; } };
        MouseMove += (_, e) => { if (anchor is not Point a) return; var p = PointToScreen(e.Location); Selection = Rectangle.FromLTRB(Math.Min(a.X, p.X), Math.Min(a.Y, p.Y), Math.Max(a.X, p.X), Math.Max(a.Y, p.Y)); Invalidate(); };
        MouseUp += (_, e) => { if (anchor != null && Selection.Width >= 12 && Selection.Height >= 12) DialogResult = DialogResult.OK; anchor = null; Capture = false; };
    }
    protected override void OnPaint(PaintEventArgs e)
    {
        base.OnPaint(e);
        var r = RectangleToClient(Selection);
        using var pen = new Pen(Color.Aquamarine, 4);
        e.Graphics.DrawRectangle(pen, r);
        var at = PointToClient(Cursor.Position);
        e.Graphics.DrawString(Text, SystemFonts.MessageBoxFont!, Brushes.White, at.X + 10, at.Y + 18);
    }
}

// The pin follows the DWM caption buttons without replacing the native resize frame or system menu.
internal sealed class CaptionPin : Form
{
    readonly Form owner;
    readonly PinButton button = new();
    readonly ToolTip tip = new();
    [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr window, int attribute, out NativeRect bounds, int bytes);
    [DllImport("user32.dll")] static extern int GetSystemMetricsForDpi(int index, uint dpi);
    [StructLayout(LayoutKind.Sequential)] struct NativeRect { public int Left, Top, Right, Bottom; }
    public CaptionPin(Form owner, Action toggle)
    {
        this.owner = owner;
        ShowInTaskbar = false;
        FormBorderStyle = FormBorderStyle.None;
        StartPosition = FormStartPosition.Manual;
        AutoScaleMode = AutoScaleMode.None;
        button.Dock = DockStyle.Fill;
        button.TabStop = false;
        button.AccessibleRole = AccessibleRole.CheckButton;
        button.Click += (_, _) => toggle();
        Controls.Add(button);
    }
    internal void Sync(bool pinned, string label)
    {
        if (IsDisposed || owner.IsDisposed || !owner.IsHandleCreated) return;
        if (!owner.Visible || owner.WindowState == FormWindowState.Minimized) { if (Visible) Hide(); return; }
        int dpi = owner.DeviceDpi;
        int left = owner.Width - GetSystemMetricsForDpi(30, (uint)dpi) * 3;
        if (DwmGetWindowAttribute(owner.Handle, 5, out var buttons, Marshal.SizeOf<NativeRect>()) == 0 &&
            buttons.Left > owner.Width / 3 && buttons.Left < owner.Width) left = buttons.Left;
        int bottom = owner.PointToScreen(Point.Empty).Y;
        int height = Math.Min(bottom - owner.Top, Math.Max(19, 25 * dpi / 96));
        if (height < 12) { Hide(); return; }
        int width = 33 * dpi / 96;
        var bounds = new Rectangle(owner.Left + left - width - Math.Max(2, dpi / 48), bottom - height, width, height);
        if (Bounds != bounds) Bounds = bounds;
        if (button.Pinned != pinned) { button.Pinned = pinned; button.Invalidate(); }
        if (button.AccessibleName != label) { button.AccessibleName = label; tip.SetToolTip(button, label); }
        if (!Visible) Show(owner);
    }
    protected override bool ShowWithoutActivation => true;
    protected override CreateParams CreateParams
    {
        get { var cp = base.CreateParams; cp.ExStyle |= 0x08000080; return cp; }
    }
    protected override void WndProc(ref Message m)
    {
        if (m.Msg == 0x21) { m.Result = (IntPtr)3; return; }
        base.WndProc(ref m);
    }
    protected override void Dispose(bool disposing) { if (disposing) tip.Dispose(); base.Dispose(disposing); }
    sealed class PinButton : Button
    {
        public bool Pinned;
        bool over;
        protected override void OnMouseEnter(EventArgs e) { base.OnMouseEnter(e); over = true; Invalidate(); }
        protected override void OnMouseLeave(EventArgs e) { base.OnMouseLeave(e); over = false; Invalidate(); }
        protected override void OnPaint(PaintEventArgs e)
        {
            var g = e.Graphics;
            bool hc = SystemInformation.HighContrast;
            var ink = hc ? SystemColors.WindowText : Pinned ? Color.FromArgb(28,91,145) : Color.FromArgb(67,79,90);
            g.Clear(hc ? SystemColors.Window : over ? Color.FromArgb(218,235,250) : Pinned ? Color.FromArgb(235,245,253) : SystemColors.Window);
            g.SmoothingMode = System.Drawing.Drawing2D.SmoothingMode.AntiAlias;
            float scale = Math.Min(Width/25f, Height/22f);
            g.TranslateTransform(Width / 2f, Height / 2f);
            g.ScaleTransform(scale, scale);
            if (!Pinned) g.RotateTransform(35);
            using var pen = new Pen(ink, 1.35f) { LineJoin = System.Drawing.Drawing2D.LineJoin.Round };
            PointF[] shape = [new(-3.7f,-5.7f),new(3.7f,-5.7f),new(2.6f,-4.3f),new(2.6f,-.5f),new(4.5f,1.8f),new(-4.5f,1.8f),new(-2.6f,-.5f),new(-2.6f,-4.3f)];
            if (Pinned) { using var fill = new SolidBrush(hc ? SystemColors.Highlight : Color.FromArgb(170,211,245)); g.FillPolygon(fill,shape); }
            g.DrawPolygon(pen,shape); g.DrawLine(pen,0,2,0,6.8f);
        }
    }
}

internal sealed class TrayMenu : ContextMenuStrip, IMessageFilter
{
    [StructLayout(LayoutKind.Sequential)]
    struct Identifier { public uint Size; public IntPtr Window; public uint Id; public Guid Guid; }
    [StructLayout(LayoutKind.Sequential)]
    struct NativeRect { public int Left, Top, Right, Bottom; }
    [DllImport("shell32.dll")] static extern int Shell_NotifyIconGetRect(ref Identifier icon, out NativeRect rect);
    Rectangle iconBounds;
    bool positioning;
    bool haveShellAnchor;
    public bool PreFilterMessage(ref Message m)
    {
        int action = (int)(m.LParam.ToInt64() & 0xffff);
        if (m.Msg == 0x800 && (action == 0x205 || action == 0x7b))
        {
            uint id = action == 0x7b ? (uint)(m.LParam.ToInt64() >> 16) : (uint)m.WParam.ToInt64();
            var icon = new Identifier { Size=(uint)Marshal.SizeOf<Identifier>(), Window=m.HWnd, Id=id };
            if (Shell_NotifyIconGetRect(ref icon, out var r) == 0 && r.Right > r.Left && r.Bottom > r.Top)
            { iconBounds = Rectangle.FromLTRB(r.Left,r.Top,r.Right,r.Bottom); haveShellAnchor=true; }
        }
        return false;
    }
    protected override void OnOpening(System.ComponentModel.CancelEventArgs e)
    {
        if (!haveShellAnchor)
        {
            var mouse = Cursor.Position;
            int radius = Math.Max(24, 26 * DeviceDpi / 96);
            iconBounds = new(mouse.X-radius,mouse.Y-radius,2*radius,2*radius);
        }
        positioning = true;
        base.OnOpening(e);
        if (e.Cancel) { positioning = false; haveShellAnchor = false; }
    }
    internal static Point Place(Rectangle icon, Size size, Rectangle screen, int gap)
    {
        // Working area excludes the taskbar. Pick the first fully visible side clear of the icon.
        var clear = Rectangle.Inflate(icon, gap, gap);
        int x = Math.Clamp(clear.Right - size.Width, screen.Left, Math.Max(screen.Left, screen.Right - size.Width));
        int y = Math.Clamp(clear.Bottom - size.Height, screen.Top, Math.Max(screen.Top, screen.Bottom - size.Height));
        Point[] positions = [new(x,clear.Top-size.Height),new(x,clear.Bottom),new(clear.Left-size.Width,y),new(clear.Right,y)];
        foreach (var pt in positions) if (screen.Contains(new Rectangle(pt,size))) return pt;
        return positions.Select(point => new Point(Math.Clamp(point.X,screen.Left,Math.Max(screen.Left,screen.Right-size.Width)),
            Math.Clamp(point.Y,screen.Top,Math.Max(screen.Top,screen.Bottom-size.Height))))
            .OrderBy(point => { var overlap=Rectangle.Intersect(new Rectangle(point,size),clear); return (long)overlap.Width*overlap.Height; }).First();
    }
    protected override void SetBoundsCore(int x, int y, int width, int height, BoundsSpecified specified)
    {
        if (positioning && width>0 && height>0)
        {
            var at = Place(iconBounds,new(width,height),Screen.FromRectangle(iconBounds).WorkingArea, Math.Max(5,6*DeviceDpi/96));
            x=at.X; y=at.Y;
        }
        base.SetBoundsCore(x,y,width,height,specified);
    }
    protected override void OnOpened(EventArgs e) { Location = Place(iconBounds,Size,Screen.FromRectangle(iconBounds).WorkingArea,Math.Max(5,6*DeviceDpi/96)); base.OnOpened(e); }
    protected override void OnClosed(ToolStripDropDownClosedEventArgs e)
    { positioning=false; haveShellAnchor=false; base.OnClosed(e); }
}
