export class GameEngine {
    canvas;
    ctx;
    ballTrail = [];
    maxTrailLength = 18;
    ball = {
        x: 250,
        y: 350, // Was 450
        radius: 9,
        velocityX: 0,
        velocityY: 0,
        speed: 5,
    };
    // Bottom paddle
    player = {
        x: 205,
        y: 568, // Was 868
        width: 90,
        height: 12,
        speed: 8,
    };
    // Player 2: Top
    opponent = {
        x: 205,
        y: 20,
        width: 90,
        height: 12,
        speed: 8,
    };
    playerScore = 0;
    opponentScore = 0;
    keys = {};
    constructor(canvas) {
        this.canvas = canvas;
        const context = canvas.getContext('2d');
        if (!context) {
            throw new Error('Canvas context is unavailable');
        }
        this.ctx = context;
        // Randomly select the initial server.
        this.serveFrom(Math.random() < 0.5 ? 'player' : 'opponent');
    }
    keyDown(key) {
        this.keys[key.toLowerCase()] = true;
    }
    keyUp(key) {
        this.keys[key.toLowerCase()] = false;
    }
    update() {
        // Player 1 controls.
        if (this.keys['a']) {
            this.player.x -= this.player.speed;
        }
        if (this.keys['d']) {
            this.player.x += this.player.speed;
        }
        // Player 2 controls.
        if (this.keys['arrowleft']) {
            this.opponent.x -= this.opponent.speed;
        }
        if (this.keys['arrowright']) {
            this.opponent.x += this.opponent.speed;
        }
        // Keep paddles inside the table.
        this.player.x = Math.max(0, Math.min(this.canvas.width - this.player.width, this.player.x));
        this.opponent.x = Math.max(0, Math.min(this.canvas.width - this.opponent.width, this.opponent.x));
        // Move ball.
        this.ball.x += this.ball.velocityX;
        this.ball.y += this.ball.velocityY;
        this.ballTrail.push({
            x: this.ball.x,
            y: this.ball.y,
        });
        if (this.ballTrail.length > this.maxTrailLength) {
            this.ballTrail.shift();
        }
        // Side wall collision.
        if (this.ball.x - this.ball.radius <= 0 ||
            this.ball.x + this.ball.radius >= this.canvas.width) {
            this.ball.velocityX *= -1;
            this.ball.x = Math.max(this.ball.radius, Math.min(this.canvas.width - this.ball.radius, this.ball.x));
        }
        this.checkPaddleCollision();
        return this.checkScoring();
    }
    checkPaddleCollision() {
        const ball = this.ball;
        // Bottom paddle.
        if (ball.velocityY > 0 &&
            ball.y + ball.radius >= this.player.y &&
            ball.y - ball.radius <= this.player.y + this.player.height &&
            ball.x + ball.radius >= this.player.x &&
            ball.x - ball.radius <= this.player.x + this.player.width) {
            this.bounceBall(this.player, 'player');
        }
        // Top paddle.
        if (ball.velocityY < 0 &&
            ball.y - ball.radius <= this.opponent.y + this.opponent.height &&
            ball.y + ball.radius >= this.opponent.y &&
            ball.x + ball.radius >= this.opponent.x &&
            ball.x - ball.radius <= this.opponent.x + this.opponent.width) {
            this.bounceBall(this.opponent, 'opponent');
        }
    }
    bounceBall(paddle, side) {
        const hitPosition = (this.ball.x - (paddle.x + paddle.width / 2)) /
            (paddle.width / 2);
        // Change horizontal direction depending on where
        // the ball hits the paddle.
        this.ball.velocityX = hitPosition * 5;
        // Reverse vertical direction.
        this.ball.velocityY *= -1;
        // Place the ball outside the paddle.
        if (side === 'player') {
            this.ball.y = paddle.y - this.ball.radius;
        }
        else {
            this.ball.y = paddle.y + paddle.height + this.ball.radius;
        }
    }
    checkScoring() {
        // Ball passes the top: Player 1 scores.
        // Player 2 lost the point and must serve.
        if (this.ball.y < -this.ball.radius) {
            this.playerScore++;
            return 'player';
        }
        // Ball passes the bottom: Player 2 scores.
        // Player 1 lost the point and must serve.
        if (this.ball.y > this.canvas.height + this.ball.radius) {
            this.opponentScore++;
            return 'opponent';
        }
        return null;
    }
    serveFrom(side) {
        this.ballTrail = [];
        this.ball.x = this.canvas.width / 2;
        // Position the ball next to the loser's paddle.
        if (side === 'player') {
            this.ball.y = this.player.y - this.ball.radius - 2;
            this.ball.velocityY = -this.ball.speed;
        }
        else {
            this.ball.y =
                this.opponent.y + this.opponent.height + this.ball.radius + 2;
            this.ball.velocityY = this.ball.speed;
        }
        // Randomize the horizontal direction.
        this.ball.velocityX =
            (Math.random() * 2 - 1) * 3;
        this.keys = {};
    }
    render() {
        const ctx = this.ctx;
        ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        ctx.fillStyle = '#111827';
        ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        // Center line.
        ctx.strokeStyle = 'rgba(255,255,255,0.2)';
        ctx.setLineDash([10, 10]);
        ctx.beginPath();
        ctx.moveTo(0, this.canvas.height / 2);
        ctx.lineTo(this.canvas.width, this.canvas.height / 2);
        ctx.stroke();
        ctx.setLineDash([]);
        // Player 1 paddle.
        ctx.fillStyle = '#35d5f5';
        ctx.fillRect(this.player.x, this.player.y, this.player.width, this.player.height);
        // Player 2 paddle.
        ctx.fillStyle = '#8b5cf6';
        ctx.fillRect(this.opponent.x, this.opponent.y, this.opponent.width, this.opponent.height);
        // Ball.
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(this.ball.x, this.ball.y, this.ball.radius, 0, Math.PI * 2);
        ctx.fill();
        this.renderBallTrail();
    }
    reset() {
        this.playerScore = 0;
        this.opponentScore = 0;
        this.player.x = 205;
        this.opponent.x = 205;
        this.serveFrom(Math.random() < 0.5 ? 'player' : 'opponent');
    }
    renderBallTrail() {
        const ctx = this.ctx;
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (let i = 1; i < this.ballTrail.length; i++) {
            const previous = this.ballTrail[i - 1];
            const current = this.ballTrail[i];
            const progress = i / this.ballTrail.length;
            ctx.beginPath();
            ctx.moveTo(previous.x, previous.y);
            ctx.lineTo(current.x, current.y);
            ctx.strokeStyle = `rgba(255, 255, 255, ${progress * 0.65})`;
            ctx.lineWidth = progress * 7;
            ctx.stroke();
        }
        ctx.restore();
    }
}
