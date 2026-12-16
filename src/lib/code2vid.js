import vm from "node:vm";
import { spawn } from "node:child_process";
import { once } from "node:events";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const FONT_5X7 = {
  " ": [0,0,0,0,0,0,0], "!": [4,4,4,4,4,0,4], '"': [10,10,10,0,0,0,0], "#": [10,10,31,10,31,10,10],
  "$": [4,15,20,14,5,30,4], "%": [24,25,2,4,8,19,3], "&": [12,18,20,8,21,18,13], "'": [4,4,8,0,0,0,0],
  "(": [2,4,8,8,8,4,2], ")": [8,4,2,2,2,4,8], "*": [0,4,21,14,21,4,0], "+": [0,4,4,31,4,4,0],
  ",": [0,0,0,0,0,4,8], "-": [0,0,0,31,0,0,0], ".": [0,0,0,0,0,12,12], "/": [1,1,2,4,8,16,16],
  "0": [14,17,19,21,25,17,14], "1": [4,12,4,4,4,4,14], "2": [14,17,1,6,8,16,31], "3": [31,1,2,6,1,17,14],
  "4": [2,6,10,18,31,2,2], "5": [31,16,30,1,1,17,14], "6": [6,8,16,30,17,17,14], "7": [31,1,2,4,8,8,8],
  "8": [14,17,17,14,17,17,14], "9": [14,17,17,15,1,2,12], ":": [0,12,12,0,12,12,0], ";": [0,12,12,0,12,4,8],
  "<": [2,4,8,16,8,4,2], "=": [0,0,31,0,31,0,0], ">": [8,4,2,1,2,4,8], "?": [14,17,1,2,4,0,4],
  "@": [14,17,23,21,23,16,14], "A": [14,17,17,31,17,17,17], "B": [30,17,17,30,17,17,30], "C": [14,17,16,16,16,17,14],
  "D": [28,18,17,17,17,18,28], "E": [31,16,16,30,16,16,31], "F": [31,16,16,30,16,16,16], "G": [14,17,16,23,17,17,15],
  "H": [17,17,17,31,17,17,17], "I": [14,4,4,4,4,4,14], "J": [7,2,2,2,2,18,12], "K": [17,18,20,24,20,18,17],
  "L": [16,16,16,16,16,16,31], "M": [17,27,21,21,17,17,17], "N": [17,25,21,19,17,17,17], "O": [14,17,17,17,17,17,14],
  "P": [30,17,17,30,16,16,16], "Q": [14,17,17,17,21,18,13], "R": [30,17,17,30,20,18,17], "S": [15,16,16,14,1,1,30],
  "T": [31,4,4,4,4,4,4], "U": [17,17,17,17,17,17,14], "V": [17,17,17,17,17,10,4], "W": [17,17,17,21,21,27,17],
  "X": [17,17,10,4,10,17,17], "Y": [17,17,10,4,4,4,4], "Z": [31,1,2,4,8,16,31], "[": [14,8,8,8,8,8,14],
  "\\": [16,16,8,4,2,1,1], "]": [14,2,2,2,2,2,14], "^": [4,10,17,0,0,0,0], "_": [0,0,0,0,0,0,31],
  "`": [8,4,2,0,0,0,0], "a": [0,0,14,1,15,17,15], "b": [16,16,22,25,17,17,30], "c": [0,0,14,17,16,17,14],
  "d": [1,1,13,19,17,17,15], "e": [0,0,14,17,31,16,14], "f": [6,9,8,28,8,8,8], "g": [0,15,17,17,15,1,14],
  "h": [16,16,22,25,17,17,17], "i": [4,0,12,4,4,4,14], "j": [2,0,6,2,2,18,12], "k": [16,16,18,20,24,20,18],
  "l": [12,4,4,4,4,4,14], "m": [0,0,26,21,21,17,17], "n": [0,0,22,25,17,17,17], "o": [0,0,14,17,17,17,14],
  "p": [0,0,30,17,17,30,16], "q": [0,0,15,17,17,15,1], "r": [0,0,22,25,16,16,16], "s": [0,0,15,16,14,1,30],
  "t": [8,8,28,8,8,9,6], "u": [0,0,17,17,17,19,13], "v": [0,0,17,17,17,10,4], "w": [0,0,17,17,21,21,10],
  "x": [0,0,17,10,4,10,17], "y": [0,0,17,17,15,1,14], "z": [0,0,31,2,4,8,31], "{": [2,4,4,8,4,4,2],
  "|": [4,4,4,4,4,4,4], "}": [8,4,4,2,4,4,8], "~": [0,0,8,21,2,0,0]
};

