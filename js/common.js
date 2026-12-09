(function (global) {
  "use strict";

  var SVG_NS = "http://www.w3.org/2000/svg";

  function isStrictInt(token) {
    return /^-?\d+$/.test(token);
  }

  /**
   * Parse edge-list graph input:
   * Line 1: n m s
   * Next m lines: u v (unweighted) or u v w (weighted)
   */
  function parseGraphInput(text, options) {
    var weighted = Boolean(options && options.weighted);
    var directed = Boolean(options && options.directed);

    var rawLines = String(text || "")
      .split(/\r?\n/)
      .map(function (line) {
        return line.trim();
      })
      .filter(function (line) {
        return line.length > 0;
      });

    if (rawLines.length === 0) {
      return { error: "Vui lòng nhập dữ liệu đồ thị (dòng đầu: n m s)." };
    }

    var headerParts = rawLines[0].split(/\s+/);
    if (headerParts.length !== 3 || !headerParts.every(isStrictInt)) {
      return { error: "Dòng đầu tiên phải gồm đúng 3 số nguyên: n m s." };
    }

    var n = parseInt(headerParts[0], 10);
    var m = parseInt(headerParts[1], 10);
    var s = parseInt(headerParts[2], 10);

    if (n < 1 || n > 20) {
      return { error: "Số đỉnh n phải nằm trong khoảng từ 1 đến 20 để hiển thị rõ nét." };
    }
    if (m < 0) {
      return { error: "Số cạnh m không thể nhỏ hơn 0." };
    }
    if (s < 1 || s > n) {
      return { error: "Đỉnh bắt đầu s phải nằm trong khoảng từ 1 đến " + n + "." };
    }

    if (rawLines.length - 1 !== m) {
      return {
        error:
          "Số dòng cạnh thực tế (" +
          (rawLines.length - 1) +
          ") không khớp với m = " +
          m +
          "."
      };
    }

    var adj = [];
    for (var i = 0; i <= n; i++) {
      adj.push([]);
    }
    var edges = [];

    for (var lineIdx = 1; lineIdx <= m; lineIdx++) {
      var parts = rawLines[lineIdx].split(/\s+/);
      var expectedCols = weighted ? 3 : 2;
      if (parts.length !== expectedCols) {
        return {
          error:
            "Dòng cạnh thứ " +
            lineIdx +
            " phải có đúng " +
            expectedCols +
            " giá trị (" +
            (weighted ? "u v w" : "u v") +
            ")."
        };
      }

      if (!isStrictInt(parts[0]) || !isStrictInt(parts[1])) {
        return {
          error: "Đỉnh u, v ở dòng cạnh thứ " + lineIdx + " phải là số nguyên."
        };
      }

      var u = parseInt(parts[0], 10);
      var v = parseInt(parts[1], 10);
      if (u < 1 || u > n || v < 1 || v > n) {
        return {
          error:
            "Đỉnh ở dòng cạnh thứ " +
            lineIdx +
            " (" +
            u +
            ", " +
            v +
            ") phải nằm trong [1, " +
            n +
            "]."
        };
      }

      var w = 1;
      if (weighted) {
        w = Number(parts[2]);
        if (!Number.isFinite(w)) {
          return {
            error: "Trọng số w ở dòng cạnh thứ " + lineIdx + " không hợp lệ."
          };
        }
        if (w < 0) {
          return {
            error:
              "Thuật toán Dijkstra không hỗ trợ trọng số âm (w = " +
              w +
              " ở cạnh " +
              u +
              "-" +
              v +
              ")."
          };
        }
      }

      edges.push({ u: u, v: v, w: w });
      if (weighted) {
        adj[u].push({ v: v, w: w });
        if (!directed && u !== v) {
          adj[v].push({ v: u, w: w });
        }
      } else {
        adj[u].push(v);
        if (!directed && u !== v) {
          adj[v].push(u);
        }
      }
    }

    return {
      n: n,
      m: m,
      s: s,
      directed: directed,
      weighted: weighted,
      adj: adj,
      edges: edges
    };
  }

  function createSvgEl(tag, attrs) {
    var el = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        el.setAttribute(k, String(attrs[k]));
      });
    }
    return el;
  }

  function computeNodePositions(n) {
    var cx = 300;
    var cy = 180;
    var r = n <= 4 ? 115 : n <= 8 ? 132 : 138;
    var pos = {};
    if (n === 1) {
      pos[1] = { x: cx, y: cy };
      return pos;
    }
    for (var i = 1; i <= n; i++) {
      var angle = -Math.PI / 2 + ((2 * Math.PI) / n) * (i - 1);
      pos[i] = {
        x: cx + r * Math.cos(angle),
        y: cy + r * Math.sin(angle)
      };
    }
    return pos;
  }

  function edgeMatches(edge, a, b, directed) {
    if (directed) {
      return edge.u === a && edge.v === b;
    }
    return (edge.u === a && edge.v === b) || (edge.u === b && edge.v === a);
  }

  /**
   * Render graph inside an SVG element with viewBox="0 0 600 360".
   */
  function renderGraphSVG(svgEl, config) {
    if (!svgEl) return;
    while (svgEl.firstChild) {
      svgEl.removeChild(svgEl.firstChild);
    }

    var n = config.n;
    var edges = config.edges || [];
    var directed = Boolean(config.directed);
    var weighted = Boolean(config.weighted);
    var nodeStates = config.nodeStates || {};
    var activeEdge = config.activeEdge || null; // { u, v, kind: 'inspect'|'accept'|'skip' }
    var treeEdges = config.treeEdges || []; // [{ u, v }]
    var nodeBadges = config.nodeBadges || {};

    var nodeRadius = n > 12 ? 18 : 22;
    var positions = computeNodePositions(n);

    // Arrowhead markers
    var defs = createSvgEl("defs");
    var markerSpecs = [
      { id: "arrow-default", color: "#94a3b8" },
      { id: "arrow-tree", color: "#10b981" },
      { id: "arrow-inspect", color: "#f59e0b" },
      { id: "arrow-accept", color: "#16a34a" },
      { id: "arrow-skip", color: "#ef4444" }
    ];
    markerSpecs.forEach(function (spec) {
      var marker = createSvgEl("marker", {
        id: spec.id,
        viewBox: "0 0 10 10",
        refX: 9,
        refY: 5,
        markerWidth: 6.5,
        markerHeight: 6.5,
        orient: "auto-start-reverse"
      });
      marker.appendChild(
        createSvgEl("path", {
          d: "M 0 1.5 L 10 5 L 0 8.5 z",
          fill: spec.color
        })
      );
      defs.appendChild(marker);
    });
    svgEl.appendChild(defs);

    // Track pair multiplicity to curve opposite/parallel edges cleanly
    var edgeCounts = {};
    edges.forEach(function (e) {
      var key = e.u < e.v ? e.u + "-" + e.v : e.v + "-" + e.u;
      edgeCounts[key] = (edgeCounts[key] || 0) + 1;
    });
    var seenPairIndex = {};

    var edgesGroup = createSvgEl("g");
    var weightsGroup = createSvgEl("g");

    edges.forEach(function (e) {
      var p1 = positions[e.u];
      var p2 = positions[e.v];
      if (!p1 || !p2) return;

      var cls = "svg-edge";
      var markerId = "arrow-default";

      var isTree = treeEdges.some(function (te) {
        return edgeMatches(e, te.u, te.v, directed);
      });
      if (isTree) {
        cls += " tree-edge";
        markerId = "arrow-tree";
      }

      if (activeEdge && edgeMatches(e, activeEdge.u, activeEdge.v, directed)) {
        if (activeEdge.kind === "accept") {
          cls += " active-accept";
          markerId = "arrow-accept";
        } else if (activeEdge.kind === "skip") {
          cls += " active-skip";
          markerId = "arrow-skip";
        } else {
          cls += " active-inspect";
          markerId = "arrow-inspect";
        }
      }

      var labelX, labelY;

      if (e.u === e.v) {
        // Self-loop outside the circle
        var outAngle = Math.atan2(p1.y - 180, p1.x - 300);
        var lx = p1.x + Math.cos(outAngle) * (nodeRadius + 24);
        var ly = p1.y + Math.sin(outAngle) * (nodeRadius + 24);
        var perpX = -Math.sin(outAngle) * 18;
        var perpY = Math.cos(outAngle) * 18;
        var sx = p1.x + Math.cos(outAngle - 0.35) * nodeRadius;
        var sy = p1.y + Math.sin(outAngle - 0.35) * nodeRadius;
        var ex = p1.x + Math.cos(outAngle + 0.35) * nodeRadius;
        var ey = p1.y + Math.sin(outAngle + 0.35) * nodeRadius;

        var loopAttrs = {
          d:
            "M " +
            sx +
            " " +
            sy +
            " C " +
            (lx - perpX) +
            " " +
            (ly - perpY) +
            ", " +
            (lx + perpX) +
            " " +
            (ly + perpY) +
            ", " +
            ex +
            " " +
            ey,
          class: cls
        };
        if (directed) {
          loopAttrs["marker-end"] = "url(#" + markerId + ")";
        }
        edgesGroup.appendChild(createSvgEl("path", loopAttrs));
        labelX = lx;
        labelY = ly;
      } else {
        var pairKey = e.u < e.v ? e.u + "-" + e.v : e.v + "-" + e.u;
        var totalForPair = edgeCounts[pairKey];
        var idx = seenPairIndex[pairKey] || 0;
        seenPairIndex[pairKey] = idx + 1;

        var dx = p2.x - p1.x;
        var dy = p2.y - p1.y;
        var len = Math.hypot(dx, dy) || 1;
        var ux = dx / len;
        var uy = dy / len;

        var nx = -uy;
        var ny = ux;

        var curveOffset = 0;
        if (totalForPair > 1) {
          var sign = idx % 2 === 0 ? 1 : -1;
          var tier = Math.floor(idx / 2) + 1;
          curveOffset = sign * tier * 24;
        }

        if (curveOffset === 0) {
          var x1 = p1.x + ux * nodeRadius;
          var y1 = p1.y + uy * nodeRadius;
          var x2 = p2.x - ux * (nodeRadius + (directed ? 3 : 0));
          var y2 = p2.y - uy * (nodeRadius + (directed ? 3 : 0));

          var lineAttrs = { x1: x1, y1: y1, x2: x2, y2: y2, class: cls };
          if (directed) {
            lineAttrs["marker-end"] = "url(#" + markerId + ")";
          }
          edgesGroup.appendChild(createSvgEl("line", lineAttrs));
          labelX = (p1.x + p2.x) / 2;
          labelY = (p1.y + p2.y) / 2;
        } else {
          var mx = (p1.x + p2.x) / 2 + nx * curveOffset;
          var my = (p1.y + p2.y) / 2 + ny * curveOffset;

          var sAngle = Math.atan2(my - p1.y, mx - p1.x);
          var eAngle = Math.atan2(my - p2.y, mx - p2.x);
          var cx1 = p1.x + Math.cos(sAngle) * nodeRadius;
          var cy1 = p1.y + Math.sin(sAngle) * nodeRadius;
          var cx2 = p2.x + Math.cos(eAngle) * (nodeRadius + (directed ? 3 : 0));
          var cy2 = p2.y + Math.sin(eAngle) * (nodeRadius + (directed ? 3 : 0));

          var pathAttrs = {
            d: "M " + cx1 + " " + cy1 + " Q " + mx + " " + my + " " + cx2 + " " + cy2,
            class: cls
          };
          if (directed) {
            pathAttrs["marker-end"] = "url(#" + markerId + ")";
          }
          edgesGroup.appendChild(createSvgEl("path", pathAttrs));
          labelX = 0.25 * cx1 + 0.5 * mx + 0.25 * cx2;
          labelY = 0.25 * cy1 + 0.5 * my + 0.25 * cy2;
        }
      }

      if (weighted) {
        var wText = String(e.w);
        var boxW = Math.max(20, wText.length * 8 + 10);
        weightsGroup.appendChild(
          createSvgEl("rect", {
            x: labelX - boxW / 2,
            y: labelY - 10,
            width: boxW,
            height: 20,
            rx: 5,
            class: "svg-weight-bg"
          })
        );
        var wt = createSvgEl("text", {
          x: labelX,
          y: labelY,
          class: "svg-weight-text"
        });
        wt.textContent = wText;
        weightsGroup.appendChild(wt);
      }
    });

    svgEl.appendChild(edgesGroup);
    svgEl.appendChild(weightsGroup);

    // Draw nodes on top
    var nodesGroup = createSvgEl("g");
    for (var u = 1; u <= n; u++) {
      var p = positions[u];
      var state = nodeStates[u] || "unvisited";
      var g = createSvgEl("g");

      g.appendChild(
        createSvgEl("circle", {
          cx: p.x,
          cy: p.y,
          r: nodeRadius,
          class: "svg-node-circle node-" + state
        })
      );

      var label = createSvgEl("text", {
        x: p.x,
        y: p.y,
        class: "svg-node-label" + (state === "current" ? " label-current" : "")
      });
      label.textContent = String(u);
      g.appendChild(label);

      if (nodeBadges[u] !== undefined && nodeBadges[u] !== null) {
        var badgeOffsetY = p.y < 180 ? -(nodeRadius + 10) : nodeRadius + 17;
        var badge = createSvgEl("text", {
          x: p.x,
          y: p.y + badgeOffsetY,
          class: "svg-node-badge"
        });
        badge.textContent = String(nodeBadges[u]);
        g.appendChild(badge);
      }

      nodesGroup.appendChild(g);
    }
    svgEl.appendChild(nodesGroup);
  }

  /**
   * Playback controller for step-by-step visualization.
   */
  function createPlayer(config) {
    var onRenderStep = config.onRenderStep;
    var c = config.controls;
    var steps = [];
    var currentIndex = 0;
    var timerId = null;
    var speedMs = 850;

    function stop() {
      if (timerId !== null) {
        clearInterval(timerId);
        timerId = null;
      }
      if (c.btnPlay) {
        c.btnPlay.textContent = "▶ Tự động";
      }
    }

    function updateButtons() {
      var total = steps.length;
      if (c.stepCounter) {
        c.stepCounter.textContent =
          total > 0 ? "Bước " + (currentIndex + 1) + " / " + total : "Bước 0 / 0";
      }
      if (c.btnFirst) c.btnFirst.disabled = total === 0 || currentIndex <= 0;
      if (c.btnPrev) c.btnPrev.disabled = total === 0 || currentIndex <= 0;
      if (c.btnNext) c.btnNext.disabled = total === 0 || currentIndex >= total - 1;
      if (c.btnLast) c.btnLast.disabled = total === 0 || currentIndex >= total - 1;
      if (c.btnPlay) c.btnPlay.disabled = total <= 1;
    }

    function goTo(index) {
      if (steps.length === 0) return;
      var clamped = Math.max(0, Math.min(index, steps.length - 1));
      currentIndex = clamped;
      updateButtons();
      onRenderStep(steps[currentIndex], currentIndex, steps);
    }

    function togglePlay() {
      if (steps.length <= 1) return;
      if (timerId !== null) {
        stop();
        return;
      }
      if (currentIndex >= steps.length - 1) {
        goTo(0);
      }
      if (c.btnPlay) {
        c.btnPlay.textContent = "⏸ Tạm dừng";
      }
      timerId = setInterval(function () {
        if (currentIndex >= steps.length - 1) {
          stop();
          return;
        }
        goTo(currentIndex + 1);
      }, speedMs);
    }

    if (c.btnFirst) {
      c.btnFirst.addEventListener("click", function () {
        stop();
        goTo(0);
      });
    }
    if (c.btnPrev) {
      c.btnPrev.addEventListener("click", function () {
        stop();
        goTo(currentIndex - 1);
      });
    }
    if (c.btnNext) {
      c.btnNext.addEventListener("click", function () {
        stop();
        goTo(currentIndex + 1);
      });
    }
    if (c.btnLast) {
      c.btnLast.addEventListener("click", function () {
        stop();
        goTo(steps.length - 1);
      });
    }
    if (c.btnPlay) {
      c.btnPlay.addEventListener("click", togglePlay);
    }

    if (typeof document !== "undefined") {
      document.addEventListener("keydown", function (e) {
        var tag = e.target && e.target.tagName ? e.target.tagName.toLowerCase() : "";
        if (tag === "textarea" || tag === "input" || tag === "select") return;
        if (e.key === "ArrowRight") {
          stop();
          goTo(currentIndex + 1);
        } else if (e.key === "ArrowLeft") {
          stop();
          goTo(currentIndex - 1);
        }
      });
    }

    return {
      loadSteps: function (newSteps) {
        stop();
        steps = Array.isArray(newSteps) ? newSteps : [];
        currentIndex = 0;
        updateButtons();
        if (steps.length > 0) {
          onRenderStep(steps[0], 0, steps);
        }
      },
      goTo: function (idx) {
        stop();
        goTo(idx);
      },
      stop: stop
    };
  }

  var BADGE_META = {
    init: { label: "KHỞI TẠO", cls: "badge-init" },
    push: { label: "PUSH", cls: "badge-push" },
    pop: { label: "POP", cls: "badge-pop" },
    visit: { label: "ĐI SÂU", cls: "badge-visit" },
    relax: { label: "CẬP NHẬT", cls: "badge-relax" },
    skip: { label: "BỎ QUA", cls: "badge-skip" },
    backtrack: { label: "QUAY LUI", cls: "badge-backtrack" },
    done: { label: "HOÀN TẤT", cls: "badge-done" }
  };

  function getBadgeMeta(type) {
    return BADGE_META[type] || { label: String(type || "").toUpperCase(), cls: "badge-init" };
  }

  function renderStepLog(containerEl, steps, currentIndex, onSelectStep) {
    if (!containerEl) return;
    while (containerEl.firstChild) {
      containerEl.removeChild(containerEl.firstChild);
    }

    var activeRow = null;
    steps.forEach(function (step, idx) {
      var row = document.createElement("div");
      row.className = "step-row" + (idx === currentIndex ? " active" : "");

      var num = document.createElement("span");
      num.className = "step-num";
      num.textContent = "#" + (idx + 1);

      var meta = getBadgeMeta(step.type);
      var badge = document.createElement("span");
      badge.className = "step-badge " + meta.cls;
      badge.textContent = meta.label;

      var desc = document.createElement("span");
      desc.className = "step-desc";
      desc.textContent = step.message;

      row.appendChild(num);
      row.appendChild(badge);
      row.appendChild(desc);

      row.addEventListener("click", function () {
        onSelectStep(idx);
      });

      if (idx === currentIndex) {
        activeRow = row;
      }
      containerEl.appendChild(row);
    });

    // Scroll only inside the log container so the main page does not jump
    if (activeRow) {
      var rowTop = activeRow.offsetTop;
      var rowBottom = rowTop + activeRow.offsetHeight;
      var viewTop = containerEl.scrollTop;
      var viewBottom = viewTop + containerEl.clientHeight;
      if (rowTop < viewTop) {
        containerEl.scrollTop = rowTop - 6;
      } else if (rowBottom > viewBottom) {
        containerEl.scrollTop = rowBottom - containerEl.clientHeight + 6;
      }
    }
  }

  function highlightPseudocode(codeEl, activeLine) {
    if (!codeEl) return;
    var lines = codeEl.querySelectorAll(".code-line");
    lines.forEach(function (lineEl) {
      var lineNum = Number(lineEl.getAttribute("data-line"));
      if (lineNum === activeLine) {
        lineEl.classList.add("active-line");
      } else {
        lineEl.classList.remove("active-line");
      }
    });
  }

  function statusLabel(state) {
    switch (state) {
      case "discovered":
        return { text: "Đang chờ", cls: "status-discovered" };
      case "current":
        return { text: "Đang xét", cls: "status-current" };
      case "processed":
        return { text: "Đã xong", cls: "status-processed" };
      default:
        return { text: "Chưa thăm", cls: "status-unvisited" };
    }
  }

  global.GraphApp = {
    parseGraphInput: parseGraphInput,
    renderGraphSVG: renderGraphSVG,
    createPlayer: createPlayer,
    renderStepLog: renderStepLog,
    highlightPseudocode: highlightPseudocode,
    getBadgeMeta: getBadgeMeta,
    statusLabel: statusLabel
  };
})(typeof window !== "undefined" ? window : globalThis);
