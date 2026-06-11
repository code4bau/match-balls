// Configuración determinista de dificultad
const LEVELS = [
    { id: 1, targetScore: 1000, moves: 15, types: 5, size: 5, bg: "linear-gradient(135deg, #1f0545, #4a158c, #3a1078, #2b0e5e)" },
    { id: 2, targetScore: 2500, moves: 18, types: 5, size: 5, bg: "linear-gradient(135deg, #2a0845, #6441A5)" },
    { id: 3, targetScore: 3500, moves: 20, types: 6, size: 6, bg: "linear-gradient(135deg, #0f2027, #203a43, #2c5364)" },
    { id: 4, targetScore: 5000, moves: 22, types: 6, size: 7, bg: "linear-gradient(135deg, #301847, #C06C84, #6C5B7B)" },
    { id: 5, targetScore: 7000, moves: 25, types: 7, size: 8, bg: "linear-gradient(135deg, #141E30, #243B55)" },
    { id: 6, targetScore: 10000, moves: 28, types: 7, size: 10, bg: "linear-gradient(135deg, #360033, #0b8793)" }
];

class BoardState {
    constructor(size = 10, types = 5) {
        this.size = size;
        this.types = types;
        this.idCounter = 0;
        this.grid = this.initializeGrid();
    }

    createCandy(type = null) {
        if (!type) type = Math.floor(Math.random() * this.types) + 1;
        return { id: `c_${this.idCounter++}`, type: type };
    }

    initializeGrid() {
        let grid = [];
        for (let y = 0; y < this.size; y++) {
            let row = [];
            for (let x = 0; x < this.size; x++) {
                let type;
                do {
                    type = Math.floor(Math.random() * this.types) + 1;
                } while (
                    (x >= 2 && row[x - 1] && row[x - 2] && row[x - 1].type === type && row[x - 2].type === type) ||
                    (y >= 2 && grid[y - 1][x] && grid[y - 2][x] && grid[y - 1][x].type === type && grid[y - 2][x].type === type)
                );
                row.push(this.createCandy(type));
            }
            grid.push(row);
        }
        return grid;
    }