const NAMED_COLORS = {
  black: [0,0,0,255], white: [255,255,255,255], red: [255,0,0,255], green: [0,128,0,255],
  blue: [0,0,255,255], yellow: [255,255,0,255], cyan: [0,255,255,255], magenta: [255,0,255,255],
  orange: [255,165,0,255], purple: [128,0,128,255], pink: [255,192,203,255], gray: [128,128,128,255],
  grey: [128,128,128,255], transparent: [0,0,0,0], lime: [0,255,0,255], navy: [0,0,128,255],
  teal: [0,128,128,255], gold: [255,215,0,255], silver: [192,192,192,255]
};

function hslToRgb(h, s, l) {
  h = (((h % 360) + 360) % 360) / 360;
  s = Math.max(0, Math.min(1, s));
  l = Math.max(0, Math.min(1, l));
  if (s === 0) { const v = Math.round(l * 255); return [v, v, v]; }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const hue2rgb = (t) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  return [Math.round(hue2rgb(h + 1/3) * 255), Math.round(hue2rgb(h) * 255), Math.round(hue2rgb(h - 1/3) * 255)];
}

function parseColor(c) {
  if (typeof c !== "string") return [255, 255, 255, 255];
  const s = c.trim().toLowerCase();
  if (NAMED_COLORS[s]) return NAMED_COLORS[s];
  if (s.startsWith("#")) {
    const hex = s.slice(1);
    if (hex.length === 3) return [parseInt(hex[0]+hex[0],16), parseInt(hex[1]+hex[1],16), parseInt(hex[2]+hex[2],16), 255];
    if (hex.length === 6) return [parseInt(hex.slice(0,2),16), parseInt(hex.slice(2,4),16), parseInt(hex.slice(4,6),16), 255];
    if (hex.length === 8) return [parseInt(hex.slice(0,2),16), parseInt(hex.slice(2,4),16), parseInt(hex.slice(4,6),16), parseInt(hex.slice(6,8),16)];
  }
  const rgbM = s.match(/^rgba?\(([^)]+)\)$/);
  if (rgbM) {
    const p = rgbM[1].split(",").map(v => parseFloat(v.trim()));
    return [p[0]|0, p[1]|0, p[2]|0, p[3] !== undefined ? Math.round(p[3] * 255) : 255];
  }
  const hslM = s.match(/^hsla?\(([^)]+)\)$/);
  if (hslM) {
    const p = hslM[1].split(",").map(v => parseFloat(v.trim()));
    const [r, g, b] = hslToRgb(p[0], (p[1]||0)/100, (p[2]||0)/100);
    return [r, g, b, p[3] !== undefined ? Math.round(p[3] * 255) : 255];
  }
  return [255, 255, 255, 255];
}

