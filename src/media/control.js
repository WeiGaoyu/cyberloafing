// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
(() => {
  "use strict";
  const bridge = window.chrome?.webview;
  if (!bridge) return;
  const held = new Map();
  const roots = new Set();
  let blocked = true;
  let epoch = -1;
  const pause = (media) => {
    if (!(media instanceof HTMLMediaElement) || media.ended || media.paused)
      return;
    const identity = [media.currentSrc, media.srcObject];
    try {
      media.pause();
      if (media.paused) held.set(media, identity);
    } catch {
      /* Native host mute remains active. */
    }
  };
  function inspect(node) {
    if (node instanceof HTMLMediaElement) pause(node);
    node.querySelectorAll?.("video,audio").forEach(pause);
    if (node.shadowRoot) watch(node.shadowRoot);
    node.querySelectorAll?.("*").forEach((el) => {
      if (el.shadowRoot) watch(el.shadowRoot);
    });
  }
  function watch(root) {
    if (roots.has(root)) return;
    roots.add(root);
    root.addEventListener("play", onPlay, true);
    root.addEventListener("playing", onPlay, true);
    observer.observe(root, { childList: true, subtree: true });
    inspect(root);
  }
  function onPlay(event) {
    if (blocked) pause(event.target);
  }
  const observer = new MutationObserver((changes) => {
    if (!blocked) return;
    for (const change of changes)
      for (const node of change.addedNodes) inspect(node);
    for (const media of held.keys())
      if (!media.isConnected || media.ended) held.delete(media);
  });
  function detach() {
    observer.disconnect();
    for (const root of roots) {
      root.removeEventListener("play", onPlay, true);
      root.removeEventListener("playing", onPlay, true);
    }
    roots.clear();
  }
  watch(document);
  bridge.addEventListener("message", ({ data }) => {
    if (
      !data ||
      data.kind !== "media" ||
      !Number.isSafeInteger(data.epoch) ||
      data.epoch < epoch
    )
      return;
    epoch = data.epoch;
    if (data.block) {
      blocked = true;
      if (!roots.has(document)) watch(document);
      else inspect(document);
      return;
    }
    if (!blocked) return;
    blocked = false;
    detach();
    const resume = Array.from(held);
    held.clear();
    if (data.resume)
      for (const [media, [src, stream]] of resume) {
        if (
          media.isConnected &&
          media.paused &&
          !media.ended &&
          media.currentSrc === src &&
          media.srcObject === stream
        ) {
          try {
            media.play()?.catch(() => {});
          } catch {
            /* Site may require a gesture. */
          }
        }
      }
  });
  bridge.postMessage("media-ready");
})();