    // Devuelve un objeto evaluado para detectar O(N) la magnitud del match
    evaluateMatches(swapCoords = null) {
        let matches = new Set();
        let match4PlusCoords = new Set();
        let discoSpawns = new Set();
        let rowBlasts = new Set();
        let colBlasts = new Set();

        // Evaluar vectores horizontales
        for (let y = 0; y < this.size; y++) {
            let matchLength = 1;
            for (let x = 1; x < this.size; x++) {
                let curr = this.grid[y][x];
                let prev = this.grid[y][x - 1];

                if (curr && prev && curr.type === prev.type && curr.type !== 'disco') {
                    matchLength++;
                } else {
                    if (matchLength >= 3) {
                        if (matchLength === 4) {
                            rowBlasts.add(y);
                        } else if (matchLength >= 5) {
                            let spawnX = x - Math.floor(matchLength / 2) - 1;
                            if (swapCoords && swapCoords.y === y && swapCoords.x >= x - matchLength && swapCoords.x < x) {
                                spawnX = swapCoords.x;
                            }
                            discoSpawns.add(`${y},${spawnX}`);
                        }
                        for (let i = 1; i <= matchLength; i++) {
                            matches.add(`${y},${x - i}`);
                        }
                    }
                    matchLength = 1;
                }
            }
            if (matchLength >= 3) {
                if (matchLength === 4) {
                    rowBlasts.add(y);
                } else if (matchLength >= 5) {
                    let spawnX = this.size - Math.floor(matchLength / 2) - 1;
                    if (swapCoords && swapCoords.y === y && swapCoords.x >= this.size - matchLength && swapCoords.x < this.size) {
                        spawnX = swapCoords.x;
                    }
                    discoSpawns.add(`${y},${spawnX}`);
                }
                for (let i = 1; i <= matchLength; i++) {
                    matches.add(`${y},${this.size - i}`);
                }
            }
        }

        // Evaluar vectores verticales
        for (let x = 0; x < this.size; x++) {
            let matchLength = 1;
            for (let y = 1; y < this.size; y++) {
                let curr = this.grid[y][x];
                let prev = this.grid[y - 1][x];

                if (curr && prev && curr.type === prev.type && curr.type !== 'disco') {
                    matchLength++;
                } else {
                    if (matchLength >= 3) {
                        if (matchLength === 4) {
                            colBlasts.add(x);
                        } else if (matchLength >= 5) {
                            let spawnY = y - Math.floor(matchLength / 2) - 1;
                            if (swapCoords && swapCoords.x === x && swapCoords.y >= y - matchLength && swapCoords.y < y) {
                                spawnY = swapCoords.y;
                            }
                            discoSpawns.add(`${spawnY},${x}`);
                        }
                        for (let i = 1; i <= matchLength; i++) {
                            matches.add(`${y - i},${x}`);
                        }
                    }
                    matchLength = 1;
                }
            }
            if (matchLength >= 3) {
                if (matchLength === 4) {
                    colBlasts.add(x);
                } else if (matchLength >= 5) {
                    let spawnY = this.size - Math.floor(matchLength / 2) - 1;
                    if (swapCoords && swapCoords.x === x && swapCoords.y >= this.size - matchLength && swapCoords.y < this.size) {
                        spawnY = swapCoords.y;
                    }
                    discoSpawns.add(`${spawnY},${x}`);
                }
                for (let i = 1; i <= matchLength; i++) {
                    matches.add(`${this.size - i},${x}`);
                }
            }
        }

        let splashes = new Set();
        // Aplicar explosions para match-4
        for (let r of rowBlasts) {
            for (let yr = r - 1; yr <= r + 1; yr++) {
                if (yr >= 0 && yr < this.size) {
                    for (let x = 0; x < this.size; x++) {
                        if (this.grid[yr][x]) {
                            let coord = `${yr},${x}`;
                            if (!discoSpawns.has(coord)) {
                                matches.add(coord);
                                splashes.add(coord);
                            }
                        }
                    }
                }
            }
        }

        for (let c of colBlasts) {
            for (let xc = c - 1; xc <= c + 1; xc++) {
                if (xc >= 0 && xc < this.size) {
                    for (let y = 0; y < this.size; y++) {
                        if (this.grid[y][xc]) {
                            let coord = `${y},${xc}`;
                            if (!discoSpawns.has(coord)) {
                                matches.add(coord);
                                splashes.add(coord);
                            }
                        }
                    }
                }
            }
        }

        // Remover discoSpawns de matches para que no se destruyan
        for (let coord of discoSpawns) {
            matches.delete(coord);
        }

        return {
            destroySet: matches,
            specials: match4PlusCoords,
            splashes: splashes,
            discos: discoSpawns
        };
    }

    swap(y1, x1, y2, x2) {
        let temp = this.grid[y1][x1];
        this.grid[y1][x1] = this.grid[y2][x2];
        this.grid[y2][x2] = temp;
    }

    applyGravity() {
        for (let x = 0; x < this.size; x++) {
            let availableElements = [];
            for (let y = this.size - 1; y >= 0; y--) {
                if (this.grid[y][x] !== null) {
                    availableElements.push(this.grid[y][x]);
                }
            }

            while (availableElements.length < this.size) {
                availableElements.push(this.createCandy());
            }

            for (let y = this.size - 1; y >= 0; y--) {
                this.grid[y][x] = availableElements[this.size - 1 - y];
            }
        }
    }
}

class GameController {
    constructor(levelConfig, onLevelEnd) {
        this.config = levelConfig;
        this.onLevelEnd = onLevelEnd;

        this.state = new BoardState(this.config.size || 10, this.config.types);
        this.candiesLayer = document.getElementById('candies-layer');
        this.uiScore = document.getElementById('ui-score');
        this.uiMoves = document.getElementById('ui-moves');

        this.score = 0;
        this.moves = this.config.moves;
        this.selectedCoords = null;
        this.isLock = false;
        this.domMap = new Map();

        this.initUI();
        this.syncDOM();
    }

