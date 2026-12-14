// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
namespace Cyberloafing;

internal enum Surface
{
    Content, Waiting, Hidden, Ghost, Cover, Locked, Manual
}
internal sealed class WindowState
{
    public Surface Current { get; private set; } = Surface.Content;
    public bool Paused
    {
        get; set;
    }
    public bool Protected
    {
        get; set;
    }
    public bool InSession { get; set; } = true;
    public bool Armed
    {
        get; set;
    }
    bool mustLeave;
    long since;
    public int Remaining(long now, int delay) => (int)Math.Clamp(delay - (now - since), 1, Math.Max(1, delay));
    public void Show()
    {
        Current = Surface.Content;
        mustLeave = false;
        since = 0;
    }
    public void Lock(bool automatic = false)
    {
        Current = automatic ? Surface.Cover : Surface.Locked;
        since = 0;
    }
    public void HideNow()
    {
        Current = Surface.Manual;
        mustLeave = true;
        since = 0;
    }
    public void Tick(long now, bool inWindow, bool inTrigger, Preferences p)
    {
        if (!InSession || Protected || Paused || !Armed)
        {
            if (Current == Surface.Waiting)
                Show();
            return;
        }
        if (Current == Surface.Manual)
        {
            if (mustLeave)
            {
                if (!inTrigger)
                    mustLeave = false;
                return;
            }
            if (inTrigger)
                Show();
            return;
        }
        if (Current is Surface.Locked or Surface.Cover)
            return;
        if (Current is Surface.Hidden or Surface.Ghost)
        {
            if (inTrigger)
                Show();
            return;
        }
        if (p.AlwaysVisible || inWindow || inTrigger)
        {
            Show();
            return;
        }
        if (Current == Surface.Content)
        {
            Current = Surface.Waiting;
            since = now;
        }
        if (now - since < p.Delay)
            return;
        Current = p.HiddenMode switch
        {
            "opacity" when p.HiddenOpacity > 0 => Surface.Ghost,
            "workbench" or "edit" => Surface.Cover,
            _ => Surface.Hidden
        };
    }
}
