// Configuración determinista de dificultad
const LEVELS = [
    { id: 1, targetScore: 1000, moves: 15, types: 5, bg: "linear-gradient(-45deg, #ff9a9e, #fecfef, #a1c4fd, #c2e9fb)" },
    { id: 2, targetScore: 2500, moves: 18, types: 5, bg: "linear-gradient(-45deg, #a18cd1, #fbc2eb, #fad0c4, #ffd1ff)" },
    { id: 3, targetScore: 3500, moves: 20, types: 6, bg: "linear-gradient(-45deg, #84fab0, #8fd3f4, #a1c4fd, #c2e9fb)" },
    { id: 4, targetScore: 5000, moves: 22, types: 6, bg: "linear-gradient(-45deg, #fccb90, #d57eeb)" },
    { id: 5, targetScore: 7000, moves: 25, types: 7, bg: "linear-gradient(-45deg, #ff0844, #ffb199)" },
    { id: 6, targetScore: 10000, moves: 28, types: 7, bg: "linear-gradient(-45deg, #4facfe, #00f2fe)" }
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
    evaluateMatches() {
        let matches = new Set();
        let match4PlusCoords = new Set(); // Coordenadas que formaron cadenas >= 4

        // Evaluar vectores horizontales
        for (let y = 0; y < this.size; y++) {
            let matchLength = 1;
            for (let x = 1; x < this.size; x++) {
                let curr = this.grid[y][x];
                let prev = this.grid[y][x - 1];

                if (curr && prev && curr.type === prev.type) {
                    matchLength++;
                } else {
                    if (matchLength >= 3) {
                        for (let i = 1; i <= matchLength; i++) {
                            let coord = `${y},${x - i}`;
                            matches.add(coord);
                            if (matchLength >= 4) match4PlusCoords.add(coord);
                        }
                    }
                    matchLength = 1;
                }
            }
            if (matchLength >= 3) {
                for (let i = 1; i <= matchLength; i++) {
                    let coord = `${y},${this.size - i}`;
                    matches.add(coord);
                    if (matchLength >= 4) match4PlusCoords.add(coord);
                }
            }
        }

        // Evaluar vectores verticales
        for (let x = 0; x < this.size; x++) {
            let matchLength = 1;
            for (let y = 1; y < this.size; y++) {
                let curr = this.grid[y][x];
                let prev = this.grid[y - 1][x];

                if (curr && prev && curr.type === prev.type) {
                    matchLength++;
                } else {
                    if (matchLength >= 3) {
                        for (let i = 1; i <= matchLength; i++) {
                            let coord = `${y - i},${x}`;
                            matches.add(coord);
                            if (matchLength >= 4) match4PlusCoords.add(coord);
                        }
                    }
                    matchLength = 1;
                }
            }
            if (matchLength >= 3) {
                for (let i = 1; i <= matchLength; i++) {
                    let coord = `${this.size - i},${x}`;
                    matches.add(coord);
                    if (matchLength >= 4) match4PlusCoords.add(coord);
                }
            }
        }

        return {
            destroySet: matches,
            specials: match4PlusCoords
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

        this.state = new BoardState(10, this.config.types);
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

                if (innerCandy) {
                    if (isSpecial) innerCandy.classList.add('candy-match4');
                    else innerCandy.classList.add('candy-pop');
                }

                setTimeout(() => {
                    if (el.parentNode) el.parentNode.removeChild(el);
                }, isSpecial ? 400 : 200); // Dar más tiempo a la animación special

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

                    // Asignación fluida al Grid. CSS calc resuelve la matemática de la resolución.
                    el.style.transform = `translate(calc(var(--step) * ${x}), calc(var(--step) * ${y}))`;
                    el.dataset.y = y;
                    el.dataset.x = x;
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

        this.state.swap(y1, x1, y2, x2);
        this.syncDOM();
        await this.delay(300);

        let result = this.state.evaluateMatches();

        if (result.destroySet.size === 0) {
            this.state.swap(y1, x1, y2, x2);
            this.syncDOM();
            await this.delay(300);
            this.isLock = false;
        } else {
            this.moves--;
            this.uiMoves.textContent = this.moves;
            await this.resolveCascades();
        }
    }

    async resolveCascades() {
        let result = this.state.evaluateMatches();
        let comboMultiplier = 1;

        while (result.destroySet.size > 0) {
            // Bonificación algorítmica: Match-4 otorga más base, Combos multiplican.
            let match4Count = result.specials.size;
            let baseScore = (result.destroySet.size * 10) + (match4Count * 25);
            this.score += baseScore * comboMultiplier;

            for (let coord of result.destroySet) {
                let [y, x] = coord.split(',').map(Number);
                this.state.grid[y][x] = null;
            }

            // Pasar data para activar animaciones condicionales (ej. Shockwave)
            this.syncDOM({ specials: result.specials });

            // Si hay especiales, esperamos más a que termine su animación CSS
            await this.delay(result.specials.size > 0 ? 400 : 250);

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

        this.initGridBackground();
        this.bindEvents();
    }

    initGridBackground() {
        const bgElement = document.getElementById('grid-bg');
        for (let i = 0; i < 100; i++) {
            let cell = document.createElement('div');
            cell.className = 'cell-bg';
            bgElement.appendChild(cell);
        }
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