    initUI() {
        document.getElementById('ui-level').textContent = `Nivel ${this.config.id}`;
        document.getElementById('ui-target').textContent = this.config.targetScore;
        this.uiScore.textContent = this.score;
        this.uiMoves.textContent = this.moves;
        document.body.style.background = this.config.bg;
        document.body.style.backgroundSize = "400% 400%";

        let gridSize = this.config.size || 10;
        document.documentElement.style.setProperty('--grid-size', gridSize);
        
        const bgElement = document.getElementById('grid-bg');
        bgElement.innerHTML = '';
        for (let i = 0; i < gridSize * gridSize; i++) {
            let cell = document.createElement('div');
            cell.className = 'cell-bg';
            bgElement.appendChild(cell);
        }
    }

    syncDOM(destructionData = null) {
        this.uiScore.textContent = this.score;
        this.uiMoves.textContent = this.moves;

        let currentIds = new Set();
        for (let y = 0; y < this.state.size; y++) {
            for (let x = 0; x < this.state.size; x++) {
                let candyData = this.state.grid[y][x];
                if (candyData) currentIds.add(candyData.id);
            }
        }

        // Gestión de destrucción de nodos
        for (let [id, el] of this.domMap.entries()) {
            if (!currentIds.has(id)) {
                let innerCandy = el.querySelector('.candy');

                // Determinar tipo de animación de destrucción
                let isSpecial = false;
                if (destructionData && destructionData.specials) {
                    let y = el.dataset.y, x = el.dataset.x;
                    if (destructionData.specials.has(`${y},${x}`)) isSpecial = true;
                }

                let isSplash = false;
                if (destructionData && destructionData.splashes) {
                    let y = el.dataset.y, x = el.dataset.x;
                    if (destructionData.splashes.has(`${y},${x}`)) isSplash = true;
                }

                if (innerCandy) {
                    if (isSplash) innerCandy.classList.add('candy-splash');
                    else if (isSpecial) innerCandy.classList.add('candy-match4');
                    else innerCandy.classList.add('candy-pop');
                }

                setTimeout(() => {
                    if (el.parentNode) el.parentNode.removeChild(el);
                }, isSplash ? 500 : (isSpecial ? 400 : 200));

                this.domMap.delete(id);
            }
        }

        // Creación y actualización topológica fluida
        for (let y = 0; y < this.state.size; y++) {
            for (let x = 0; x < this.state.size; x++) {
                let candyData = this.state.grid[y][x];
                if (candyData) {
                    let el = this.domMap.get(candyData.id);
                    if (!el) {
                        el = document.createElement('div');
                        el.className = 'candy-container';
                        el.dataset.id = candyData.id;

                        let visual = document.createElement('div');
                        visual.className = `candy candy-${candyData.type}`;
                        el.appendChild(visual);

                        // Injection inicial desde el tope (Y negativo) usando calc para responsiveness
                        el.style.transform = `translate(calc(var(--step) * ${x}), -100%)`;
                        el.addEventListener('pointerdown', (e) => { e.preventDefault(); this.handleInteraction(candyData.id); });

                        this.candiesLayer.appendChild(el);
                        this.domMap.set(candyData.id, el);
                        el.offsetHeight;
                    }

                    el.style.transform = `translate(calc(var(--step) * ${x}), calc(var(--step) * ${y}))`;
                    el.dataset.y = y;
                    el.dataset.x = x;
                    
                    let visual = el.querySelector('.candy');
                    if (visual && !visual.className.includes(`candy-${candyData.type}`)) {
                        visual.className = `candy candy-${candyData.type}`;
                    }
                }
            }
        }
    }

    handleInteraction(id) {
        if (this.isLock || this.moves <= 0) return;

        let el = this.domMap.get(id);
        if (!el) return;

        let y = parseInt(el.dataset.y);
        let x = parseInt(el.dataset.x);

        if (!this.selectedCoords) {
            this.selectedCoords = { y, x, el };
            el.classList.add('selected');
        } else {
            let prev = this.selectedCoords;
            prev.el.classList.remove('selected');
            this.selectedCoords = null;

            let distance = Math.abs(prev.y - y) + Math.abs(prev.x - x);
            if (distance === 1) {
                this.executeSwap(prev.y, prev.x, y, x);
            } else {
                this.selectedCoords = { y, x, el };
                el.classList.add('selected');
            }
        }
    }

