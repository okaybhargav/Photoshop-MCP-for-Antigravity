"use strict";

const { spawn } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");

/**
 * Windows COM ExtendScript bridge for live Adobe Photoshop instances.
 * Executes JSX files inside the running Photoshop session via PowerShell COM.
 */
class PhotoshopBridge {
  constructor(options = {}) {
    this.timeoutMs = options.timeoutMs || 60000;
  }

  async runExtendScript(jsxCode) {
    const tmpDir = os.tmpdir();
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const jsxPath = path.join(tmpDir, `ps_mcp_${id}.jsx`);
    const ps1Path = path.join(tmpDir, `ps_mcp_${id}.ps1`);

    const wrappedJsx = `
(function () {
  function __toJson(v) {
    if (v === null) return "null";
    var t = typeof v;
    if (t === "undefined") return "null";
    if (t === "number") return isFinite(v) ? String(v) : "null";
    if (t === "boolean") return v ? "true" : "false";
    if (t === "string") {
      return '"' + v.replace(/\\\\/g, "\\\\\\\\").replace(/"/g, '\\\\"').replace(/\\r/g, "\\\\r").replace(/\\n/g, "\\\\n").replace(/\\t/g, "\\\\t") + '"';
    }
    if (v instanceof Array) {
      var a = [];
      for (var i = 0; i < v.length; i++) a.push(__toJson(v[i]));
      return "[" + a.join(",") + "]";
    }
    if (t === "object") {
      var p = [];
      for (var k in v) {
        if (v.hasOwnProperty && !v.hasOwnProperty(k)) continue;
        try { p.push(__toJson(String(k)) + ":" + __toJson(v[k])); } catch (_) {}
      }
      return "{" + p.join(",") + "}";
    }
    return __toJson(String(v));
  }

  var __origDialogs = app.displayDialogs;
  app.displayDialogs = DialogModes.NO;
  try {
    var __res = (function () {
${jsxCode}
    })();
    if (typeof __res === "undefined") __res = null;
    return '{"ok":true,"result":' + __toJson(__res) + '}';
  } catch (err) {
    var msg = (err && err.message) ? err.message : String(err);
    var line = (err && err.line) ? err.line : null;
    return '{"ok":false,"error":' + __toJson(msg) + ',"line":' + (line === null ? 'null' : line) + '}';
  } finally {
    app.displayDialogs = __origDialogs;
  }
})();
`;

    // Write UTF-8 with BOM so Photoshop ExtendScript reads Devanagari & Unicode cleanly
    fs.writeFileSync(jsxPath, "\uFEFF" + wrappedJsx, "utf8");

    const ps1 = `
$ErrorActionPreference = "Stop"
try {
  $ps = [Runtime.InteropServices.Marshal]::GetActiveObject("Photoshop.Application")
} catch {
  $ps = New-Object -ComObject Photoshop.Application
}
$out = $ps.DoJavaScriptFile("${jsxPath.replace(/\\/g, "\\\\")}")
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
Write-Output $out
`;
    fs.writeFileSync(ps1Path, "\uFEFF" + ps1, "utf8");

    return new Promise((resolve, reject) => {
      const child = spawn(
        "powershell.exe",
        ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", ps1Path],
        { windowsHide: true }
      );

      let stdout = "";
      let stderr = "";
      const timer = setTimeout(() => {
        try { child.kill(); } catch (_) {}
        reject(new Error(`Photoshop ExtendScript timed out after ${this.timeoutMs}ms`));
      }, this.timeoutMs);

      child.stdout.on("data", (d) => { stdout += d.toString("utf8"); });
      child.stderr.on("data", (d) => { stderr += d.toString("utf8"); });

      child.on("close", (code) => {
        clearTimeout(timer);
        try { fs.unlinkSync(jsxPath); } catch (_) {}
        try { fs.unlinkSync(ps1Path); } catch (_) {}

        if (code !== 0 && !stdout.trim()) {
          return reject(new Error(stderr.trim() || `PowerShell exited with code ${code}`));
        }
        const trimmed = stdout.trim();
        try {
          const parsed = JSON.parse(trimmed);
          if (!parsed.ok) {
            const err = new Error(parsed.error || "ExtendScript error");
            err.details = { line: parsed.line };
            return reject(err);
          }
          resolve(parsed.result);
        } catch (_) {
          resolve(trimmed);
        }
      });
    });
  }
}

module.exports = { PhotoshopBridge };
