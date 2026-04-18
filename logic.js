const boxes = Array.from(document.querySelectorAll(".box"));
const statusText = document.getElementById("tog");
const resetButton = document.getElementById("reset-btn");
const resultOverlay = document.getElementById("result-overlay");
const winnerText = document.getElementById("winner-text");
const playAgainButton = document.getElementById("play-again-btn");

let currentTurn = "W";
let selectedSquareId = null;
let legalTargets = [];
let gameOver = false;

function parseSquareId(id) {
    return {
        row: Number(id[1]),
        col: Number(id.slice(2))
    };
}

function getSquareId(row, col) {
    return `b${row}${String(col).padStart(2, "0")}`;
}

function isInsideBoard(row, col) {
    return row >= 1 && row <= 8 && col >= 1 && col <= 8;
}

function squareColor(row, col) {
    return (row + col) % 2 === 0 ? "rgb(232 235 239)" : "rgb(125 135 150)";
}

function getBox(row, col) {
    return document.getElementById(getSquareId(row, col));
}

function getStoredPiece(box) {
    return box.dataset.piece || "";
}

function setStoredPiece(box, piece) {
    box.dataset.piece = piece || "";
}

function initializeBoardState() {
    boxes.forEach((box) => {
        setStoredPiece(box, box.textContent.trim());
    });
}

function renderBoard() {
    boxes.forEach((box) => {
        const piece = getStoredPiece(box);

        if (!piece) {
            box.innerHTML = "";
            box.style.cursor = "pointer";
            return;
        }

        const pawnClass = piece.endsWith("pawn") ? " all-pawn" : "";
        box.innerHTML = `${piece} <img class="all-img${pawnClass}" src="${piece}.png" alt="${piece}">`;
        box.style.cursor = "pointer";
    });
}

function colorBoard() {
    boxes.forEach((box) => {
        const { row, col } = parseSquareId(box.id);
        box.style.backgroundColor = squareColor(row, col);
    });
}

function clearSelection() {
    selectedSquareId = null;
    legalTargets = [];
    colorBoard();
}

function getBoardState() {
    const board = [];

    for (let row = 1; row <= 8; row++) {
        const currentRow = [];
        for (let col = 1; col <= 8; col++) {
            currentRow.push(getStoredPiece(getBox(row, col)));
        }
        board.push(currentRow);
    }

    return board;
}

function getPieceFromBoard(board, row, col) {
    if (!isInsideBoard(row, col)) {
        return "";
    }

    return board[row - 1][col - 1];
}

function setPieceOnBoard(board, row, col, piece) {
    board[row - 1][col - 1] = piece;
}

function cloneBoard(board) {
    return board.map((row) => [...row]);
}

function getPieceColor(piece) {
    return piece ? piece[0] : "";
}

function getPieceType(piece) {
    return piece ? piece.slice(1) : "";
}

function isEnemyPiece(piece, color) {
    return piece && getPieceColor(piece) !== color;
}

function isFriendlyPiece(piece, color) {
    return piece && getPieceColor(piece) === color;
}

function findKing(board, color) {
    for (let row = 1; row <= 8; row++) {
        for (let col = 1; col <= 8; col++) {
            if (getPieceFromBoard(board, row, col) === `${color}king`) {
                return { row, col };
            }
        }
    }

    return null;
}

function addSlidingMoves(board, row, col, color, directions, moves, forAttack = false) {
    directions.forEach(([rowStep, colStep]) => {
        let nextRow = row + rowStep;
        let nextCol = col + colStep;

        while (isInsideBoard(nextRow, nextCol)) {
            const targetPiece = getPieceFromBoard(board, nextRow, nextCol);

            if (!targetPiece) {
                moves.push({ row: nextRow, col: nextCol });
            } else {
                if (!isFriendlyPiece(targetPiece, color)) {
                    moves.push({ row: nextRow, col: nextCol });
                }

                if (forAttack || targetPiece) {
                    break;
                }
            }

            nextRow += rowStep;
            nextCol += colStep;
        }
    });
}

