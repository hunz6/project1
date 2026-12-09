(function (global) {
  "use strict";

  var SAMPLES = {
    sample1: {
      directed: false,
      text: [
        "6 8 1",
        "1 2 7",
        "1 3 2",
        "3 2 3",
        "2 4 2",
        "3 5 6",
        "4 5 1",
        "4 6 5",
        "5 6 2"
      ].join("\n")
    },
    sample2: {
      directed: true,
      text: [
        "5 7 1",
        "1 2 10",
        "1 3 3",
        "3 2 4",
        "2 4 2",
        "3 4 8",
        "3 5 2",
        "5 4 5"
      ].join("\n")
    }
  };

  function cloneStates(obj) {
    return Object.assign({}, obj);
  }

  function clonePQ(pq) {
    return pq
      .map(function (item) {
        return { d: item.d, u: item.u };
      })
      .sort(function (a, b) {
        return a.d - b.d || a.u - b.u;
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

  /**
   * Generate step-by-step snapshots for Dijkstra matching Section 4.3 of the report.
   */
  function runDijkstra(graph) {
    var n = graph.n;
    var s = graph.s;
    var adj = graph.adj;

    var d = new Array(n + 1).fill(Infinity);
    var parent = new Array(n + 1).fill(null);
    var nodeStates = {};
    for (var i = 1; i <= n; i++) {
      nodeStates[i] = "unvisited";
    }

    d[s] = 0;
    nodeStates[s] = "discovered";
    var pq = [{ d: 0, u: s }];
    var steps = [];

    steps.push({
      type: "init",
      line: 2,
      message:
        "Khởi tạo d[1.." +
        n +
        "] = ∞, parent[] = null, d[" +
        s +
        "] = 0. Đẩy vào PQ: PQ.push((0, " +
        s +
        ")).",
      pq: clonePQ(pq),
      pushedKey: "0-" + s,
      d: d.slice(),
      parent: parent.slice(),
      nodeStates: cloneStates(nodeStates),
      activeEdge: null,
      treeEdges: []
    });

    while (pq.length > 0) {
      pq.sort(function (a, b) {
        return a.d - b.d || a.u - b.u;
      });
      var top = pq.shift();
      var du = top.d;
      var u = top.u;

      if (du > d[u]) {
        steps.push({
          type: "skip",
          line: 5,
          message:
            "Pop min (" +
            du +
            ", " +
            u +
            ") từ PQ: du (" +
            du +
            ") > d[" +
            u +
            "] (" +
            d[u] +
            ") → Bản ghi cũ lỗi thời, bỏ qua.",
          pq: clonePQ(pq),
          pushedKey: null,
          d: d.slice(),
          parent: parent.slice(),
          nodeStates: cloneStates(nodeStates),
          activeEdge: null,
          treeEdges: buildTreeEdges(parent, n)
        });
        continue;
      }

      nodeStates[u] = "current";
      steps.push({
        type: "pop",
        line: 4,
        message:
          "Pop min (" +
          du +
          ", " +
          u +
          ") từ PQ → Chốt khoảng cách ngắn nhất d[" +
          u +
          "] = " +
          du +
          ".",
        pq: clonePQ(pq),
        pushedKey: null,
        d: d.slice(),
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

        if (d[u] + w < d[v]) {
          var oldText = d[v] === Infinity ? "∞" : String(d[v]);
          d[v] = d[u] + w;
          parent[v] = u;
          pq.push({ d: d[v], u: v });
          if (nodeStates[v] !== "processed") {
            nodeStates[v] = "discovered";
          }

          steps.push({
            type: "relax",
            line: 9,
            message:
              "Xét cạnh (" +
              u +
              " → " +
              v +
              ", w=" +
              w +
              "): d[" +
              u +
              "] + " +
              w +
              " = " +
              d[v] +
              " < " +
              oldText +
              " → Cập nhật: d[" +
              v +
              "] = " +
              d[v] +
              ", parent[" +
              v +
              "] = " +
              u +
              ", PQ.push((" +
              d[v] +
              ", " +
              v +
              ")).",
            pq: clonePQ(pq),
            pushedKey: d[v] + "-" + v,
            d: d.slice(),
            parent: parent.slice(),
            nodeStates: cloneStates(nodeStates),
            activeEdge: { u: u, v: v, kind: "accept" },
            treeEdges: buildTreeEdges(parent, n)
          });
        } else {
          var curText = d[v] === Infinity ? "∞" : String(d[v]);
          steps.push({
            type: "skip",
            line: 7,
            message:
              "Xét cạnh (" +
              u +
              " → " +
              v +
              ", w=" +
              w +
              "): d[" +
              u +
              "] + " +
              w +
              " = " +
              (d[u] + w) +
              " ≥ d[" +
              v +
              "] (" +
              curText +
              ") → Không cập nhật.",
            pq: clonePQ(pq),
            pushedKey: null,
            d: d.slice(),
            parent: parent.slice(),
            nodeStates: cloneStates(nodeStates),
            activeEdge: { u: u, v: v, kind: "skip" },
            treeEdges: buildTreeEdges(parent, n)
          });
        }
      }

      nodeStates[u] = "processed";
    }

    steps.push({
      type: "done",
      line: 3,
      message: "Hàng đợi ưu tiên PQ rỗng — Hoàn tất thuật toán Dijkstra!",
      pq: [],
      pushedKey: null,
      d: d.slice(),
      parent: parent.slice(),
      nodeStates: cloneStates(nodeStates),
      activeEdge: null,
      treeEdges: buildTreeEdges(parent, n)
    });

    return {
      steps: steps,
      d: d,
      parent: parent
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
          nodeBadges[u] = step.d[u] === Infinity ? "d=∞" : "d=" + step.d[u];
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
            if (step.pushedKey === item.d + "-" + item.u) {
              cls += " chip-new";
            }
            chip.className = cls;
            chip.textContent = "(" + item.d + ", " + item.u + ")";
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
          tr.innerHTML =
            '<td class="mono">' +
            v +
            "</td>" +
            '<td class="mono">' +
            (step.d[v] === Infinity ? "∞" : step.d[v]) +
            "</td>" +
            '<td class="mono">' +
            (step.parent[v] === null ? "null" : step.parent[v]) +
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
      var parsed = App.parseGraphInput(graphInput.value, {
        weighted: true,
        directed: directedSelect.value === "true"
      });

      if (parsed.error) {
        inputError.textContent = parsed.error;
        inputError.classList.remove("hidden");
        return;
      }

      inputError.classList.add("hidden");
      currentGraph = parsed;

      var result = runDijkstra(parsed);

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

  global.DijkstraAlgo = {
    runDijkstra: runDijkstra,
    reconstructPath: reconstructPath,
    SAMPLES: SAMPLES
  };
})(typeof window !== "undefined" ? window : globalThis);
