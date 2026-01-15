const boardElement = document.getElementById("board");
const puzzleTitle = document.getElementById("puzzleTitle");
const puzzleMeta = document.getElementById("puzzleMeta");
const puzzleProgress = document.getElementById("puzzleProgress");
const stateMessage = document.getElementById("stateMessage");
const offlineStatus = document.getElementById("offlineStatus");

const prevPuzzleBtn = document.getElementById("prevPuzzle");
const nextPuzzleBtn = document.getElementById("nextPuzzle");
const randomPuzzleBtn = document.getElementById("randomPuzzle");
const resetPuzzleBtn = document.getElementById("resetPuzzle");
const flipBoardBtn = document.getElementById("flipBoard");
const showSolutionBtn = document.getElementById("showSolution");

const STORAGE_KEY = "midnight-chess-puzzle-index";
const STORAGE_SOLVED = "midnight-chess-solved";

let puzzles = [];
let currentIndex = 0;
let board = null;
let chess = null;
let solution = [];
let solutionIndex = 0;
let userTurn = true;
let solutionTimer = null;
let wrongMarkerTimer = null;
let successMarkerTimer = null;
let selectedSquare = null;

const wrongMarkers = [];
const successMarkers = [];

const highlightSquares = [];

const setStatus = (message, tone = "default") => {
    stateMessage.textContent = message;
    stateMessage.style.borderColor =
        tone === "success"
            ? "rgba(79, 227, 163, 0.6)"
            : tone === "warning"
            ? "rgba(246, 195, 86, 0.6)"
            : tone === "danger"
            ? "rgba(255, 107, 107, 0.6)"
            : "rgba(255, 255, 255, 0.05)";
};

const setOfflineStatus = () => {
    const online = navigator.onLine;
    offlineStatus.textContent = online ? "Online" : "Offline";
    offlineStatus.style.color = online ? "var(--accent)" : "var(--warning)";
    offlineStatus.style.borderColor = online
        ? "rgba(111, 194, 255, 0.3)"
        : "rgba(246, 195, 86, 0.4)";
};

const updateDetails = (puzzle) => {
    puzzleTitle.textContent = `#${puzzle.problemid}`;
    puzzleMeta.textContent = `${puzzle.first} • ${puzzle.type}`;
    puzzleProgress.textContent = `${currentIndex + 1} / ${puzzles.length}`;
};

const clearHighlights = () => {
    highlightSquares.forEach((square) => {
        const squareEl = boardElement.querySelector(`.square-${square}`);
        if (squareEl) {
            squareEl.classList.remove("highlight-square");
        }
    });
    highlightSquares.length = 0;
};

const clearSelection = () => {
    if (selectedSquare) {
        const squareEl = boardElement.querySelector(
            `.square-${selectedSquare}`
        );
        if (squareEl) {
            squareEl.classList.remove("selected-square");
        }
    }
    selectedSquare = null;
};

const clearWrongMarkers = () => {
    wrongMarkers.forEach((marker) => marker.remove());
    wrongMarkers.length = 0;
    if (wrongMarkerTimer) {
        clearTimeout(wrongMarkerTimer);
        wrongMarkerTimer = null;
    }
};

const clearSuccessMarkers = () => {
    successMarkers.forEach((marker) => marker.remove());
    successMarkers.length = 0;
    if (successMarkerTimer) {
        clearTimeout(successMarkerTimer);
        successMarkerTimer = null;
    }
};

const highlightMove = (move) => {
    clearHighlights();
    clearWrongMarkers();
    clearSuccessMarkers();
    clearSelection();
    [move.from, move.to].forEach((square) => {
        const squareEl = boardElement.querySelector(`.square-${square}`);
        if (squareEl) {
            squareEl.classList.add("highlight-square");
            highlightSquares.push(square);
        }
    });
};