    async executeSwap(y1, x1, y2, x2) {
        this.isLock = true;

        let c1 = this.state.grid[y1][x1];
        let c2 = this.state.grid[y2][x2];

        // Manejar interacción con Disco Ball
        if (c1 && c2 && (c1.type === 'disco' || c2.type === 'disco')) {
            this.state.swap(y1, x1, y2, x2);
            this.syncDOM();
            await this.delay(300);

            let matches = new Set();
            if (c1.type === 'disco' && c2.type === 'disco') {
                // Doble Disco -> Destruye todo el tablero
                for (let y = 0; y < this.state.size; y++) {
                    for (let x = 0; x < this.state.size; x++) {
                        if (this.state.grid[y][x]) matches.add(`${y},${x}`);
                    }
                }
            } else {
                // Disco + Color -> Destruye todo de ese color
                let targetColor = c1.type === 'disco' ? c2.type : c1.type;
                for (let y = 0; y < this.state.size; y++) {
                    for (let x = 0; x < this.state.size; x++) {
                        let c = this.state.grid[y][x];
                        if (c && (c.type === targetColor || c.type === 'disco')) {
                            matches.add(`${y},${x}`);
                        }
                    }
                }
            }

            this.moves--;
            this.uiMoves.textContent = this.moves;
            this.score += matches.size * 50 + 1500; // Bonus por disco

            for (let coord of matches) {
                let [y, x] = coord.split(',').map(Number);
                this.state.grid[y][x] = null;
            }

            this.syncDOM({ splashes: matches });
            await this.delay(500);

            this.state.applyGravity();
            this.syncDOM();
            await this.delay(350);

            await this.resolveCascades();
            return;
        }

        this.state.swap(y1, x1, y2, x2);
        this.syncDOM();
        await this.delay(300);

        let result = this.state.evaluateMatches({ y1, x1, y2, x2 });

        if (result.destroySet.size === 0 && result.discos.size === 0) {
            this.state.swap(y1, x1, y2, x2);
            this.syncDOM();
            await this.delay(300);
            this.isLock = false;
        } else {
            this.moves--;
            this.uiMoves.textContent = this.moves;
            await this.resolveCascades(result);
        }
    }

    async resolveCascades(initialResult = null) {
        let result = initialResult || this.state.evaluateMatches();
        let comboMultiplier = 1;

        while (result.destroySet.size > 0 || result.discos.size > 0) {
            let match4Count = result.splashes ? result.splashes.size : 0;
            let discoCount = result.discos ? result.discos.size : 0;
            let baseScore = (result.destroySet.size * 10) + (match4Count * 25) + (discoCount * 500);
            this.score += baseScore * comboMultiplier;

            // Cambiar tipos a disco
            if (result.discos) {
                for (let coord of result.discos) {
                    let [y, x] = coord.split(',').map(Number);
                    if (this.state.grid[y][x]) {
                        this.state.grid[y][x].type = 'disco';
                    }
                }
            }

            for (let coord of result.destroySet) {
                let [y, x] = coord.split(',').map(Number);
                this.state.grid[y][x] = null;
            }

            this.syncDOM({ specials: result.specials, splashes: result.splashes });

            await this.delay(result.splashes && result.splashes.size > 0 ? 500 : 250);

            this.state.applyGravity();
            this.syncDOM();
            await this.delay(350);

            result = this.state.evaluateMatches();
            comboMultiplier++;
        }

        this.checkWinCondition();
    }

    checkWinCondition() {
        if (this.score >= this.config.targetScore) {
            this.onLevelEnd(true);
        } else if (this.moves <= 0) {
            this.onLevelEnd(false);
        } else {
            this.isLock = false;
        }
    }

