"use strict";

const TOOL_DEFINITIONS = [
  {
    name: "ps_ping",
    description: "Check live connection to Adobe Photoshop and return version and document count.",
    inputSchema: { type: "object", properties: {}, required: [] }
  },
  {
    name: "ps_health_check",
    description: "Inspect Photoshop health, version, active document status, and open document names.",
    inputSchema: { type: "object", properties: {}, required: [] }
  },
  {
    name: "get_document_info",
    description: "Get active Photoshop document dimensions, resolution, mode, path, and top-level layers.",
    inputSchema: { type: "object", properties: {}, required: [] }
  },
  {
    name: "list_layers",
    description: "List all layers and layer groups recursively in the active Photoshop document.",
    inputSchema: { type: "object", properties: {}, required: [] }
  },
  {
    name: "create_document",
    description: "Create a new Photoshop document.",
    inputSchema: {
      type: "object",
      properties: {
        name: { type: "string", description: "Document name" },
        width: { type: "number", description: "Width in pixels (e.g. 1080)" },
        height: { type: "number", description: "Height in pixels (e.g. 1920)" },
        resolution: { type: "number", description: "Resolution DPI (default 72)" }
      },
      required: ["width", "height"]
    }
  },
  {
    name: "add_text_layer",
    description: "Add a styled text layer in the active Photoshop document.",
    inputSchema: {
      type: "object",
      properties: {
        text: { type: "string" },
        layer_name: { type: "string" },
        font: { type: "string", description: "PostScript font name (e.g. Baloo2-ExtraBold, Arial-BoldMT)" },
        size: { type: "number", description: "Font size in pt/px" },
        color_hex: { type: "string", description: "Hex fill color e.g. #FFFFFF" },
        x: { type: "number", description: "Horizontal anchor in pixels" },
        y: { type: "number", description: "Vertical anchor in pixels" },
        justification: { type: "string", enum: ["LEFT", "CENTER", "RIGHT"] }
      },
      required: ["text"]
    }
  },
  {
    name: "set_layer_transform",
    description: "Translate, resize, reorder, show/hide, or adjust opacity/blend mode of a named layer.",
    inputSchema: {
      type: "object",
      properties: {
        layer_name: { type: "string" },
        dx: { type: "number", description: "Horizontal pixel delta" },
        dy: { type: "number", description: "Vertical pixel delta" },
        scale_x: { type: "number", description: "Percent X scale (100 = unchanged)" },
        scale_y: { type: "number", description: "Percent Y scale (100 = unchanged)" },
        opacity: { type: "number", description: "0 to 100" },
        visible: { type: "boolean" }
      },
      required: ["layer_name"]
    }
  },
  {
    name: "export_document",
    description: "Export the active Photoshop document to PNG or JPEG.",
    inputSchema: {
      type: "object",
      properties: {
        output_path: { type: "string", description: "Absolute output file path (.png or .jpg)" },
        format: { type: "string", enum: ["PNG", "JPEG"] },
        quality: { type: "number", description: "JPEG quality 1-100 (default 95)" }
      },
      required: ["output_path"]
    }
  },
  {
    name: "save_document",
    description: "Save the active Photoshop document (or Save As PSD to destination_path).",
    inputSchema: {
      type: "object",
      properties: {
        destination_path: { type: "string", description: "Optional PSD path to Save As" }
      },
      required: []
    }
  },
  {
    name: "execute_extendscript",
    description: "Execute raw ExtendScript (.jsx) directly in Adobe Photoshop and return the result.",
    inputSchema: {
      type: "object",
      properties: {
        script: { type: "string", description: "ExtendScript code (may use `return ...;`)" }
      },
      required: ["script"]
    }
  }
];

function esc(str) {
  return JSON.stringify(String(str));
}

