// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
const test = require("node:test"),
  assert = require("node:assert/strict"),
  vm = require("node:vm"),
  fs = require("node:fs"),
  path = require("node:path");
const script = fs.readFileSync(
  path.join(__dirname, "../../src/media/control.js"),
  "utf8",
);
function fixture() {
  class Media {
    constructor(paused = false) {
      this.paused = paused;
      this.ended = false;
      this.isConnected = true;
      this.currentSrc = "test";
      this.srcObject = null;
      this.muted = true;
      this.currentTime = 23;
    }
    pause() {
      this.paused = true;
    }
    play() {
      this.paused = false;
      return Promise.resolve();
    }
  }
  const media = [],
    listeners = new Map(),
    msgs = [];
  const document = {
    querySelectorAll: (s) => (s === "*" ? [] : media),
    addEventListener: (e, fn) => listeners.set(e, fn),
    removeEventListener: (e) => listeners.delete(e),
  };
  let onMessage, observe;
  vm.runInNewContext(script, {
    window: {
      chrome: {
        webview: {
          addEventListener: (t, f) => (onMessage = f),
          postMessage: (m) => msgs.push(m),
        },
      },
    },
    document,
    HTMLMediaElement: Media,
    MutationObserver: class {
      constructor(fn) {
        observe = fn;
      }
      observe() {}
      disconnect() {}
    },
  });
  return {
    Media,
    media,
    ready: msgs,
    send: (epoch, block, resume = true) =>
      onMessage({ data: { kind: "media", epoch, block, resume } }),
    insert: (m) => {
      media.push(m);
      observe([{ addedNodes: [m] }]);
    },
    play: (m) => listeners.get("play")?.({ target: m }),
  };
}
test("resume only media that the app paused, keeping element mute and position", () => {
  const f = fixture(),
    a = new f.Media(),
    b = new f.Media(true);
  f.media.push(a, b);
  assert.deepEqual(f.ready, ["media-ready"]);
  f.send(1, true);
  f.send(1, true);
  assert.equal(a.paused, true);
  f.send(2, false);
  assert.equal(a.paused, false);
  assert.equal(b.paused, true);
  assert.equal(a.muted, true);
  assert.equal(a.currentTime, 23);
});
test("new autoplay and fresh frames honor hide, while stale generations and detached elements cannot play", () => {
  const f = fixture();
  f.send(2, true);
  const a = new f.Media(),
    b = new f.Media(),
    c = new f.Media(),
    d = new f.Media();
  [a, b, c, d].forEach((m) => f.insert(m));
  a.isConnected = false;
  b.ended = true;
  c.currentSrc = "another-episode";
  f.send(1, false);
  assert.equal(d.paused, true);
  f.send(3, false);
  assert.deepEqual(
    [a, b, c, d].map((x) => x.paused),
    [true, true, true, false],
  );
});
test("manual resume and failed pause do not claim playback; independent document state", () => {
  const f = fixture(),
    g = fixture(),
    a = new f.Media(),
    b = new g.Media();
  f.media.push(a);
  g.media.push(b);
  f.send(1, true);
  g.send(1, false);
  assert.equal(b.paused, false);
  f.send(2, false, false);
  assert.equal(a.paused, true);
  a.paused = false;
  a.pause = () => {
    throw Error("site rejected pause");
  };
  let attempted = false;
  a.play = () => {
    attempted = true;
  };
  f.send(3, true);
  f.send(4, false);
  assert.equal(attempted, false);
});
