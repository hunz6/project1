(function (global) {
  "use strict";

  var SAMPLES = {
    sample1: {
      directed: false,
      text: ["6 7 1", "1 2", "1 3", "2 4", "2 5", "3 5", "4 6", "5 6"].join("\n")
    },
    sample2: {
      directed: true,
      text: ["7 7 1", "1 2", "2 3", "3 4", "1 5", "5 6", "6 7", "4 1"].join("\n")
    }
  };

  function cloneStates(obj) {
    return Object.assign({}, obj);
  }

  /**
   * Generate step-by-step snapshots for recursive DFS matching Section 3.2 of the report.
   */
  function runDFS(graph) {
    var n = graph.n;
    var s = graph.s;
    var adj = graph.adj;

    var visited = new Array(n + 1).fill(false);
    var nodeStates = {};
    for (var i = 1; i <= n; i++) {
      nodeStates[i] = "unvisited";
    }

    var callStack = [];
    var order = [];
    var treeEdges = [];
    var steps = [];

    steps.push({
      type: "init",
      line: 1,
      message: "Khởi tạo visited[] = false, Call Stack rỗng. Chuẩn bị gọi DFS(" + s + ").",
      stack: [],
      pushedItem: null,
      visited: visited.slice(),
      order: order.slice(),
      nodeStates: cloneStates(nodeStates),
      activeEdge: null,
      treeEdges: treeEdges.slice()
    });

    function dfs(u) {
      callStack.push(u);
      visited[u] = true;
      order.push(u);
      nodeStates[u] = "current";

      steps.push({
        type: "push",
        line: 2,
        message:
          "Gọi DFS(" +
          u +
          "): Push " +
          u +
          " vào Call Stack, visited[" +
          u +
          "] = true → Ghi nhận output (" +
          u +
          ").",
        stack: callStack.slice(),
        pushedItem: u,
        visited: visited.slice(),
        order: order.slice(),
        nodeStates: cloneStates(nodeStates),
        activeEdge: null,
        treeEdges: treeEdges.slice()
      });

      var neighbors = adj[u];
      for (var j = 0; j < neighbors.length; j++) {
        var v = neighbors[j];
        if (!visited[v]) {
          treeEdges.push({ u: u, v: v });
          steps.push({
            type: "visit",
            line: 5,
            message:
              "Từ " +
              u +
              " xét kề " +
              v +
              ": chưa thăm → Đi sâu gọi đệ quy DFS(" +
              v +
              ").",
            stack: callStack.slice(),
            pushedItem: null,
            visited: visited.slice(),
            order: order.slice(),
            nodeStates: cloneStates(nodeStates),
            activeEdge: { u: u, v: v, kind: "accept" },
            treeEdges: treeEdges.slice()
          });

          nodeStates[u] = "discovered";
          dfs(v);
          nodeStates[u] = "current";
        } else {
          steps.push({
            type: "skip",
            line: 4,
            message:
              "Từ " +
              u +
              " xét kề " +
              v +
              ": visited[" +
              v +
              "] đã là true → Bỏ qua.",
            stack: callStack.slice(),
            pushedItem: null,
            visited: visited.slice(),
            order: order.slice(),
            nodeStates: cloneStates(nodeStates),
            activeEdge: { u: u, v: v, kind: "skip" },
            treeEdges: treeEdges.slice()
          });
        }
      }

      callStack.pop();
      nodeStates[u] = "processed";

      steps.push({
        type: "backtrack",
        line: 6,
        message:
          "Đã duyệt hết các đỉnh kề của " +
          u +
          " → Pop " +
          u +
          " khỏi Call Stack (Quay lui).",
        stack: callStack.slice(),
        pushedItem: null,
        visited: visited.slice(),
        order: order.slice(),
        nodeStates: cloneStates(nodeStates),
        activeEdge: null,
        treeEdges: treeEdges.slice()
      });
    }

    dfs(s);

    steps.push({
      type: "done",
      line: 1,
      message: "Call Stack rỗng — Hoàn tất thuật toán DFS!",
      stack: [],
      pushedItem: null,
      visited: visited.slice(),
      order: order.slice(),
      nodeStates: cloneStates(nodeStates),
      activeEdge: null,
      treeEdges: treeEdges.slice()
    });

    return {
      steps: steps,
      order: order,
      visited: visited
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

    var stackView = document.getElementById("stackView");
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

        App.renderGraphSVG(graphSvg, {
          n: currentGraph.n,
          edges: currentGraph.edges,
          directed: currentGraph.directed,
          weighted: false,
          nodeStates: step.nodeStates,
          activeEdge: step.activeEdge,
          treeEdges: step.treeEdges
        });

        App.highlightPseudocode(pseudocode, step.line);

        // Render LIFO Call Stack chips
        while (stackView.firstChild) {
          stackView.removeChild(stackView.firstChild);
        }
        if (step.stack.length === 0) {
          var emptySpan = document.createElement("span");
          emptySpan.className = "ds-empty";
          emptySpan.textContent = "(Call Stack rỗng)";
          stackView.appendChild(emptySpan);
        } else {
          step.stack.forEach(function (item, sIdx) {
            var chip = document.createElement("span");
            var cls = "ds-chip";
            var isTop = sIdx === step.stack.length - 1;
            if (isTop) cls += " chip-top";
            if (step.pushedItem !== null && isTop && item === step.pushedItem) {
              cls += " chip-new";
            }
            chip.className = cls;
            chip.textContent = String(item) + (isTop ? " (Top)" : "");
            stackView.appendChild(chip);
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

      var result = runDFS(parsed);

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

  global.DFSAlgo = {
    runDFS: runDFS,
    SAMPLES: SAMPLES
  };
})(typeof window !== "undefined" ? window : globalThis);