async function executeToolCall(bridge, toolName, args) {
  switch (toolName) {
    case "ps_ping":
      return bridge.runExtendScript(`
        return { pong: true, app: app.name, version: app.version, documents: app.documents.length };
      `);

    case "ps_health_check":
      return bridge.runExtendScript(`
        var docs = [];
        for (var i = 0; i < app.documents.length; i++) docs.push(app.documents[i].name);
        return { healthy: true, app: app.name, version: app.version, openDocuments: docs, activeDocument: app.documents.length ? app.activeDocument.name : null };
      `);

    case "get_document_info":
      return bridge.runExtendScript(`
        if (!app.documents.length) throw new Error("No active document in Photoshop.");
        var d = app.activeDocument;
        var layers = [];
        for (var i = 0; i < d.layers.length; i++) {
          var l = d.layers[i];
          layers.push({ name: l.name, type: l.typename, visible: l.visible, opacity: l.opacity });
        }
        var full = null;
        try { full = d.fullName.fsName; } catch (_) {}
        return { name: d.name, path: full, width: d.width.as("px"), height: d.height.as("px"), resolution: d.resolution, mode: String(d.mode), layers: layers };
      `);

    case "list_layers":
      return bridge.runExtendScript(`
        if (!app.documents.length) throw new Error("No active document in Photoshop.");
        function walk(col) {
          var arr = [];
          for (var i = 0; i < col.length; i++) {
            var l = col[i];
            var item = {
              name: l.name,
              typename: l.typename,
              visible: l.visible,
              opacity: l.opacity,
              kind: l.typename === "ArtLayer" ? String(l.kind) : "LayerSet",
              bounds: [l.bounds[0].as("px"), l.bounds[1].as("px"), l.bounds[2].as("px"), l.bounds[3].as("px")]
            };
            if (l.typename === "LayerSet") item.children = walk(l.layers);
            arr.push(item);
          }
          return arr;
        }
        return { document: app.activeDocument.name, layers: walk(app.activeDocument.layers) };
      `);

    case "create_document":
      return bridge.runExtendScript(`
        var u = app.preferences.rulerUnits;
        app.preferences.rulerUnits = Units.PIXELS;
        var doc = app.documents.add(${Number(args.width)}, ${Number(args.height)}, ${Number(args.resolution || 72)}, ${esc(args.name || "Untitled")}, NewDocumentMode.RGB, DocumentFill.TRANSPARENT);
        app.preferences.rulerUnits = u;
        return { created: doc.name, width: doc.width.as("px"), height: doc.height.as("px") };
      `);

    case "add_text_layer":
      return bridge.runExtendScript(`
        if (!app.documents.length) throw new Error("No active document in Photoshop.");
        var u = app.preferences.rulerUnits;
        app.preferences.rulerUnits = Units.PIXELS;
        var d = app.activeDocument;
        var l = d.artLayers.add();
        l.kind = LayerKind.TEXT;
        if (${Boolean(args.layer_name)}) l.name = ${esc(args.layer_name || "")};
        var ti = l.textItem;
        ti.contents = ${esc(args.text)};
        ${args.font ? `ti.font = ${esc(args.font)};` : ""}
        ${args.size ? `ti.size = new UnitValue(${Number(args.size)}, "px");` : ""}
        ${args.color_hex ? `var c = new SolidColor(); c.rgb.hexValue = ${esc(String(args.color_hex).replace("#", ""))}; ti.color = c;` : ""}
        ${args.justification ? `ti.justification = Justification.${args.justification};` : ""}
        ti.position = [new UnitValue(${Number(args.x !== undefined ? args.x : 100)}, "px"), new UnitValue(${Number(args.y !== undefined ? args.y : 200)}, "px")];
        app.preferences.rulerUnits = u;
        return { name: l.name, text: ti.contents };
      `);

    case "set_layer_transform":
      return bridge.runExtendScript(`
        if (!app.documents.length) throw new Error("No active document in Photoshop.");
        var u = app.preferences.rulerUnits;
        app.preferences.rulerUnits = Units.PIXELS;
        var l = app.activeDocument.layers.getByName(${esc(args.layer_name)});
        ${args.visible !== undefined ? `l.visible = ${Boolean(args.visible)};` : ""}
        ${args.opacity !== undefined ? `l.opacity = ${Number(args.opacity)};` : ""}
        ${(args.scale_x !== undefined || args.scale_y !== undefined) ? `l.resize(${Number(args.scale_x || 100)}, ${Number(args.scale_y || args.scale_x || 100)}, AnchorPosition.MIDDLECENTER);` : ""}
        ${(args.dx !== undefined || args.dy !== undefined) ? `l.translate(${Number(args.dx || 0)}, ${Number(args.dy || 0)});` : ""}
        app.preferences.rulerUnits = u;
        return { name: l.name, visible: l.visible, opacity: l.opacity };
      `);

    case "export_document":
      return bridge.runExtendScript(`
        if (!app.documents.length) throw new Error("No active document in Photoshop.");
        var d = app.activeDocument;
        var f = new File(${esc(args.output_path)});
        if (!f.parent.exists) f.parent.create();
        var fmt = ${esc((args.format || (String(args.output_path).toLowerCase().endsWith(".jpg") || String(args.output_path).toLowerCase().endsWith(".jpeg") ? "JPEG" : "PNG")))};
        var opts = new ExportOptionsSaveForWeb();
        if (fmt === "JPEG") {
          opts.format = SaveDocumentType.JPEG;
          opts.quality = ${Number(args.quality || 95)};
        } else {
          opts.format = SaveDocumentType.PNG;
          opts.PNG8 = false;
        }
        d.exportDocument(f, ExportType.SAVEFORWEB, opts);
        return { exported: f.fsName, format: fmt };
      `);

    case "save_document":
      return bridge.runExtendScript(`
        if (!app.documents.length) throw new Error("No active document in Photoshop.");
        var d = app.activeDocument;
        ${args.destination_path ? `
          var f = new File(${esc(args.destination_path)});
          if (!f.parent.exists) f.parent.create();
          var opts = new PhotoshopSaveOptions();
          opts.layers = true;
          d.saveAs(f, opts, true, Extension.LOWERCASE);
          return { savedAs: f.fsName };
        ` : `
          d.save();
          return { saved: d.name };
        `}
      `);

    case "execute_extendscript":
      return bridge.runExtendScript(`
        var __userFn = function() {
          ${args.script}
        };
        return __userFn();
      `);

    default:
      throw new Error(`Unknown Photoshop MCP tool: ${toolName}`);
  }
}

module.exports = { TOOL_DEFINITIONS, executeToolCall };