class LinearGradient {
  constructor(x0, y0, x1, y1) {
    this.x0 = x0; this.y0 = y0; this.x1 = x1; this.y1 = y1;
    this.stops = [];
  }
  addColorStop(offset, color) {
    this.stops.push({ offset: Math.max(0, Math.min(1, offset)), rgba: parseColor(color) });
    this.stops.sort((a, b) => a.offset - b.offset);
  }
  sample(x, y) {
    if (!this.stops.length) return [0, 0, 0, 255];
    const dx = this.x1 - this.x0, dy = this.y1 - this.y0;
    const len2 = dx * dx + dy * dy;
    let t = len2 === 0 ? 0 : ((x - this.x0) * dx + (y - this.y0) * dy) / len2;
    t = Math.max(0, Math.min(1, t));
    if (t <= this.stops[0].offset) return this.stops[0].rgba;
    if (t >= this.stops[this.stops.length - 1].offset) return this.stops[this.stops.length - 1].rgba;
    for (let i = 0; i < this.stops.length - 1; i++) {
      const a = this.stops[i], b = this.stops[i + 1];
      if (t >= a.offset && t <= b.offset) {
        const f = b.offset === a.offset ? 0 : (t - a.offset) / (b.offset - a.offset);
        return [
          Math.round(a.rgba[0] + (b.rgba[0] - a.rgba[0]) * f),
          Math.round(a.rgba[1] + (b.rgba[1] - a.rgba[1]) * f),
          Math.round(a.rgba[2] + (b.rgba[2] - a.rgba[2]) * f),
          Math.round(a.rgba[3] + (b.rgba[3] - a.rgba[3]) * f),
        ];
      }
    }
    return this.stops[0].rgba;
  }
}

class RadialGradient {
  constructor(x0, y0, r0, x1, y1, r1) {
    this.x0 = x0; this.y0 = y0; this.r0 = r0;
    this.x1 = x1; this.y1 = y1; this.r1 = r1;
    this.stops = [];
  }
  addColorStop(offset, color) {
    this.stops.push({ offset: Math.max(0, Math.min(1, offset)), rgba: parseColor(color) });
    this.stops.sort((a, b) => a.offset - b.offset);
  }
  sample(x, y) {
    if (!this.stops.length) return [0, 0, 0, 255];
    const dist = Math.hypot(x - this.x1, y - this.y1);
    const t = Math.max(0, Math.min(1, (dist - this.r0) / Math.max(0.0001, this.r1 - this.r0)));
    if (t <= this.stops[0].offset) return this.stops[0].rgba;
    if (t >= this.stops[this.stops.length - 1].offset) return this.stops[this.stops.length - 1].rgba;
    for (let i = 0; i < this.stops.length - 1; i++) {
      const a = this.stops[i], b = this.stops[i + 1];
      if (t >= a.offset && t <= b.offset) {
        const f = b.offset === a.offset ? 0 : (t - a.offset) / (b.offset - a.offset);
        return [
          Math.round(a.rgba[0] + (b.rgba[0] - a.rgba[0]) * f),
          Math.round(a.rgba[1] + (b.rgba[1] - a.rgba[1]) * f),
          Math.round(a.rgba[2] + (b.rgba[2] - a.rgba[2]) * f),
          Math.round(a.rgba[3] + (b.rgba[3] - a.rgba[3]) * f),
        ];
      }
    }
    return this.stops[0].rgba;
  }
}