const markIncorrect = (square) => {
    clearWrongMarkers();
    const squareEl = boardElement.querySelector(`.square-${square}`);
    if (!squareEl) {
        return;
    }
    const marker = document.createElement("div");
    marker.className = "wrong-marker";
    marker.textContent = "✕";
    squareEl.appendChild(marker);
    wrongMarkers.push(marker);
    wrongMarkerTimer = window.setTimeout(() => {
        clearWrongMarkers();
    }, 1000);
};

const markSolved = (square) => {
    clearSuccessMarkers();
    const squareEl = boardElement.querySelector(`.square-${square}`);
    if (!squareEl) {
        return;
    }
    const marker = document.createElement("div");
    marker.className = "success-marker";
    marker.textContent = "✓";
    squareEl.appendChild(marker);
    successMarkers.push(marker);
    successMarkerTimer = window.setTimeout(() => {
        clearSuccessMarkers();
    }, 1200);
};

const handleSquareClick = (square) => {
    if (!chess || !userTurn) {
        return;
    }

    if (!selectedSquare) {
        const piece = chess.get(square);
        if (!piece) {
            return;
        }
        if (piece.color !== chess.turn()) {
            return;
        }
        selectedSquare = square;
        const squareEl = boardElement.querySelector(`.square-${square}`);
        if (squareEl) {
            squareEl.classList.add("selected-square");
        }
        return;
    }

    if (selectedSquare === square) {
        clearSelection();
        return;
    }

    const from = selectedSquare;
    clearSelection();
    const result = handleUserMove(from, square);
    if (result === "snapback") {
        board.position(chess.fen());
    } else {
        board.position(chess.fen());
    }
};

const parseSolution = (movesString) =>
    movesString
        .split(";")
        .map((move) => move.trim())
        .filter(Boolean)
        .map((move) => {
            const [from, to] = move.split("-");
            return { from, to };
        });

const loadPuzzle = (index) => {
    if (!puzzles.length) {
        return;
    }

    if (solutionTimer) {
        clearInterval(solutionTimer);
        solutionTimer = null;
    }

    currentIndex = (index + puzzles.length) % puzzles.length;
    localStorage.setItem(STORAGE_KEY, currentIndex.toString());

    const puzzle = puzzles[currentIndex];
    const fen = puzzle.fen.trim();
    solution = parseSolution(puzzle.moves);
    solutionIndex = 0;
    userTurn = true;

    chess = new Chess(fen);
    board.position(fen, false);

    updateDetails(puzzle);
    setStatus("Find the best move.", "default");
    clearHighlights();
    clearWrongMarkers();
    clearSuccessMarkers();
    clearSelection();
};

const registerSolved = () => {
    const solved =
        JSON.parse(localStorage.getItem(STORAGE_SOLVED) || "{}") || {};
    solved[currentIndex] = true;
    localStorage.setItem(STORAGE_SOLVED, JSON.stringify(solved));
};

const isExpectedMove = (from, to) => {
    if (!solution[solutionIndex]) {
        return false;
    }
    const expected = solution[solutionIndex];
    return expected.from === from && expected.to === to;
};

const applyMove = (from, to) => {
    const potentialMoves = chess.moves({ verbose: true });
    const legalMove = potentialMoves.find(
        (move) => move.from === from && move.to === to
    );

    if (!legalMove) {
        return null;
    }

    const moveConfig = legalMove.promotion
        ? { from, to, promotion: legalMove.promotion }
        : { from, to };

    return chess.move(moveConfig);
};

