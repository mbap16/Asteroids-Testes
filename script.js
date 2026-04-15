/**
 * Asteroids Arcade - Script de Lógica
 */

const FPS = 60;
const FRICTION = 0.7; // Coeficiente de fricção (0 = sem fricção, 1 = muita)
const SHIP_SIZE = 20;
const SHIP_THRUST = 5; // Aceleração em px/s
const SHIP_TURN_SPEED = 360; // Graus por segundo
const LASER_MAX = 10; // Máximo de lasers na tela
const LASER_SPD = 500; // Velocidade do laser px/s
const LASER_DIST = 0.6; // Distância máx que o laser percorre (fração da tela)
const ASTEROIDS_NUM = 5; // Número inicial de asteroides
const ASTEROIDS_SIZE = 100; // Tamanho inicial (grande)
const ASTEROIDS_SPD = 50; // Velocidade max inicial px/s
const ASTEROIDS_VERT = 10; // Numero médio de vértices
const ASTEROIDS_JAG = 0.4; // Irregularidade (0 = suave, 1 = muito irregular)
const SHOW_BOUNDING = false; // Debugging
const RESET_DELAY = 3; // Segundos de invencibilidade após morte

/** @type {HTMLCanvasElement} */
const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const scoreEl = document.getElementById("score");
const livesEl = document.getElementById("lives");
const msgEl = document.getElementById("msg");
const startScreen = document.getElementById("start-screen");
const startBtn = document.getElementById("start-btn");

// Configuração responsiva
canvas.width = window.innerWidth > 1000 ? 1000 : window.innerWidth;
canvas.height = window.innerHeight > 800 ? 800 : window.innerHeight;

let score, lives, ship, asteroids, lasers, level, gameOver, gameRunning = false;
let boss = null;
let powerActive = false;
let bossAttacked = false; // Flag para asteroides perseguirem o jogador

// Evento de Início
startBtn.addEventListener("click", () => {
    startScreen.classList.add("hidden");
    gameRunning = true;
    initGame();
});

function initGame() {
    score = 0;
    lives = 3;
    level = 0;
    gameOver = false;
    gameRunning = true; // Força o jogo a rodar ao reiniciar
    asteroids = [];
    newLevel();
    ship = newShip();
    msgEl.classList.add("hidden");
    startScreen.classList.add("hidden");
    livesEl.innerText = lives;
    scoreEl.innerText = "0000";
    
    // Iniciar loop
    if (!window.gameLoopInterval) {
        window.gameLoopInterval = setInterval(update, 1000 / FPS);
    }
}

function newLevel() {
    createAsteroids();
}

function createAsteroids() {
    asteroids = [];
    powerActive = false; // Reset power
    bossAttacked = false; // Reset agressividade
    let x, y;
    for (let i = 0; i < ASTEROIDS_NUM + level; i++) {
        do {
            x = Math.floor(Math.random() * canvas.width);
            y = Math.floor(Math.random() * canvas.height);
        } while (distBetweenPoints(ship ? ship.x : canvas.width/2, ship ? ship.y : canvas.height/2, x, y) < ASTEROIDS_SIZE * 2);
        
        // Aumenta o número de fontes de poder conforme os níveis de chefão avançam
        let numPowerSources = 1 + Math.floor(level / 2);
        let isPowerSource = (i < numPowerSources);
        asteroids.push(newAsteroid(x, y, Math.ceil(ASTEROIDS_SIZE / 2), isPowerSource));
    }

    // Criar Chefão a cada 2 níveis (começando do primeiro nível 0)
    if (level % 2 === 0) {
        spawnBoss();
    }
}

function spawnBoss() {
    let x, y;
    do {
        x = Math.floor(Math.random() * canvas.width);
        y = Math.floor(Math.random() * canvas.height);
    } while (distBetweenPoints(ship ? ship.x : canvas.width/2, ship ? ship.y : canvas.height/2, x, y) < ASTEROIDS_SIZE * 3);
    
    // O chefão fica maior e mais forte a cada nível par
    let bossScale = 1.5 + (level * 0.5);
    boss = newAsteroid(x, y, ASTEROIDS_SIZE * bossScale);
    boss.isBoss = true;
    boss.hp = 20 + (level * 20); // Nível 0 = 20 HP, Nível 2 = 60 HP, etc.
    asteroids.push(boss);
}