class Canvas2D {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.canvas = this;
    this.buf = Buffer.alloc(width * height * 4);
    this.u32 = new Uint32Array(this.buf.buffer, this.buf.byteOffset, width * height);
    this.resetState();
    this.stack = [];
    this.subpaths = [];
  }
  getContext(type) { return type === "2d" ? this : null; }
  measureText(text) {
    const m = String(this.font).match(/(\d+)px/);
    const px = m ? parseInt(m[1], 10) : 20;
    const scale = Math.max(1, Math.round(px / 7));
    return { width: String(text ?? "").length * 6 * scale };
  }
  resetState() {
    this.fillStyle = "#ffffff";
    this.strokeStyle = "#ffffff";
    this.lineWidth = 1;
    this.globalAlpha = 1;
    this.font = "20px sans-serif";
    this.textAlign = "left";
    this.textBaseline = "alphabetic";
    this.globalCompositeOperation = "source-over";
    this.m = [1, 0, 0, 1, 0, 0];
  }
  save() {
    this.stack.push({
      fillStyle: this.fillStyle, strokeStyle: this.strokeStyle,
      lineWidth: this.lineWidth, globalAlpha: this.globalAlpha,
      font: this.font, textAlign: this.textAlign, textBaseline: this.textBaseline, globalCompositeOperation: this.globalCompositeOperation,
      m: [...this.m]
    });
  }
  restore() { const s = this.stack.pop(); if (s) Object.assign(this, s); }
  _mul(a, b, c, d, e, f) {
    const [m0, m1, m2, m3, m4, m5] = this.m;
    this.m = [m0*a+m2*b, m1*a+m3*b, m0*c+m2*d, m1*c+m3*d, m0*e+m2*f+m4, m1*e+m3*f+m5];
  }
  translate(x, y) { this._mul(1, 0, 0, 1, x, y); }
  rotate(rad) { const c = Math.cos(rad), s = Math.sin(rad); this._mul(c, s, -s, c, 0, 0); }
  scale(sx, sy) { this._mul(sx, 0, 0, sy, 0, 0); }
  setTransform(a, b, c, d, e, f) { this.m = [a, b, c, d, e, f]; }
  resetTransform() { this.m = [1, 0, 0, 1, 0, 0]; }
  _tx(x, y) { return [this.m[0]*x + this.m[2]*y + this.m[4], this.m[1]*x + this.m[3]*y + this.m[5]]; }
  createLinearGradient(x0, y0, x1, y1) { return new LinearGradient(x0, y0, x1, y1); }
  createRadialGradient(x0, y0, r0, x1, y1, r1) { return new RadialGradient(x0, y0, r0, x1, y1, r1); }
  measureText(text) {
    const m = String(this.font).match(/(\d+)px/);
    const scale = Math.max(1, Math.round((m ? parseInt(m[1], 10) : 20) / 7));
    return { width: String(text ?? "").length * 6 * scale };
  }
  strokeText(text, x, y) { const o = this.fillStyle; this.fillStyle = this.strokeStyle; this.fillText(text, x, y); this.fillStyle = o; }
  roundRect(x, y, w, h, r = 10) {
    const rad = Math.min(Number(r) || 0, Math.abs(w) / 2, Math.abs(h) / 2);
    this.moveTo(x + rad, y); this.lineTo(x + w - rad, y); this.quadraticCurveTo(x + w, y, x + w, y + rad);
    this.lineTo(x + w, y + h - rad); this.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    this.lineTo(x + rad, y + h); this.quadraticCurveTo(x, y + h, x, y + h - rad);
    this.lineTo(x, y + rad); this.quadraticCurveTo(x, y, x + rad, y); this.closePath();
  }
  ellipse(cx, cy, rx, ry, rot = 0, start = 0, end = Math.PI * 2, ccw = false) {
    let diff = end - start;
    if (ccw && diff > 0) diff -= Math.PI * 2;
    if (!ccw && diff < 0) diff += Math.PI * 2;
    const steps = Math.max(16, Math.min(96, Math.ceil(Math.abs(diff) * Math.max(rx, ry, 10) / 4)));
    const p = this._curPath(), cr = Math.cos(rot), sr = Math.sin(rot);
    for (let i = 0; i <= steps; i++) {
      const a = start + (diff * i) / steps, lx = Math.cos(a) * rx, ly = Math.sin(a) * ry;
      p.pts.push(this._tx(cx + lx * cr - ly * sr, cy + lx * sr + ly * cr));
    }
  }
  bezierCurveTo(cp1x, cp1y, cp2x, cp2y, x, y) {
    const p = this._curPath();
    if (!p.pts.length) return;
    const [sx, sy] = p.pts[p.pts.length - 1];
    const [x1, y1] = this._tx(cp1x, cp1y), [x2, y2] = this._tx(cp2x, cp2y), [x3, y3] = this._tx(x, y);
    for (let i = 1; i <= 18; i++) {
      const t = i / 18, it = 1 - t;
      p.pts.push([it*it*it*sx + 3*it*it*t*x1 + 3*it*t*t*x2 + t*t*t*x3, it*it*it*sy + 3*it*it*t*y1 + 3*it*t*t*y2 + t*t*t*y3]);
    }
  }

  _resolvePaint(style) {
    const ga = Math.max(0, Math.min(1, this.globalAlpha));
    if (style instanceof LinearGradient || style instanceof RadialGradient) return { grad: style, ga, lighter: this.globalCompositeOperation === "lighter" };
    const rgba = parseColor(style);
    const a = (rgba[3] / 255) * ga;
    const packed = ((255 << 24) | (rgba[2] << 16) | (rgba[1] << 8) | rgba[0]) >>> 0;
    return { grad: null, r: rgba[0], g: rgba[1], b: rgba[2], a, packed, lighter: this.globalCompositeOperation === "lighter" };
  }
  _blendFast(x, y, p) {
    if (x < 0 || x >= this.width || y < 0 || y >= this.height) return;
    if (p.grad) {
      const rgba = p.grad.sample(x, y);
      const a = (rgba[3] / 255) * p.ga;
      if (a <= 0) return;
      const idx = (y * this.width + x) * 4;
      if (a >= 0.999) {
        this.buf[idx] = rgba[0]; this.buf[idx+1] = rgba[1]; this.buf[idx+2] = rgba[2]; this.buf[idx+3] = 255;
      } else {
        const inv = 1 - a;
        this.buf[idx] = (rgba[0]*a + this.buf[idx]*inv) | 0;
        this.buf[idx+1] = (rgba[1]*a + this.buf[idx+1]*inv) | 0;
        this.buf[idx+2] = (rgba[2]*a + this.buf[idx+2]*inv) | 0;
        this.buf[idx+3] = 255;
      }
      return;
    }
    if (p.a <= 0) return;
    if (p.lighter) { const idx = (y * this.width + x) * 4; this.buf[idx] = Math.min(255, this.buf[idx] + ((p.r * p.a) | 0)); this.buf[idx+1] = Math.min(255, this.buf[idx+1] + ((p.g * p.a) | 0)); this.buf[idx+2] = Math.min(255, this.buf[idx+2] + ((p.b * p.a) | 0)); this.buf[idx+3] = 255; } else if (p.a >= 0.999) {
      this.u32[y * this.width + x] = p.packed;
    } else {
      const idx = (y * this.width + x) * 4, inv = 1 - p.a;
      this.buf[idx] = (p.r*p.a + this.buf[idx]*inv) | 0;
      this.buf[idx+1] = (p.g*p.a + this.buf[idx+1]*inv) | 0;
      this.buf[idx+2] = (p.b*p.a + this.buf[idx+2]*inv) | 0;
      this.buf[idx+3] = 255;
    }
  }
  clearRect(x, y, w, h) {
    const x0 = Math.max(0, Math.floor(x)), y0 = Math.max(0, Math.floor(y));
    const x1 = Math.min(this.width, Math.ceil(x + w)), y1 = Math.min(this.height, Math.ceil(y + h));
    for (let py = y0; py < y1; py++) this.u32.fill(0xff000000, py * this.width + x0, py * this.width + x1);
  }
  background(color) {
    const p = this._resolvePaint(color);
    if (!p.grad && p.a >= 0.999) { this.u32.fill(p.packed); return; }
    const saved = this.fillStyle, savedM = [...this.m];
    this.m = [1, 0, 0, 1, 0, 0]; this.fillStyle = color;
    this.fillRect(0, 0, this.width, this.height);
    this.fillStyle = saved; this.m = savedM;
  }
  fillRect(x, y, w, h) {
    if (this.m[1] === 0 && this.m[2] === 0 && this.m[0] === 1 && this.m[3] === 1) {
      const x0 = Math.max(0, Math.floor(x + this.m[4])), y0 = Math.max(0, Math.floor(y + this.m[5]));
      const x1 = Math.min(this.width, Math.ceil(x + w + this.m[4])), y1 = Math.min(this.height, Math.ceil(y + h + this.m[5]));
      if (x0 >= x1 || y0 >= y1) return;
      const p = this._resolvePaint(this.fillStyle);
      if (!p.grad && p.a >= 0.999) {
        for (let py = y0; py < y1; py++) this.u32.fill(p.packed, py * this.width + x0, py * this.width + x1);
        return;
      }
      for (let py = y0; py < y1; py++) {
        for (let px = x0; px < x1; px++) this._blendFast(px, py, p);
      }
      return;
    }
    this.save(); this.beginPath(); this.rect(x, y, w, h); this.fill(); this.restore();
  }
  strokeRect(x, y, w, h) { this.beginPath(); this.rect(x, y, w, h); this.stroke(); }
  beginPath() { this.subpaths = []; }
  _curPath() {
    if (!this.subpaths.length) this.subpaths.push({ pts: [], closed: false });
    return this.subpaths[this.subpaths.length - 1];
  }
  moveTo(x, y) { this.subpaths.push({ pts: [this._tx(x, y)], closed: false }); }
  lineTo(x, y) { this._curPath().pts.push(this._tx(x, y)); }
  closePath() { if (this.subpaths.length) this._curPath().closed = true; }
  rect(x, y, w, h) {
    this.moveTo(x, y); this.lineTo(x + w, y); this.lineTo(x + w, y + h); this.lineTo(x, y + h); this.closePath();
  }
  arc(cx, cy, r, start, end, ccw = false) {
    let diff = end - start;
    if (ccw && diff > 0) diff -= Math.PI * 2;
    if (!ccw && diff < 0) diff += Math.PI * 2;
    const steps = Math.max(12, Math.min(96, Math.ceil(Math.abs(diff) * Math.max(r, 10) / 4)));
    const p = this._curPath();
    for (let i = 0; i <= steps; i++) {
      const a = start + (diff * i) / steps;
      p.pts.push(this._tx(cx + Math.cos(a) * r, cy + Math.sin(a) * r));
    }
  }
  quadraticCurveTo(cpx, cpy, x, y) {
    const p = this._curPath();
    if (!p.pts.length) return;
    const [sx, sy] = p.pts[p.pts.length - 1];
    const [tx1, ty1] = this._tx(cpx, cpy), [tx2, ty2] = this._tx(x, y);
    for (let i = 1; i <= 14; i++) {
      const t = i / 14, it = 1 - t;
      p.pts.push([it*it*sx + 2*it*t*tx1 + t*t*tx2, it*it*sy + 2*it*t*ty1 + t*t*ty2]);
    }
  }
  fill() {
    const paint = this._resolvePaint(this.fillStyle);
    const opaque = !paint.grad && !paint.lighter && paint.a >= 0.999;
    for (const sp of this.subpaths) {
      const pts = sp.pts;
      if (pts.length < 3) continue;
      let minY = Infinity, maxY = -Infinity;
      for (const p of pts) { if (p[1] < minY) minY = p[1]; if (p[1] > maxY) maxY = p[1]; }
      minY = Math.max(0, Math.floor(minY));
      maxY = Math.min(this.height - 1, Math.ceil(maxY));
      for (let y = minY; y <= maxY; y++) {
        const nodes = [];
        let j = pts.length - 1;
        for (let i = 0; i < pts.length; i++) {
          const yi = pts[i][1], yj = pts[j][1];
          if ((yi < y + 0.5 && yj >= y + 0.5) || (yj < y + 0.5 && yi >= y + 0.5)) {
            nodes.push(pts[i][0] + ((y + 0.5 - yi) / (yj - yi)) * (pts[j][0] - pts[i][0]));
          }
          j = i;
        }
        nodes.sort((a, b) => a - b);
        for (let i = 0; i < nodes.length - 1; i += 2) {
          const x0 = Math.max(0, Math.floor(nodes[i]));
          const x1 = Math.min(this.width - 1, Math.ceil(nodes[i + 1]));
          if (x0 <= x1) {
            if (opaque) this.u32.fill(paint.packed, y * this.width + x0, y * this.width + x1 + 1);
            else for (let x = x0; x <= x1; x++) this._blendFast(x, y, paint);
          }
        }
      }
    }
  }
  _drawThickSeg(x0, y0, x1, y1, r, paint) {
    const dx = x1 - x0, dy = y1 - y0;
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy)));
    const rad = Math.max(0.5, r), rad2 = rad * rad, ri = Math.ceil(rad);
    for (let s = 0; s <= steps; s++) {
      const cx = Math.round(x0 + (dx * s) / steps), cy = Math.round(y0 + (dy * s) / steps);
      for (let oy = -ri; oy <= ri; oy++) {
        for (let ox = -ri; ox <= ri; ox++) {
          if (ox*ox + oy*oy <= rad2) this._blendFast(cx + ox, cy + oy, paint);
        }
      }
    }
  }
  stroke() {
    const paint = this._resolvePaint(this.strokeStyle);
    const r = Math.max(0.5, this.lineWidth / 2);
    for (const sp of this.subpaths) {
      const pts = sp.pts;
      for (let i = 0; i < pts.length - 1; i++) this._drawThickSeg(pts[i][0], pts[i][1], pts[i+1][0], pts[i+1][1], r, paint);
      if (sp.closed && pts.length > 2) this._drawThickSeg(pts[pts.length-1][0], pts[pts.length-1][1], pts[0][0], pts[0][1], r, paint);
    }
  }
  fillText(text, x, y) {
    const paint = this._resolvePaint(this.fillStyle);
    const str = String(text ?? "");
    const m = String(this.font).match(/(\d+)px/);
    const px = m ? parseInt(m[1], 10) : 20;
    const scale = Math.max(1, Math.round(px / 7));
    const step = 6 * scale, totalW = str.length * step;
    let [tx, ty] = this._tx(x, y);
    if (this.textAlign === "center") tx -= totalW / 2;
    else if (this.textAlign === "right") tx -= totalW;
    if (this.textBaseline === "middle") ty -= (7 * scale) / 2;
    else if (this.textBaseline === "alphabetic" || this.textBaseline === "bottom") ty -= 7 * scale;
    for (let i = 0; i < str.length; i++) {
      const glyph = FONT_5X7[str[i]] || FONT_5X7[" "];
      for (let row = 0; row < 7; row++) {
        const bits = glyph[row];
        for (let col = 0; col < 5; col++) {
          if (bits & (1 << (4 - col))) {
            for (let sy = 0; sy < scale; sy++) {
              for (let sx = 0; sx < scale; sx++) {
                this._blendFast(Math.round(tx + i*step + col*scale + sx), Math.round(ty + row*scale + sy), paint);
              }
            }
          }
        }
      }
    }
  }
}