function getPseudoMoves(board, row, col, forAttack = false) {
    const piece = getPieceFromBoard(board, row, col);

    if (!piece) {
        return [];
    }

    const color = getPieceColor(piece);
    const type = getPieceType(piece);
    const moves = [];

    if (type === "pawn") {
        const direction = color === "W" ? 1 : -1;
        const startRow = color === "W" ? 2 : 7;
        const oneStepRow = row + direction;

        if (!forAttack && isInsideBoard(oneStepRow, col) && !getPieceFromBoard(board, oneStepRow, col)) {
            moves.push({ row: oneStepRow, col });

            const twoStepRow = row + direction * 2;
            if (row === startRow && !getPieceFromBoard(board, twoStepRow, col)) {
                moves.push({ row: twoStepRow, col });
            }
        }

        [-1, 1].forEach((offset) => {
            const targetRow = row + direction;
            const targetCol = col + offset;

            if (!isInsideBoard(targetRow, targetCol)) {
                return;
            }

            if (forAttack) {
                moves.push({ row: targetRow, col: targetCol });
                return;
            }

            const targetPiece = getPieceFromBoard(board, targetRow, targetCol);
            if (targetPiece && isEnemyPiece(targetPiece, color)) {
                moves.push({ row: targetRow, col: targetCol });
            }
        });
    }

    if (type === "knight") {
        const jumps = [
            [2, 1], [2, -1], [-2, 1], [-2, -1],
            [1, 2], [1, -2], [-1, 2], [-1, -2]
        ];

        jumps.forEach(([rowStep, colStep]) => {
            const targetRow = row + rowStep;
            const targetCol = col + colStep;

            if (!isInsideBoard(targetRow, targetCol)) {
                return;
            }

            const targetPiece = getPieceFromBoard(board, targetRow, targetCol);
            if (!isFriendlyPiece(targetPiece, color)) {
                moves.push({ row: targetRow, col: targetCol });
            }
        });
    }

    if (type === "bishop" || type === "queen") {
        addSlidingMoves(
            board,
            row,
            col,
            color,
            [[1, 1], [1, -1], [-1, 1], [-1, -1]],
            moves,
            forAttack
        );
    }

    if (type === "rook" || type === "queen") {
        addSlidingMoves(
            board,
            row,
            col,
            color,
            [[1, 0], [-1, 0], [0, 1], [0, -1]],
            moves,
            forAttack
        );
    }

    if (type === "king") {
        for (let rowStep = -1; rowStep <= 1; rowStep++) {
            for (let colStep = -1; colStep <= 1; colStep++) {
                if (rowStep === 0 && colStep === 0) {
                    continue;
                }

                const targetRow = row + rowStep;
                const targetCol = col + colStep;

                if (!isInsideBoard(targetRow, targetCol)) {
                    continue;
                }

                const targetPiece = getPieceFromBoard(board, targetRow, targetCol);
                if (!isFriendlyPiece(targetPiece, color)) {
                    moves.push({ row: targetRow, col: targetCol });
                }
            }
        }
    }

    return moves;
}

function isSquareAttacked(board, row, col, attackerColor) {
    for (let sourceRow = 1; sourceRow <= 8; sourceRow++) {
        for (let sourceCol = 1; sourceCol <= 8; sourceCol++) {
            const piece = getPieceFromBoard(board, sourceRow, sourceCol);

            if (!piece || getPieceColor(piece) !== attackerColor) {
                continue;
            }

            const attacks = getPseudoMoves(board, sourceRow, sourceCol, true);
            if (attacks.some((move) => move.row === row && move.col === col)) {
                return true;
            }
        }
    }

    return false;
}

function simulateMove(board, fromRow, fromCol, toRow, toCol) {
    const nextBoard = cloneBoard(board);
    const movingPiece = getPieceFromBoard(nextBoard, fromRow, fromCol);

    setPieceOnBoard(nextBoard, fromRow, fromCol, "");
    setPieceOnBoard(nextBoard, toRow, toCol, movingPiece);

    if (movingPiece === "Wpawn" && toRow === 8) {
        setPieceOnBoard(nextBoard, toRow, toCol, "Wqueen");
    }

    if (movingPiece === "Bpawn" && toRow === 1) {
        setPieceOnBoard(nextBoard, toRow, toCol, "Bqueen");
    }

    return nextBoard;
}

