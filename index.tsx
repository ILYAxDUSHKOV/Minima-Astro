// Minima Astro - Launch Edition
// Pure JavaScript Game Engine

const canvas = document.getElementById('gameCanvas') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;

enum State { MENU, PLAYING, PAUSED, GAME_OVER }

class Game {
  state: State = State.MENU;
  lastTime: number = 0;
  isHolding: boolean = false;
  touchX: number = 0;
  touchY: number = 0;
  
  // Title Animation
  titleY: number = 0;
  titleOpacity: number = 1;

  // Entities
  ship = { x: 0, y: 0, w: 20, h: 26 };
  asteroids: Asteroid[] = [];
  spawnTimer: number = 0;

  // UI Button Logic
  btnRect = { x: 0, y: 0, w: 140, h: 54, r: 16 };
  btnOriginalWidth = 140;
  btnOriginalHeight = 54;
  btnAnim = 0; // 0 = visible at original pos, 1 = off-screen & faded

  constructor() {
    this.init();
  }

  init() {
    window.addEventListener('resize', () => this.resize());
    this.resize();

    canvas.addEventListener('touchstart', (e) => this.handleTouchStart(e), { passive: false });
    canvas.addEventListener('touchmove', (e) => this.handleTouchMove(e), { passive: false });
    canvas.addEventListener('touchend', (e) => this.handleTouchEnd(e), { passive: false });
    
    canvas.addEventListener('pointerdown', (e) => this.handlePointerDown(e));
    canvas.addEventListener('pointermove', (e) => this.handlePointerMove(e));
    canvas.addEventListener('pointerup', () => this.handlePointerUp());

    requestAnimationFrame((t) => this.loop(t));
  }

  resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    
    this.btnRect.x = canvas.width / 2 - this.btnRect.w / 2;
    this.btnRect.y = canvas.height - 110;

    if (this.state === State.MENU) {
      this.ship.x = canvas.width / 2;
      this.ship.y = canvas.height / 2;
      this.touchX = this.ship.x;
      this.touchY = this.ship.y;
    }
  }

  handleTouchStart(e: TouchEvent) {
    e.preventDefault();
    const touch = e.touches[0];
    this.processDown(touch.clientX, touch.clientY);
  }

  handleTouchMove(e: TouchEvent) {
    e.preventDefault();
    const touch = e.touches[0];
    this.touchX = touch.clientX;
    this.touchY = touch.clientY;
  }

  handleTouchEnd(e: TouchEvent) {
    e.preventDefault();
    this.processUp();
  }

  handlePointerDown(e: PointerEvent) {
    this.processDown(e.clientX, e.clientY);
  }

  handlePointerMove(e: PointerEvent) {
    this.touchX = e.clientX;
    this.touchY = e.clientY;
  }

  handlePointerUp() {
    this.processUp();
  }

  processDown(x: number, y: number) {
    this.touchX = x;
    this.touchY = y;

    // Button hit box check (using original dimensions centered)
    const bx = canvas.width / 2 - this.btnOriginalWidth / 2;
    const by = this.btnRect.y;
    const isOverBtn = x >= bx && x <= bx + this.btnOriginalWidth &&
                      y >= by && y <= by + this.btnOriginalHeight;

    if (isOverBtn) {
      if (this.state === State.MENU || this.state === State.PAUSED) {
        this.state = State.PLAYING;
        this.isHolding = true;
      } else if (this.state === State.GAME_OVER) {
        this.reset();
      }
    }
  }

  processUp() {
    if (this.state === State.PLAYING) {
      this.isHolding = false;
      this.state = State.PAUSED;
    }
  }

  reset() {
    this.state = State.MENU;
    this.asteroids = [];
    this.titleY = 0;
    this.titleOpacity = 1;
    this.btnAnim = 0;
    this.ship.x = canvas.width / 2;
    this.ship.y = canvas.height / 2;
    this.touchX = this.ship.x;
    this.touchY = this.ship.y;
    this.spawnTimer = 0;
  }

  loop(time: number) {
    const dt = Math.min((time - this.lastTime) / 1000, 0.1);
    this.lastTime = time;

    this.update(dt);
    this.draw();

    requestAnimationFrame((t) => this.loop(t));
  }

  update(dt: number) {
    // Button Animation: 1 is hidden, 0 is visible
    const targetBtnAnim = (this.state === State.PLAYING && this.isHolding) ? 1 : 0;
    this.btnAnim += (targetBtnAnim - this.btnAnim) * (dt * 8);

    if (this.state === State.PLAYING && this.isHolding) {
      // Title drift
      if (this.titleOpacity > 0) {
        this.titleY -= 250 * dt;
        this.titleOpacity = Math.max(0, this.titleOpacity - 2.5 * dt);
      }

      // 1:1 Mapping ship movement - directly tied to finger
      this.ship.x += (this.touchX - this.ship.x) * (dt * 20);
      this.ship.y += (this.touchY - this.ship.y) * (dt * 20);
      
      this.ship.x = Math.max(this.ship.w, Math.min(canvas.width - this.ship.w, this.ship.x));
      this.ship.y = Math.max(this.ship.h, Math.min(canvas.height - this.ship.h, this.ship.y));

      // Spawning
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this.asteroids.push(new Asteroid(canvas.width));
        this.spawnTimer = 0.6 + Math.random() * 0.8;
      }

      // Physics
      for (let i = this.asteroids.length - 1; i >= 0; i--) {
        const a = this.asteroids[i];
        a.update(dt);
        
        if (this.checkCollision(this.ship, a)) {
          this.state = State.GAME_OVER;
          this.isHolding = false;
        }

        if (a.y > canvas.height + 100) {
          this.asteroids.splice(i, 1);
        }
      }
    } else if (this.state === State.MENU) {
      this.ship.y = canvas.height / 2 + Math.sin(this.lastTime / 400) * 10;
    }
  }

  checkCollision(ship: any, ast: Asteroid) {
    const dx = ship.x - ast.x;
    const dy = ship.y - ast.y;
    const distance = Math.sqrt(dx * dx + dy * dy);
    return distance < (8 + ast.radius - 2);
  }

  draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // Default stroke
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#000000';
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // 1. Title
    if (this.titleOpacity > 0 || this.state === State.MENU) {
      ctx.save();
      ctx.globalAlpha = this.titleOpacity;
      ctx.translate(0, this.titleY);
      
      const mainText = "MINIMA ASTRO";
      const subText = "by Dushkov";
      
      ctx.font = '900 64px "Arial Black", system-ui, sans-serif';
      const mainWidth = ctx.measureText(mainText).width;
      const startX = (canvas.width - mainWidth) / 2;
      
      ctx.textAlign = 'left';
      ctx.fillStyle = '#000000';
      ctx.fillText(mainText, startX, 120);
      
      ctx.font = '500 18px "Montserrat", system-ui, sans-serif';
      const subWidth = ctx.measureText(subText).width;
      ctx.fillText(subText, startX + mainWidth - subWidth, 145);
      
      ctx.restore();
    }

    // 2. Asteroids
    this.asteroids.forEach(a => a.draw(ctx));

    // 3. Ship (Triangle with colorful animated outline)
    ctx.save();
    ctx.translate(this.ship.x, this.ship.y);
    ctx.beginPath();
    ctx.moveTo(0, -this.ship.h / 2);
    ctx.lineTo(this.ship.w / 2, this.ship.h / 2);
    ctx.lineTo(-this.ship.w / 2, this.ship.h / 2);
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.fill();

    // Animated Outline
    if (this.state === State.PLAYING) {
        const hue = (performance.now() / 5) % 360;
        ctx.strokeStyle = `hsl(${hue}, 100%, 50%)`;
        ctx.lineWidth = 3; // Slightly thicker for vibrant look
    } else {
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 2;
    }
    ctx.stroke();
    ctx.restore();

    // 4. Game Over Overlay
    if (this.state === State.GAME_OVER) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.font = 'bold 54px system-ui, sans-serif';
      ctx.strokeText("GAME OVER", canvas.width / 2, canvas.height / 2);
      ctx.restore();
    }

    // 5. Dynamic Launch Button
    this.drawButton();
  }

  drawButton() {
    const anim = this.btnAnim; // 0 = visible, 1 = gone
    const targetW = this.btnOriginalWidth;
    const targetH = this.btnOriginalHeight;
    
    // Smoothly animate off screen downwards and fade
    const bx = canvas.width / 2 - targetW / 2;
    const by = this.btnRect.y + anim * 100;

    ctx.save();
    ctx.globalAlpha = 1 - anim;
    if (ctx.globalAlpha > 0) {
      ctx.beginPath();
      ctx.roundRect(bx, by, targetW, targetH, 16);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#000000';
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText("PRESS", canvas.width / 2, by + targetH / 2);
    }
    ctx.restore();
  }
}