function newShip() {
    return {
        x: canvas.width / 2,
        y: canvas.height / 2,
        r: SHIP_SIZE / 2,
        a: 90 / 180 * Math.PI, // Ângulo em radianos
        rot: 0,
        thrusting: false,
        thrust: { x: 0, y: 0 },
        blinkNum: Math.ceil(RESET_DELAY * FPS),
        blinkTime: Math.ceil(0.1 * FPS),
        canShoot: true,
        lasers: [],
        dead: false,
        hasPower: false
    };
}

function newAsteroid(x, y, r, isPower = false) {
    let lvlMult = 1 + 0.1 * level;
    let ast = {
        x: x,
        y: y,
        xv: Math.random() * ASTEROIDS_SPD * lvlMult / FPS * (Math.random() < 0.5 ? 1 : -1),
        yv: Math.random() * ASTEROIDS_SPD * lvlMult / FPS * (Math.random() < 0.5 ? 1 : -1),
        r: r,
        a: Math.random() * Math.PI * 2,
        vert: Math.floor(Math.random() * (ASTEROIDS_VERT + 1) + ASTEROIDS_VERT / 2),
        offsets: [],
        isPower: isPower,
        isBoss: false
    };

    for (let i = 0; i < ast.vert; i++) {
        ast.offsets.push(Math.random() * ASTEROIDS_JAG * 2 + 1 - ASTEROIDS_JAG);
    }
    return ast;
}

function distBetweenPoints(x1, y1, x2, y2) {
    return Math.sqrt(Math.pow(x2 - x1, 2) + Math.pow(y2 - y1, 2));
}

function shootLaser() {
    if (ship.canShoot && ship.lasers.length < LASER_MAX) {
        ship.lasers.push({
            x: ship.x + 4 / 3 * ship.r * Math.cos(ship.a),
            y: ship.y - 4 / 3 * ship.r * Math.sin(ship.a),
            xv: LASER_SPD * Math.cos(ship.a) / FPS,
            yv: -LASER_SPD * Math.sin(ship.a) / FPS,
            dist: 0
        });
    }
    ship.canShoot = false;
}

function destroyAsteroid(index) {
    let target = asteroids[index];
    let x = target.x;
    let y = target.y;
    let r = target.r;

    // Se o asteroide for o portador de poder, ativa o poder na nave
    if (target.isPower) {
        ship.hasPower = true;
    }

    // Lógica para o Chefão
    if (target.isBoss) {
        if (!ship.hasPower) {
            // Se não tiver poder, o chefe é invencível (tiro rebate ou some)
            return;
        }
        bossAttacked = true; // Ativa o modo agressivo dos outros asteroides
        target.hp--;
        if (target.hp > 0) return; // Ainda não morreu
        score += 500;
        boss = null;
        bossAttacked = false; // Para de perseguir quando o chefe morre
        ship.hasPower = false; // Perde o poder após matar o chefe
    } else {
        // Fragmentação Normal
        if (r == Math.ceil(ASTEROIDS_SIZE / 2)) {
            asteroids.push(newAsteroid(x, y, Math.ceil(ASTEROIDS_SIZE / 4), target.isPower));
            asteroids.push(newAsteroid(x, y, Math.ceil(ASTEROIDS_SIZE / 4)));
            score += 20;
        } else if (r == Math.ceil(ASTEROIDS_SIZE / 4)) {
            asteroids.push(newAsteroid(x, y, Math.ceil(ASTEROIDS_SIZE / 8), target.isPower));
            asteroids.push(newAsteroid(x, y, Math.ceil(ASTEROIDS_SIZE / 8)));
            score += 50;
        } else {
            score += 100;
        }
    }

    asteroids.splice(index, 1);
    scoreEl.innerText = score.toString().padStart(4, '0');

    if (asteroids.length == 0) {
        level++;
        newLevel();
    }
}

function explodeShip() {
    ship.dead = true;
    lives--;
    livesEl.innerText = lives;
    if (lives == 0) {
        gameOver = true;
        msgEl.classList.remove("hidden");
    } else {
        setTimeout(() => {
            ship = newShip();
        }, 1000);
    }
}

// Prevenir menu de contexto (clique direito)
window.addEventListener("contextmenu", e => e.preventDefault());

// Input handling
document.addEventListener("keydown", keyDown);
document.addEventListener("keyup", keyUp);
document.addEventListener("mousedown", mouseDown);
document.addEventListener("mouseup", mouseUp);

function mouseDown(ev) {
    if (gameOver) {
        initGame();
        return;
    }
    
    if (ev.button === 2) { // Botão Direito
        if (gameRunning && ship && !ship.dead) {
            shootLaser();
        }
    }
}

function mouseUp(ev) {
    if (ev.button === 2) {
        if (ship) ship.canShoot = true;
    }
}

