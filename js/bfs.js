(function (global) {
  "use strict";

  var SAMPLES = {
    sample1: {
      directed: false,
      text: ["6 7 1", "1 2", "1 3", "2 4", "2 5", "3 5", "4 6", "5 6"].join("\n")
    },
    sample2: {
      directed: true,
      text: ["7 7 1", "1 2", "1 3", "2 4", "3 5", "4 6", "5 6", "6 7"].join("\n")
    }
  };

  function cloneStates(obj) {
    return Object.assign({}, obj);
  }

  /**
   * Generate step-by-step snapshots for BFS matching Section 2.2 of the report.
   */
  function runBFS(graph) {
    var n = graph.n;
    var s = graph.s;
    var adj = graph.adj;

    var visited = new Array(n + 1).fill(false);
    var dist = new Array(n + 1).fill(Infinity);
    var nodeStates = {};
    for (var i = 1; i <= n; i++) {
      nodeStates[i] = "unvisited";
    }

    var queue = [];
    var order = [];
    var treeEdges = [];
    var steps = [];

    // Init & push start vertex s
    queue.push(s);
    visited[s] = true;
    dist[s] = 0;
    nodeStates[s] = "discovered";

    steps.push({
      type: "init",
      line: 2,
      message:
        "Khởi tạo visited[] = false, dist[] = ∞. Đẩy nguồn " +
        s +
        " vào hàng đợi: Q.push(" +
        s +
        "), visited[" +
        s +
        "] = true, dist[" +
        s +
        "] = 0.",
      queue: queue.slice(),
      pushedItem: s,
      visited: visited.slice(),
      dist: dist.slice(),
      order: order.slice(),
      nodeStates: cloneStates(nodeStates),
      activeEdge: null,
      treeEdges: treeEdges.slice()
    });

    while (queue.length > 0) {
      var u = queue.shift();
      order.push(u);
      nodeStates[u] = "current";

      steps.push({
        type: "pop",
        line: 4,
        message:
          "Pop đỉnh " +
          u +
          " từ đầu hàng đợi Q (FIFO) → Ghi nhận vào output (" +
          u +
          ").",
        queue: queue.slice(),
        pushedItem: null,
        visited: visited.slice(),
        dist: dist.slice(),
        order: order.slice(),
        nodeStates: cloneStates(nodeStates),
        activeEdge: null,
        treeEdges: treeEdges.slice()
      });

      var neighbors = adj[u];
      for (var j = 0; j < neighbors.length; j++) {
        var v = neighbors[j];
        if (!visited[v]) {
          visited[v] = true;
          dist[v] = dist[u] + 1;
          queue.push(v);
          nodeStates[v] = "discovered";
          treeEdges.push({ u: u, v: v });

          steps.push({
            type: "push",
            line: 8,
            message:
              "Xét cạnh (" +
              u +
              " → " +
              v +
              "): " +
              v +
              " chưa thăm → visited[" +
              v +
              "] = true, dist[" +
              v +
              "] = " +
              dist[v] +
              ", Q.push(" +
              v +
              ").",
            queue: queue.slice(),
            pushedItem: v,
            visited: visited.slice(),
            dist: dist.slice(),
            order: order.slice(),
            nodeStates: cloneStates(nodeStates),
            activeEdge: { u: u, v: v, kind: "accept" },
            treeEdges: treeEdges.slice()
          });
        } else {
          steps.push({
            type: "skip",
            line: 6,
            message:
              "Xét cạnh (" +
              u +
              " → " +
              v +
              "): visited[" +
              v +
              "] đã là true → Bỏ qua, không push vào Q.",
            queue: queue.slice(),
            pushedItem: null,
            visited: visited.slice(),
            dist: dist.slice(),
            order: order.slice(),
            nodeStates: cloneStates(nodeStates),
            activeEdge: { u: u, v: v, kind: "skip" },
            treeEdges: treeEdges.slice()
          });
        }
      }

      nodeStates[u] = "processed";
    }

    steps.push({
      type: "done",
      line: 3,
      message: "Hàng đợi Q rỗng — Hoàn tất thuật toán BFS!",
      queue: [],
      pushedItem: null,
      visited: visited.slice(),
      dist: dist.slice(),
      order: order.slice(),
      nodeStates: cloneStates(nodeStates),
      activeEdge: null,
      treeEdges: treeEdges.slice()
    });

    return {
      steps: steps,
      order: order,
      dist: dist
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

    var queueView = document.getElementById("queueView");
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

        // Badges on SVG nodes show dist[u]
        var nodeBadges = {};
        for (var u = 1; u <= currentGraph.n; u++) {
          nodeBadges[u] =
            step.dist[u] === Infinity ? "d=∞" : "d=" + step.dist[u];
        }

        App.renderGraphSVG(graphSvg, {
          n: currentGraph.n,
          edges: currentGraph.edges,
          directed: currentGraph.directed,
          weighted: false,
          nodeStates: step.nodeStates,
          activeEdge: step.activeEdge,
          treeEdges: step.treeEdges,
          nodeBadges: nodeBadges
        });

        App.highlightPseudocode(pseudocode, step.line);

        // Render FIFO Queue chips
        while (queueView.firstChild) {
          queueView.removeChild(queueView.firstChild);
        }
        if (step.queue.length === 0) {
          var emptySpan = document.createElement("span");
          emptySpan.className = "ds-empty";
          emptySpan.textContent = "(Hàng đợi rỗng)";
          queueView.appendChild(emptySpan);
        } else {
          step.queue.forEach(function (item, qIdx) {
            var chip = document.createElement("span");
            var cls = "ds-chip";
            if (qIdx === 0) cls += " chip-top";
            if (step.pushedItem !== null && qIdx === step.queue.length - 1 && item === step.pushedItem) {
              cls += " chip-new";
            }
            chip.className = cls;
            chip.textContent =
              String(item) + (qIdx === 0 ? " (Front)" : "");
            queueView.appendChild(chip);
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
            (step.visited[v] ? "true" : "false") +
            "</td>" +
            '<td class="mono">' +
            (step.dist[v] === Infinity ? "∞" : step.dist[v]) +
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
        weighted: false,
        directed: directedSelect.value === "true"
      });

      if (parsed.error) {
        inputError.textContent = parsed.error;
        inputError.classList.remove("hidden");
        return;
      }

      inputError.classList.add("hidden");
      currentGraph = parsed;

      var result = runBFS(parsed);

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

  global.BFSAlgo = {
    runBFS: runBFS,
    SAMPLES: SAMPLES
  };
})(typeof window !== "undefined" ? window : globalThis);