class Asteroid {
  x: number;
  y: number;
  radius: number;
  speed: number;
  vertices: { x: number, y: number }[] = [];
  rotation: number = 0;
  rotSpeed: number;

  constructor(canvasWidth: number) {
    this.radius = 16 + Math.random() * 20;
    this.x = Math.random() * (canvasWidth - this.radius * 2) + this.radius;
    this.y = -this.radius * 2;
    this.speed = 220 + Math.random() * 120;
    this.rotSpeed = (Math.random() - 0.5) * 3;

    const sides = 5 + Math.floor(Math.random() * 3);
    for (let i = 0; i < sides; i++) {
      const angle = (i / sides) * Math.PI * 2;
      const r = this.radius * (0.8 + Math.random() * 0.4);
      this.vertices.push({
        x: Math.cos(angle) * r,
        y: Math.sin(angle) * r
      });
    }
  }

  update(dt: number) {
    this.y += this.speed * dt;
    this.rotation += this.rotSpeed * dt;
  }

  draw(ctx: CanvasRenderingContext2D) {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.rotation);
    ctx.beginPath();
    this.vertices.forEach((v, i) => {
      if (i === 0) ctx.moveTo(v.x, v.y);
      else ctx.lineTo(v.x, v.y);
    });
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#000000';
    ctx.stroke();
    ctx.restore();
  }
}

// Polyfill for roundRect
if (!CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function(x, y, w, h, r) {
    if (typeof r === 'number') r = {tl: r, tr: r, br: r, bl: r};
    else {
      var defaultRadius = {tl: 0, tr: 0, br: 0, bl: 0};
      for (var key in defaultRadius) {
        r[key] = r[key] || defaultRadius[key];
      }
    }
    this.beginPath();
    this.moveTo(x + r.tl, y);
    this.lineTo(x + w - r.tr, y);
    this.quadraticCurveTo(x + w, y, x + w, y + r.tr);
    this.lineTo(x + w, y + h - r.br);
    this.quadraticCurveTo(x + w, y + h, x + w - r.br, y + h);
    this.lineTo(x + r.bl, y + h);
    this.quadraticCurveTo(x, y + h, x, y + h - r.bl);
    this.lineTo(x, y + r.tl);
    this.quadraticCurveTo(x, y, x + r.tl, y);
    this.closePath();
    return this;
  } as any;
}

new Game();