    destroy() {
        this.candiesLayer.innerHTML = '';
        this.domMap.clear();
    }

    delay(ms) {
        return new Promise(r => setTimeout(r, ms));
    }
}

class AppManager {
    constructor() {
        // Persistencia del estado
        this.unlockedLevel = parseInt(localStorage.getItem('matchBalls_unlocked')) || 1;
        this.currentLevelIndex = 0;
        this.activeGame = null;

        this.screens = {
            start: document.getElementById('screen-start'),
            levels: document.getElementById('screen-levels'),
            game: document.getElementById('screen-game')
        };

        this.modalResult = document.getElementById('modal-result');

        this.bindEvents();
    }

    bindEvents() {
        document.getElementById('btn-to-levels').addEventListener('click', () => {
            this.renderLevelMenu();
            this.showScreen('levels');
        });

        document.getElementById('btn-back-home').addEventListener('click', () => {
            this.showScreen('start');
        });

        document.getElementById('btn-back-levels').addEventListener('click', () => {
            if (this.activeGame) this.activeGame.destroy();
            this.renderLevelMenu();
            this.showScreen('levels');
        });

        document.getElementById('btn-next').addEventListener('click', () => {
            this.modalResult.classList.remove('active');
            let action = document.getElementById('btn-next').dataset.action;

            if (action === 'next') {
                this.currentLevelIndex++;
                if (this.currentLevelIndex >= LEVELS.length) {
                    this.showScreen('levels');
                    this.renderLevelMenu();
                    return;
                }
            } else if (action === 'levels') {
                this.showScreen('levels');
                this.renderLevelMenu();
                return;
            }
            this.startLevel();
        });
    }

    renderLevelMenu() {
        const grid = document.getElementById('level-grid');
        grid.innerHTML = '';

        LEVELS.forEach((level, index) => {
            let node = document.createElement('div');
            node.className = 'level-node';
            node.textContent = level.id;

            if (level.id <= this.unlockedLevel) {
                node.addEventListener('click', () => {
                    this.currentLevelIndex = index;
                    this.showScreen('game');
                    this.startLevel();
                });
            } else {
                node.classList.add('locked');
            }
            grid.appendChild(node);
        });
    }

    showScreen(screenName) {
        Object.values(this.screens).forEach(s => s.classList.remove('active'));
        this.screens[screenName].classList.add('active');
    }

    startLevel() {
        if (this.activeGame) this.activeGame.destroy();
        const config = LEVELS[this.currentLevelIndex];
        this.activeGame = new GameController(config, (isWin) => this.handleLevelEnd(isWin));
    }

    handleLevelEnd(isWin) {
        const title = document.getElementById('modal-title');
        const desc = document.getElementById('modal-desc');
        const btn = document.getElementById('btn-next');

        if (isWin) {
            title.textContent = "¡Nivel Superado!";
            title.style.color = "#4caf50";
            desc.textContent = `Puntaje final: ${this.activeGame.score}`;

            // Lógica de progresión y persistencia
            let nextLevelId = LEVELS[this.currentLevelIndex].id + 1;
            if (nextLevelId > this.unlockedLevel && nextLevelId <= LEVELS.length) {
                this.unlockedLevel = nextLevelId;
                localStorage.setItem('matchBalls_unlocked', this.unlockedLevel);
            }

            if (this.currentLevelIndex + 1 >= LEVELS.length) {
                desc.textContent += "\n¡Has completado el juego!";
                btn.textContent = "Ir a Niveles";
                btn.dataset.action = 'levels';
            } else {
                btn.textContent = "Siguiente Nivel";
                btn.dataset.action = 'next';
            }
        } else {
            title.textContent = "Sin Movimientos";
            title.style.color = "#ff4b4b";
            desc.textContent = `Faltaron ${this.activeGame.config.targetScore - this.activeGame.score} pts.`;
            btn.textContent = "Reintentar";
            btn.dataset.action = 'retry';
        }
        this.modalResult.classList.add('active');
    }
}

window.addEventListener('DOMContentLoaded', () => {
    new AppManager();
});