function getLegalMoves(board, row, col) {
    const piece = getPieceFromBoard(board, row, col);

    if (!piece) {
        return [];
    }

    const color = getPieceColor(piece);
    const enemyColor = color === "W" ? "B" : "W";

    return getPseudoMoves(board, row, col, false).filter((move) => {
        const targetPiece = getPieceFromBoard(board, move.row, move.col);

        if (targetPiece === `${enemyColor}king`) {
            return false;
        }

        const nextBoard = simulateMove(board, row, col, move.row, move.col);
        const kingPosition = findKing(nextBoard, color);

        if (!kingPosition) {
            return false;
        }

        return !isSquareAttacked(nextBoard, kingPosition.row, kingPosition.col, enemyColor);
    });
}

function highlightSelection(fromId, moves) {
    clearSelection();
    selectedSquareId = fromId;
    legalTargets = moves.map((move) => getSquareId(move.row, move.col));

    const sourceBox = document.getElementById(fromId);
    sourceBox.style.backgroundColor = "blue";

    legalTargets.forEach((targetId) => {
        document.getElementById(targetId).style.backgroundColor = "greenyellow";
    });
}

function promoteIfNeeded(box) {
    const piece = getStoredPiece(box);
    const { row } = parseSquareId(box.id);

    if (piece === "Wpawn" && row === 8) {
        setStoredPiece(box, "Wqueen");
    }

    if (piece === "Bpawn" && row === 1) {
        setStoredPiece(box, "Bqueen");
    }
}

function updateTurnText() {
    statusText.innerText = currentTurn === "W" ? "White's Turn" : "Black's Turn";
}

function isKingInCheck(board, color) {
    const enemyColor = color === "W" ? "B" : "W";
    const kingPosition = findKing(board, color);

    if (!kingPosition) {
        return false;
    }

    return isSquareAttacked(board, kingPosition.row, kingPosition.col, enemyColor);
}

function hasAnyLegalMove(board, color) {
    for (let row = 1; row <= 8; row++) {
        for (let col = 1; col <= 8; col++) {
            const piece = getPieceFromBoard(board, row, col);

            if (!piece || getPieceColor(piece) !== color) {
                continue;
            }

            if (getLegalMoves(board, row, col).length > 0) {
                return true;
            }
        }
    }

    return false;
}

function showWinner(winnerColor) {
    gameOver = true;
    winnerText.innerText = winnerColor === "W" ? "White Wins" : "Black Wins";
    statusText.innerText = "Checkmate";
    resultOverlay.classList.remove("hidden");
}

function evaluateGameState() {
    const board = getBoardState();

    if (isKingInCheck(board, currentTurn) && !hasAnyLegalMove(board, currentTurn)) {
        const winnerColor = currentTurn === "W" ? "B" : "W";
        showWinner(winnerColor);
    }
}

function movePiece(fromId, toId) {
    const fromBox = document.getElementById(fromId);
    const toBox = document.getElementById(toId);
    const movingPiece = getStoredPiece(fromBox);

    setStoredPiece(fromBox, "");
    setStoredPiece(toBox, movingPiece);
    promoteIfNeeded(toBox);

    renderBoard();
    currentTurn = currentTurn === "W" ? "B" : "W";
    updateTurnText();
    clearSelection();
    evaluateGameState();
}

function handleSquareClick(clickedBox) {
    if (gameOver) {
        return;
    }

    const clickedPiece = getStoredPiece(clickedBox);
    const clickedColor = getPieceColor(clickedPiece);
    const board = getBoardState();

    if (selectedSquareId && legalTargets.includes(clickedBox.id)) {
        movePiece(selectedSquareId, clickedBox.id);
        return;
    }

    if (!clickedPiece || clickedColor !== currentTurn) {
        clearSelection();
        return;
    }

    const { row, col } = parseSquareId(clickedBox.id);
    const moves = getLegalMoves(board, row, col);

    if (moves.length === 0) {
        clearSelection();
        clickedBox.style.backgroundColor = "blue";
        return;
    }

    highlightSelection(clickedBox.id, moves);
}

resetButton.addEventListener("click", () => {
    location.reload();
});

playAgainButton.addEventListener("click", () => {
    location.reload();
});

initializeBoardState();
renderBoard();
colorBoard();
updateTurnText();

boxes.forEach((box) => {
    box.addEventListener("click", () => {
        handleSquareClick(box);
    });
});
