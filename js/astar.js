(function (global) {
  "use strict";

  var SAMPLES = {
    sample1: {
      directed: false,
      text: [
        "6 8 1 6",
        "7 5 4 2 3 0",
        "1 2 2",
        "1 3 4",
        "2 4 5",
        "2 5 2",
        "3 5 1",
        "4 6 2",
        "5 6 4",
        "4 5 1"
      ].join("\n")
    },
    sample2: {
      directed: true,
      text: [
        "5 6 1 5",
        "5 3 2 1 0",
        "1 2 2",
        "1 3 5",
        "2 3 1",
        "2 4 6",
        "3 4 2",
        "4 5 1"
      ].join("\n")
    }
  };

  function isStrictInt(token) {
    return /^-?\d+$/.test(token);
  }

  /**
   * Parse A* input:
   * Line 1: n m s t
   * Line 2: h[1] h[2] ... h[n]
   * Next m lines: u v w
   */
  function parseAStarInput(text, options) {
    var directed = Boolean(options && options.directed);

    var rawLines = String(text || "")
      .split(/\r?\n/)
      .map(function (line) {
        return line.trim();
      })
      .filter(function (line) {
        return line.length > 0;
      });

    if (rawLines.length < 2) {
      return {
        error: "Vui lòng nhập ít nhất 2 dòng (dòng 1: n m s t, dòng 2: h[1..n])."
      };
    }

    var headerParts = rawLines[0].split(/\s+/);
    if (headerParts.length !== 4 || !headerParts.every(isStrictInt)) {
      return { error: "Dòng đầu tiên phải gồm đúng 4 số nguyên: n m s t." };
    }

    var n = parseInt(headerParts[0], 10);
    var m = parseInt(headerParts[1], 10);
    var s = parseInt(headerParts[2], 10);
    var t = parseInt(headerParts[3], 10);

    if (n < 1 || n > 20) {
      return {
        error: "Số đỉnh n phải nằm trong khoảng từ 1 đến 20 để hiển thị rõ nét."
      };
    }
    if (m < 0) {
      return { error: "Số cạnh m không thể nhỏ hơn 0." };
    }
    if (s < 1 || s > n) {
      return {
        error: "Đỉnh bắt đầu s phải nằm trong khoảng từ 1 đến " + n + "."
      };
    }
    if (t < 1 || t > n) {
      return {
        error: "Đỉnh đích t phải nằm trong khoảng từ 1 đến " + n + "."
      };
    }

    var hParts = rawLines[1].split(/\s+/);
    if (hParts.length !== n) {
      return {
        error:
          "Dòng thứ 2 phải chứa đúng " +
          n +
          " giá trị heuristic h[1.." +
          n +
          "]."
      };
    }

    var h = [0];
    for (var i = 0; i < n; i++) {
      var hv = Number(hParts[i]);
      if (!Number.isFinite(hv) || hv < 0) {
        return {
          error:
            "Giá trị heuristic h[" +
            (i + 1) +
            "] phải là số không âm hợp lệ."
        };
      }
      h.push(hv);
    }

    if (rawLines.length - 2 !== m) {
      return {
        error:
          "Số dòng cạnh thực tế (" +
          (rawLines.length - 2) +
          ") không khớp với m = " +
          m +
          "."
      };
    }

    var adj = [];
    for (var k = 0; k <= n; k++) {
      adj.push([]);
    }
    var edges = [];

    for (var lineIdx = 2; lineIdx < rawLines.length; lineIdx++) {
      var edgeNo = lineIdx - 1;
      var parts = rawLines[lineIdx].split(/\s+/);
      if (parts.length !== 3) {
        return {
          error: "Dòng cạnh thứ " + edgeNo + " phải có đúng 3 giá trị (u v w)."
        };
      }

      if (!isStrictInt(parts[0]) || !isStrictInt(parts[1])) {
        return {
          error: "Đỉnh u, v ở dòng cạnh thứ " + edgeNo + " phải là số nguyên."
        };
      }

      var u = parseInt(parts[0], 10);
      var v = parseInt(parts[1], 10);
      if (u < 1 || u > n || v < 1 || v > n) {
        return {
          error:
            "Đỉnh ở dòng cạnh thứ " +
            edgeNo +
            " (" +
            u +
            ", " +
            v +
            ") phải nằm trong [1, " +
            n +
            "]."
        };
      }

      var w = Number(parts[2]);
      if (!Number.isFinite(w)) {
        return {
          error: "Trọng số w ở dòng cạnh thứ " + edgeNo + " không hợp lệ."
        };
      }
      if (w < 0) {
        return {
          error:
            "Thuật toán A* không hỗ trợ trọng số âm (w = " +
            w +
            " ở cạnh " +
            u +
            "-" +
            v +
            ")."
        };
      }

      edges.push({ u: u, v: v, w: w });
      adj[u].push({ v: v, w: w });
      if (!directed && u !== v) {
        adj[v].push({ v: u, w: w });
      }
    }

    return {
      n: n,
      m: m,
      s: s,
      t: t,
      h: h,
      directed: directed,
      weighted: true,
      adj: adj,
      edges: edges
    };
  }

  function cloneStates(obj) {
    return Object.assign({}, obj);
  }

  function clonePQ(pq) {
    return pq
      .map(function (item) {
        return { f: item.f, g: item.g, u: item.u };
      })
      .sort(function (a, b) {
        return a.f - b.f || a.u - b.u;
      });
  }

  function buildTreeEdges(parent, n) {
    var list = [];
    for (var v = 1; v <= n; v++) {
      if (parent[v] !== null) {
        list.push({ u: parent[v], v: v });
      }
    }
    return list;
  }

  function reconstructPath(parent, s, target) {
    var path = [];
    var cur = target;
    var guard = 0;
    while (cur !== null && guard <= 30) {
      path.push(cur);
      if (cur === s) break;
      cur = parent[cur];
      guard++;
    }
    if (path[path.length - 1] !== s) return null;
    return path.reverse();
  }

  function buildPathEdges(path) {
    var list = [];
    if (!path || path.length < 2) return list;
    for (var i = 0; i < path.length - 1; i++) {
      list.push({ u: path[i], v: path[i + 1] });
    }
    return list;
  }

  /**
   * Generate step-by-step snapshots for A* search.
   */
  function runAStar(graph) {
    var n = graph.n;
    var s = graph.s;
    var t = graph.t;
    var h = graph.h;
    var adj = graph.adj;

    var g = new Array(n + 1).fill(Infinity);
    var f = new Array(n + 1).fill(Infinity);
    var parent = new Array(n + 1).fill(null);
    var nodeStates = {};
    for (var i = 1; i <= n; i++) {
      nodeStates[i] = "unvisited";
    }

    g[s] = 0;
    f[s] = h[s];
    nodeStates[s] = "discovered";
    var pq = [{ f: f[s], g: 0, u: s }];
    var steps = [];
    var expandedCount = 0;
    var found = false;

    steps.push({
      type: "init",
      line: 2,
      message:
        "Khởi tạo g[" +
        s +
        "] = 0, f[" +
        s +
        "] = g + h = " +
        f[s] +
        ". Đẩy vào PQ: PQ.push((" +
        f[s] +
        ", " +
        s +
        ")).",
      pq: clonePQ(pq),
      pushedKey: f[s] + "-" + s,
      g: g.slice(),
      f: f.slice(),
      h: h.slice(),
      parent: parent.slice(),
      nodeStates: cloneStates(nodeStates),
      activeEdge: null,
      treeEdges: []
    });

    while (pq.length > 0) {
      pq.sort(function (a, b) {
        return a.f - b.f || a.u - b.u;
      });
      var top = pq.shift();
      var fu = top.f;
      var gu = top.g;
      var u = top.u;

      if (gu > g[u]) {
        steps.push({
          type: "skip",
          line: 6,
          message:
            "Pop min (" +
            fu +
            ", " +
            u +
            ") từ PQ: g cũ (" +
            gu +
            ") > g[" +
            u +
            "] (" +
            g[u] +
            ") → Bản ghi cũ lỗi thời, bỏ qua.",
          pq: clonePQ(pq),
          pushedKey: null,
          g: g.slice(),
          f: f.slice(),
          h: h.slice(),
          parent: parent.slice(),
          nodeStates: cloneStates(nodeStates),
          activeEdge: null,
          treeEdges: buildTreeEdges(parent, n)
        });
        continue;
      }

      nodeStates[u] = "current";
      expandedCount++;

      if (u === t) {
        found = true;
        var finalPath = reconstructPath(parent, s, t);
        var pathEdges = buildPathEdges(finalPath);
        nodeStates[u] = "processed";

        steps.push({
          type: "done",
          line: 5,
          message:
            "Pop min (" +
            fu +
            ", " +
            u +
            "): Đã chạm đích t = " +
            t +
            "! Đường đi ngắn nhất: " +
            (finalPath ? finalPath.join(" → ") : String(t)) +
            " (chi phí = " +
            g[t] +
            ").",
          pq: clonePQ(pq),
          pushedKey: null,
          g: g.slice(),
          f: f.slice(),
          h: h.slice(),
          parent: parent.slice(),
          nodeStates: cloneStates(nodeStates),
          activeEdge: null,
          treeEdges: pathEdges
        });
        break;
      }

      steps.push({
        type: "pop",
        line: 4,
        message:
          "Pop min (" +
          fu +
          ", " +
          u +
          ") từ PQ → Mở rộng đỉnh " +
          u +
          " (g[" +
          u +
          "] = " +
          g[u] +
          ", f[" +
          u +
          "] = " +
          f[u] +
          ").",
        pq: clonePQ(pq),
        pushedKey: null,
        g: g.slice(),
        f: f.slice(),
        h: h.slice(),
        parent: parent.slice(),
        nodeStates: cloneStates(nodeStates),
        activeEdge: null,
        treeEdges: buildTreeEdges(parent, n)
      });

      var neighbors = adj[u];
      for (var j = 0; j < neighbors.length; j++) {
        var edge = neighbors[j];
        var v = edge.v;
        var w = edge.w;
        var tentativeG = g[u] + w;

        if (tentativeG < g[v]) {
          var oldText = g[v] === Infinity ? "∞" : String(g[v]);
          g[v] = tentativeG;
          f[v] = g[v] + h[v];
          parent[v] = u;
          pq.push({ f: f[v], g: g[v], u: v });
          if (nodeStates[v] !== "processed") {
            nodeStates[v] = "discovered";
          }

          steps.push({
            type: "relax",
            line: 10,
            message:
              "Xét cạnh (" +
              u +
              " → " +
              v +
              ", w=" +
              w +
              "): g[" +
              u +
              "] + " +
              w +
              " = " +
              g[v] +
              " < " +
              oldText +
              " → Cập nhật: g[" +
              v +
              "] = " +
              g[v] +
              ", f[" +
              v +
              "] = " +
              g[v] +
              "+" +
              h[v] +
              " = " +
              f[v] +
              ", PQ.push((" +
              f[v] +
              ", " +
              v +
              ")).",
            pq: clonePQ(pq),
            pushedKey: f[v] + "-" + v,
            g: g.slice(),
            f: f.slice(),
            h: h.slice(),
            parent: parent.slice(),
            nodeStates: cloneStates(nodeStates),
            activeEdge: { u: u, v: v, kind: "accept" },
            treeEdges: buildTreeEdges(parent, n)
          });
        } else {
          var curText = g[v] === Infinity ? "∞" : String(g[v]);
          steps.push({
            type: "skip",
            line: 8,
            message:
              "Xét cạnh (" +
              u +
              " → " +
              v +
              ", w=" +
              w +
              "): g[" +
              u +
              "] + " +
              w +
              " = " +
              tentativeG +
              " ≥ g[" +
              v +
              "] (" +
              curText +
              ") → Không cập nhật.",
            pq: clonePQ(pq),
            pushedKey: null,
            g: g.slice(),
            f: f.slice(),
            h: h.slice(),
            parent: parent.slice(),
            nodeStates: cloneStates(nodeStates),
            activeEdge: { u: u, v: v, kind: "skip" },
            treeEdges: buildTreeEdges(parent, n)
          });
        }
      }

      nodeStates[u] = "processed";
    }

    if (!found) {
      steps.push({
        type: "done",
        line: 3,
        message:
          "Hàng đợi ưu tiên PQ rỗng — Không tìm thấy đường đi từ " +
          s +
          " đến " +
          t +
          ".",
        pq: [],
        pushedKey: null,
        g: g.slice(),
        f: f.slice(),
        h: h.slice(),
        parent: parent.slice(),
        nodeStates: cloneStates(nodeStates),
        activeEdge: null,
        treeEdges: buildTreeEdges(parent, n)
      });
    }

    return {
      steps: steps,
      g: g,
      f: f,
      h: h,
      parent: parent,
      found: found,
      path: found ? reconstructPath(parent, s, t) : null,
      expandedCount: expandedCount
    };
  }

  function initPage() {
    var App = global.GraphApp;
    var graphInput = document.getElementById("graphInput");
    var directedSelect = document.getElementById("directedSelect");
    var btnSample1 = document.getElementById("btnSample1");
    var btnSample2 = document.getElementById("btnSample2");
    var inputError = document.getElementById("inputError");

    var pseudocode = document.getElementById("pseudocode");
    var graphSvg = document.getElementById("graphSvg");

    var pqView = document.getElementById("pqView");
    var stateTableBody = document.getElementById("stateTableBody");
    var stepLog = document.getElementById("stepLog");

    var currentGraph = null;

    var player = App.createPlayer({
      controls: {
        btnFirst: document.getElementById("btnFirst"),
        btnPrev: document.getElementById("btnPrev"),
        btnPlay: document.getElementById("btnPlay"),
        btnNext: document.getElementById("btnNext"),
        btnLast: document.getElementById("btnLast"),
        stepCounter: document.getElementById("stepCounter")
      },
      onRenderStep: function (step, idx, steps) {
        if (!currentGraph) return;

        var nodeBadges = {};
        for (var u = 1; u <= currentGraph.n; u++) {
          var prefix = step.f[u] === Infinity ? "h=" + step.h[u] : "f=" + step.f[u];
          nodeBadges[u] = u === currentGraph.t ? prefix + " ★" : prefix;
        }

        App.renderGraphSVG(graphSvg, {
          n: currentGraph.n,
          edges: currentGraph.edges,
          directed: currentGraph.directed,
          weighted: true,
          nodeStates: step.nodeStates,
          activeEdge: step.activeEdge,
          treeEdges: step.treeEdges,
          nodeBadges: nodeBadges
        });

        App.highlightPseudocode(pseudocode, step.line);

        // Render Min-Heap Priority Queue chips
        while (pqView.firstChild) {
          pqView.removeChild(pqView.firstChild);
        }
        if (step.pq.length === 0) {
          var emptySpan = document.createElement("span");
          emptySpan.className = "ds-empty";
          emptySpan.textContent = "(Hàng đợi ưu tiên rỗng)";
          pqView.appendChild(emptySpan);
        } else {
          step.pq.forEach(function (item, pIdx) {
            var chip = document.createElement("span");
            var cls = "ds-chip";
            if (pIdx === 0) cls += " chip-top";
            if (step.pushedKey === item.f + "-" + item.u) {
              cls += " chip-new";
            }
            chip.className = cls;
            chip.textContent = "(" + item.f + ", " + item.u + ")";
            pqView.appendChild(chip);
          });
        }

        // Render State Table
        while (stateTableBody.firstChild) {
          stateTableBody.removeChild(stateTableBody.firstChild);
        }
        for (var v = 1; v <= currentGraph.n; v++) {
          var tr = document.createElement("tr");
          var st = App.statusLabel(step.nodeStates[v]);
          var labelV =
            v === currentGraph.s && v === currentGraph.t
              ? v + " (S, T)"
              : v === currentGraph.s
              ? v + " (Nguồn)"
              : v === currentGraph.t
              ? v + " (Đích)"
              : String(v);
          tr.innerHTML =
            '<td class="mono">' +
            labelV +
            "</td>" +
            '<td class="mono">' +
            (step.g[v] === Infinity ? "∞" : step.g[v]) +
            "</td>" +
            '<td class="mono">' +
            step.h[v] +
            "</td>" +
            '<td class="mono">' +
            (step.f[v] === Infinity ? "∞" : step.f[v]) +
            "</td>" +
            '<td><span class="status-pill ' +
            st.cls +
            '">' +
            st.text +
            "</span></td>";
          stateTableBody.appendChild(tr);
        }

        App.renderStepLog(stepLog, steps, idx, function (targetIdx) {
          player.goTo(targetIdx);
        });
      }
    });

    function runSimulation() {
      var parsed = parseAStarInput(graphInput.value, {
        directed: directedSelect.value === "true"
      });

      if (parsed.error) {
        inputError.textContent = parsed.error;
        inputError.classList.remove("hidden");
        return;
      }

      inputError.classList.add("hidden");
      currentGraph = parsed;

      var result = runAStar(parsed);

      player.loadSteps(result.steps);
    }

    function loadSample(sampleKey) {
      var s = SAMPLES[sampleKey];
      directedSelect.value = s.directed ? "true" : "false";
      graphInput.value = s.text;
      runSimulation();
    }

    var inputTimer = null;
    graphInput.addEventListener("input", function () {
      clearTimeout(inputTimer);
      inputTimer = setTimeout(runSimulation, 250);
    });
    btnSample1.addEventListener("click", function () {
      loadSample("sample1");
    });
    btnSample2.addEventListener("click", function () {
      loadSample("sample2");
    });
    directedSelect.addEventListener("change", runSimulation);

    loadSample("sample1");
  }

  if (typeof document !== "undefined") {
    document.addEventListener("DOMContentLoaded", initPage);
  }

  global.AStarAlgo = {
    parseAStarInput: parseAStarInput,
    runAStar: runAStar,
    reconstructPath: reconstructPath,
    SAMPLES: SAMPLES
  };
})(typeof window !== "undefined" ? window : globalThis);