function stripCodeFences(raw) {
  return String(raw || "")
    .trim()
    .replace(/^```(?:js|javascript)?\s*\n?/i, "")
    .replace(/\n?```\s*$/i, "")
    .trim();
}

/**
 * PERINGATAN KEAMANAN: node:vm BUKAN security boundary (dokumen resmi Node.js).
 * Kode yang dieksekusi via vm.runInContext dapat melarikan diri dari sandbox
 * melalui prototype chain. Sandbox di-hardening maksimal (Object.create(null)
 * untuk menghilangkan prototype chain, nested objects di-freeze), tapi tetap
 * dianggap berisiko untuk input tidak terpercaya. Batasi ukuran kode dan
 * jangan expose endpoint ini tanpa autentikasi yang ketat.
 */
const MAX_CODE_LEN = 10 * 1024; // 10 KB

export async function codeToVideo(rawCode) {
  if (!rawCode || rawCode.length > MAX_CODE_LEN) {
    throw new Error(`Kode terlalu panjang (maks ${MAX_CODE_LEN / 1024} KB)`);
  }
  const userCode = stripCodeFences(rawCode);
  if (!userCode || userCode.length > MAX_CODE_LEN) {
    throw new Error(`Kode terlalu panjang (maks ${MAX_CODE_LEN / 1024} KB)`);
  }
  const preCanvas = new Canvas2D(480, 480);
  // Object.create(null) menghilangkan prototype chain, mencegah escape via
  // __proto__ / constructor / prototype.
  const sandbox = Object.create(null);
  sandbox.Math = Math;
  sandbox.Date = Date;
  sandbox.JSON = JSON;
  sandbox.Array = Array;
  sandbox.Object = Object;
  sandbox.Number = Number;
  sandbox.String = String;
  sandbox.Boolean = Boolean;
  sandbox.RegExp = RegExp;
  sandbox.width = 480;
  sandbox.height = 480;
  sandbox.fps = 20;
  sandbox.duration = 3;
  sandbox.PI = Math.PI;
  sandbox.TWO_PI = Math.PI * 2;
  sandbox.sin = Math.sin;
  sandbox.cos = Math.cos;
  sandbox.abs = Math.abs;
  sandbox.min = Math.min;
  sandbox.max = Math.max;
  sandbox.console = Object.freeze({ log: () => {}, warn: () => {}, error: () => {} });
  sandbox.setTimeout = () => 0;
  sandbox.clearTimeout = () => {};
  sandbox.requestAnimationFrame = () => 0;
  sandbox.canvas = preCanvas;
  sandbox.ctx = preCanvas;
  sandbox.document = Object.freeze({
    createElement: () => preCanvas,
    querySelector: () => preCanvas,
    body: Object.freeze({ style: {}, appendChild: () => {} }),
    documentElement: Object.freeze({ style: {}, appendChild: () => {} }),
  });
  const ctxVm = vm.createContext(sandbox);
  vm.runInContext(userCode, ctxVm, { timeout: 2000 });

  const W = (Math.max(128, Math.min(800, Number(sandbox.width) || 480))) & ~1;
  const H = (Math.max(128, Math.min(800, Number(sandbox.height) || 480))) & ~1;
  const FPS = Math.max(10, Math.min(30, Number(sandbox.fps) || 20));
  const DUR = Math.max(1, Math.min(8, Number(sandbox.duration) || 3));
  const totalFrames = Math.min(180, Math.round(FPS * DUR));

  const canvas = new Canvas2D(W, H);
  sandbox.ctx = canvas;
  sandbox.canvas = canvas;
  sandbox.document = { createElement: () => canvas, querySelector: () => canvas, body: { style: {}, appendChild: () => {} }, documentElement: { style: {}, appendChild: () => {} } };

  if (typeof sandbox.setup === "function") {
    vm.runInContext("setup(ctx, canvas)", ctxVm, { timeout: 1000 });
  }
  const drawFn = typeof sandbox.draw === "function" ? "draw"
    : (typeof sandbox.render === "function" ? "render"
    : (typeof sandbox.animate === "function" ? "animate" : null));

  const tmpOut = path.join(os.tmpdir(), `jsrender_${Date.now()}.mp4`);
  const ff = spawn("ffmpeg", [
    "-y", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${W}x${H}`, "-r", String(FPS),
    "-i", "pipe:0", "-c:v", "libx264", "-preset", "ultrafast", "-crf", "24",
    "-pix_fmt", "yuv420p", "-movflags", "+faststart", tmpOut
  ], { stdio: ["pipe", "ignore", "pipe"] });

  let stderr = "";
  ff.stderr.on("data", (d) => { stderr += d.toString(); });
  const donePromise = new Promise((resolve, reject) => {
    ff.on("error", reject);
    ff.on("close", (c) => c === 0 ? resolve() : reject(new Error(`ffmpeg exit ${c}: ${stderr.slice(-250)}`)));
  });

  try {
    for (let f = 0; f < totalFrames; f++) {
      canvas.resetState();
      sandbox.frame = f;
      sandbox.totalFrames = totalFrames;
      sandbox.t = totalFrames > 1 ? f / (totalFrames - 1) : 0;
      if (drawFn) {
        vm.runInContext(`${drawFn}(ctx, t, frame, ${FPS}, ${W}, ${H})`, ctxVm, { timeout: 500 });
      } else {
        vm.runInContext(userCode, ctxVm, { timeout: 500 });
      }
      if (!ff.stdin.write(canvas.buf)) await once(ff.stdin, "drain");
      await new Promise((r) => setImmediate(r));
    }
    ff.stdin.end();
    await donePromise;
  } catch (err) {
    ff.kill();
    await fs.unlink(tmpOut).catch(() => {});
    throw err;
  }

  const buffer = await fs.readFile(tmpOut);
  await fs.unlink(tmpOut).catch(() => {});
  return { buffer, width: W, height: H, fps: FPS, duration: DUR };
}