const handleUserMove = (from, to) => {
    if (!userTurn) {
        return "snapback";
    }

    if (from === to) {
        return "snapback";
    }

    const move = applyMove(from, to);
    if (!move) {
        setStatus("Illegal move. Try again.", "danger");
        markIncorrect(to);
        return "snapback";
    }

    if (!isExpectedMove(from, to)) {
        chess.undo();
        setStatus("Not the best move. Try again.", "warning");
        markIncorrect(to);
        return "snapback";
    }

    solutionIndex += 1;
    userTurn = false;
    highlightMove({ from, to });

    if (solutionIndex >= solution.length) {
        setStatus("Puzzle solved!", "success");
        registerSolved();
        userTurn = false;
        markSolved(to);
        window.setTimeout(() => loadPuzzle(currentIndex + 1), 1000);
        return undefined;
    }

    setStatus("Great! Opponent replies…", "default");
    window.setTimeout(() => {
        const reply = solution[solutionIndex];
        if (reply) {
            applyMove(reply.from, reply.to);
            solutionIndex += 1;
            board.position(chess.fen());
            highlightMove(reply);
            if (solutionIndex >= solution.length) {
                setStatus("Puzzle solved!", "success");
                registerSolved();
                markSolved(reply.to);
                window.setTimeout(() => loadPuzzle(currentIndex + 1), 1000);
            } else {
                userTurn = true;
                setStatus("Your move.", "default");
            }
        }
    }, 600);

    return undefined;
};

const showSolution = () => {
    if (!solution.length) {
        return;
    }

    if (solutionTimer) {
        clearInterval(solutionTimer);
    }

    const puzzle = puzzles[currentIndex];
    const fen = puzzle.fen.trim();
    chess = new Chess(fen);
    board.position(fen, false);
    solutionIndex = 0;
    userTurn = false;
    setStatus("Showing solution…", "default");

    solutionTimer = window.setInterval(() => {
        if (solutionIndex >= solution.length) {
            clearInterval(solutionTimer);
            solutionTimer = null;
            setStatus("Solution complete. Try the next puzzle.", "success");
            userTurn = true;
            return;
        }

        const move = solution[solutionIndex];
        applyMove(move.from, move.to);
        board.position(chess.fen());
        highlightMove(move);
        solutionIndex += 1;
    }, 800);
};

const initBoard = () => {
    board = Chessboard("board", {
        position: "start",
        draggable: true,
        pieceTheme: "assets/pieces/wikipedia/{piece}.png",
        onDragStart: (_source, piece) => {
            clearSelection();
            if (!chess || !userTurn) {
                return false;
            }
            if (chess.turn() === "w" && piece.startsWith("b")) {
                return false;
            }
            if (chess.turn() === "b" && piece.startsWith("w")) {
                return false;
            }
            return true;
        },
        onDrop: (from, to) => handleUserMove(from, to),
        onSnapEnd: () => {
            if (chess) {
                board.position(chess.fen());
            }
        },
    });
    board.resize();
};

const loadPuzzles = async () => {
    const response = await fetch("data/problems.json");
    const data = await response.json();
    puzzles = data.problems || [];

    if (!puzzles.length) {
        setStatus("No puzzles available.", "danger");
        return;
    }

    const storedIndex = Number(localStorage.getItem(STORAGE_KEY));
    if (!Number.isNaN(storedIndex)) {
        currentIndex = storedIndex;
    }

    loadPuzzle(currentIndex);
};

const attachEvents = () => {
    prevPuzzleBtn.addEventListener("click", () => loadPuzzle(currentIndex - 1));
    nextPuzzleBtn.addEventListener("click", () => loadPuzzle(currentIndex + 1));
    randomPuzzleBtn.addEventListener("click", () =>
        loadPuzzle(Math.floor(Math.random() * puzzles.length))
    );
    resetPuzzleBtn.addEventListener("click", () => loadPuzzle(currentIndex));
    flipBoardBtn.addEventListener("click", () => board.flip());
    showSolutionBtn.addEventListener("click", showSolution);
    window.addEventListener("resize", () => board.resize());

    boardElement.addEventListener("click", (event) => {
        const squareEl = event.target.closest(".square-55d63");
        if (!squareEl || !boardElement.contains(squareEl)) {
            return;
        }
        const square = squareEl.getAttribute("data-square");
        if (square) {
            handleSquareClick(square);
        }
    });

    window.addEventListener("online", setOfflineStatus);
    window.addEventListener("offline", setOfflineStatus);
};

const registerServiceWorker = () => {
    if ("serviceWorker" in navigator) {
        navigator.serviceWorker.register("service-worker.js");
    }
};

initBoard();
setOfflineStatus();
attachEvents();
loadPuzzles();
registerServiceWorker();