function keyDown(ev) {
    if (!gameRunning || gameOver) return;

    switch(ev.keyCode) {
        case 37: // Setilha Esquerda
        case 65: // A
            ship.rot = SHIP_TURN_SPEED / 180 * Math.PI / FPS;
            break;
        case 38: // Setinha Cima
        case 87: // W
            ship.thrusting = true;
            break;
        case 39: // Setinha Direita
        case 68: // D
            ship.rot = -SHIP_TURN_SPEED / 180 * Math.PI / FPS;
            break;
    }
}

function keyUp(ev) {
    if (!gameRunning || gameOver) return;
    switch(ev.keyCode) {
        case 37: // Setilha Esquerda
        case 65: // A
            ship.rot = 0;
            break;
        case 38: // Setinha Cima
        case 87: // W
            ship.thrusting = false;
            break;
        case 39: // Setinha Direita
        case 68: // D
            ship.rot = 0;
            break;
    }
}

function update() {
    if (!gameRunning) return;

    let blinkOn = ship.blinkNum % 2 == 0;
    let exploding = ship.dead;

    // Fundo
    ctx.fillStyle = "black";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Propulsão
    if (ship.thrusting && !ship.dead) {
        ship.thrust.x += SHIP_THRUST * Math.cos(ship.a) / FPS;
        ship.thrust.y -= SHIP_THRUST * Math.sin(ship.a) / FPS;
        
        // Desenhar chama (efeito visual)
        if (!exploding && blinkOn) {
            ctx.strokeStyle = "#00ffcc";
            ctx.lineWidth = SHIP_SIZE / 10;
            ctx.beginPath();
            ctx.moveTo(
                ship.x - ship.r * (2/3 * Math.cos(ship.a) + 0.5 * Math.sin(ship.a)),
                ship.y + ship.r * (2/3 * Math.sin(ship.a) - 0.5 * Math.cos(ship.a))
            );
            ctx.lineTo(
                ship.x - ship.r * 6/3 * Math.cos(ship.a),
                ship.y + ship.r * 6/3 * Math.sin(ship.a)
            );
            ctx.lineTo(
                ship.x - ship.r * (2/3 * Math.cos(ship.a) - 0.5 * Math.sin(ship.a)),
                ship.y + ship.r * (2/3 * Math.sin(ship.a) + 0.5 * Math.cos(ship.a))
            );
            ctx.closePath();
            ctx.stroke();
        }
    } else {
        ship.thrust.x -= FRICTION * ship.thrust.x / FPS;
        ship.thrust.y -= FRICTION * ship.thrust.y / FPS;
    }

    // Desenhar Nave
    if (!exploding) {
        if (blinkOn) {
            ctx.strokeStyle = ship.hasPower ? "#00ffcc" : "white"; // Cor ciano se tiver poder
            ctx.shadowBlur = ship.hasPower ? 15 : 0;
            ctx.shadowColor = "#00ffcc";
            ctx.lineWidth = SHIP_SIZE / 10;
            ctx.beginPath();
            ctx.moveTo( // Nariz
                ship.x + 4 / 3 * ship.r * Math.cos(ship.a),
                ship.y - 4 / 3 * ship.r * Math.sin(ship.a)
            );
            ctx.lineTo( // Traseira esquerda
                ship.x - ship.r * (2 / 3 * Math.cos(ship.a) + Math.sin(ship.a)),
                ship.y + ship.r * (2 / 3 * Math.sin(ship.a) - Math.cos(ship.a))
            );
            ctx.lineTo( // Traseira direita
                ship.x - ship.r * (2 / 3 * Math.cos(ship.a) - Math.sin(ship.a)),
                ship.y + ship.r * (2 / 3 * Math.sin(ship.a) + Math.cos(ship.a))
            );
            ctx.closePath();
            ctx.stroke();
            ctx.shadowBlur = 0; // Reset shadow
        }

        if (ship.blinkNum > 0) {
            ship.blinkNum--;
            if (ship.blinkNum == 0) ship.blinkTime = 0;
        }
    }

    // Movimentação da Nave
    if (!exploding) {
        ship.a += ship.rot;
        ship.x += ship.thrust.x;
        ship.y += ship.thrust.y;

        // Screen wrap nave
        if (ship.x < 0 - ship.r) ship.x = canvas.width + ship.r;
        else if (ship.x > canvas.width + ship.r) ship.x = 0 - ship.r;
        if (ship.y < 0 - ship.r) ship.y = canvas.height + ship.r;
        else if (ship.y > canvas.height + ship.r) ship.y = 0 - ship.r;
    }

    // Lasers
    for (let i = ship.lasers.length - 1; i >= 0; i--) {
        // Verificar distância percorrida
        if (ship.lasers[i].dist > LASER_DIST * canvas.width) {
            ship.lasers.splice(i, 1);
            continue;
        }

        // Mover
        ship.lasers[i].x += ship.lasers[i].xv;
        ship.lasers[i].y += ship.lasers[i].yv;
        ship.lasers[i].dist += Math.sqrt(Math.pow(ship.lasers[i].xv, 2) + Math.pow(ship.lasers[i].yv, 2));

        // Screen wrap laser
        if (ship.lasers[i].x < 0) ship.lasers[i].x = canvas.width;
        else if (ship.lasers[i].x > canvas.width) ship.lasers[i].x = 0;
        if (ship.lasers[i].y < 0) ship.lasers[i].y = canvas.height;
        else if (ship.lasers[i].y > canvas.height) ship.lasers[i].y = 0;

        // Desenhar
        ctx.fillStyle = "salmon";
        ctx.beginPath();
        ctx.arc(ship.lasers[i].x, ship.lasers[i].y, SHIP_SIZE / 15, 0, Math.PI * 2, false);
        ctx.fill();

        // Colisão Laser -> Asteroide
        for (let j = asteroids.length - 1; j >= 0; j--) {
            if (distBetweenPoints(ship.lasers[i].x, ship.lasers[i].y, asteroids[j].x, asteroids[j].y) < asteroids[j].r) {
                ship.lasers.splice(i, 1);
                destroyAsteroid(j);
                break;
            }
        }
    }

    // Asteroides
    for (let i = 0; i < asteroids.length; i++) {
        let ast = asteroids[i];
        
        // Cores Diferentes
        if (ast.isBoss) {
            ctx.strokeStyle = "red";
            ctx.shadowBlur = 10;
            ctx.shadowColor = "red";
        } else if (ast.isPower) {
            ctx.strokeStyle = "#00ffcc"; // Ciano para o que dá poder
            ctx.shadowBlur = 5;
            ctx.shadowColor = "#00ffcc";
        } else {
            ctx.strokeStyle = "slategray";
            ctx.shadowBlur = 0;
        }

        ctx.lineWidth = ast.isBoss ? SHIP_SIZE / 5 : SHIP_SIZE / 20;
        
        let x = ast.x;
        let y = ast.y;
        let r = ast.r;
        let a = ast.a;
        let vert = ast.vert;
        let offsets = ast.offsets;

        ctx.beginPath();
        ctx.moveTo(
            x + r * offsets[0] * Math.cos(a),
            y + r * offsets[0] * Math.sin(a)
        );
        for (let j = 1; j < vert; j++) {
            ctx.lineTo(
                x + r * offsets[j] * Math.cos(a + j * Math.PI * 2 / vert),
                y + r * offsets[j] * Math.sin(a + j * Math.PI * 2 / vert)
            );
        }
        ctx.closePath();
        ctx.stroke();

        // Mover
        if (bossAttacked && !ast.isBoss && ship && !ship.dead) {
            // Perseguição suave ao jogador
            let dx = ship.x - ast.x;
            let dy = ship.y - ast.y;
            let angle = Math.atan2(dy, dx);
            let chaseSpeed = 0.5; // Velocidade de perseguição
            ast.xv += Math.cos(angle) * chaseSpeed / FPS;
            ast.yv += Math.sin(angle) * chaseSpeed / FPS;
            
            // Limitar velocidade dos seguidores
            let maxSpd = 3;
            let currSpd = Math.sqrt(ast.xv*ast.xv + ast.yv*ast.yv);
            if (currSpd > maxSpd) {
                ast.xv = (ast.xv / currSpd) * maxSpd;
                ast.yv = (ast.yv / currSpd) * maxSpd;
            }
        }

        ast.x += ast.xv;
        ast.y += ast.yv;

        // Screen wrap
        if (ast.x < 0 - r) ast.x = canvas.width + r;
        else if (ast.x > canvas.width + r) ast.x = 0 - r;
        if (ast.y < 0 - r) ast.y = canvas.height + r;
        else if (ast.y > canvas.height + r) ast.y = 0 - r;

        // Colisão Nave -> Asteroide
        if (!exploding && ship.blinkNum == 0) {
            if (distBetweenPoints(ship.x, ship.y, ast.x, ast.y) < ship.r + ast.r) {
                explodeShip();
            }
        }
    }
}
