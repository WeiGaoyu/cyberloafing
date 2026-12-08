// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
using System.Runtime.InteropServices;

namespace Cyberloafing;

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
