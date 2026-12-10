import * as Phaser from 'phaser';
import { sfx, Motor, unlockAudio, audioReady } from './sfx.js';
import { addFullscreenButton } from '../shared/fullscreen.js';

const W = 960;
const H = 540;
const GROUND_Y = 496; // top of the grass
const SCALE = 4; // each art pixel becomes 4x4 screen pixels
const ART_W = 24;
const ART_H = 11;

// The world is one screen wide and six screens tall: Earth at the bottom, the
// moon at the top. y gets smaller (negative) as you go up.
const WORLD_TOP = -5 * H;
const SIDE = 2600; // how far the backdrop is painted past the side walls (seen when zoomed out)
const MOON_ART = 124; // moon texture size in art pixels
const MOON_R = (MOON_ART * SCALE) / 2;
const MOON_X = W / 2;
const MOON_Y = WORLD_TOP + 300 + MOON_R; // centre of the moon
const MOON_GRAVITY = 300;

const ACCEL = 1100;
const DRAG = 2.2;
const GRAVITY = 900;
const DEADZONE = 0.25;
const MAX_TARGETS = 3;
const TARGET_LIFE = 10000; // ms a target stays before it vanishes
const TARGET_BLINK = 1200; // ms of blinking at the end
const BAR_W = 44;
// drone hit box for drone-vs-drone bumps (half sizes, a bit smaller than the art)
const HIT_W = 44;
const HIT_H = 20;
const BOUNCE = 0.6;
const TARGET_RADIUS = 44; // how close the drone's middle must get to a target's middle

const PLAYERS = [
  { name: 'P1', body: '#e8483f', light: '#ff8a7a', dark: '#9c2b25', pitch: 110 },
  { name: 'P2', body: '#3f8ee8', light: '#8cc1ff', dark: '#255a9c', pitch: 131 },
  { name: 'P3', body: '#f2c230', light: '#ffe58a', dark: '#a37d12', pitch: 98 },
  { name: 'P4', body: '#4fc45a', light: '#9df0a4', dark: '#2b7d33', pitch: 147 },
];

// Draws one drone frame at (ox, 0) on a canvas, one fillRect per art pixel block.
function drawDrone(c, ox, colors, { wideProps, ledOn }) {
  const r = (color, x, y, w, h) => {
    c.fillStyle = color;
    c.fillRect(ox + x, y, w, h);
  };
  const metal = '#3a3f52';
  const metalDark = '#23273a';

  // propellers
  if (wideProps) {
    r('#4a5068', 0, 0, 9, 1);
    r('#4a5068', 15, 0, 9, 1);
  } else {
    r('#7a8299', 3, 0, 3, 1);
    r('#7a8299', 18, 0, 3, 1);
  }
  // masts and arms
  r(metalDark, 4, 1, 1, 2);
  r(metalDark, 19, 1, 1, 2);
  r(metal, 2, 4, 20, 1);
  r(metalDark, 2, 5, 20, 1);
  // motor pods
  r(colors.dark, 3, 3, 3, 2);
  r(colors.dark, 18, 3, 3, 2);
  // body
  r(colors.body, 8, 2, 8, 6);
  r(colors.light, 8, 2, 8, 1);
  r(colors.dark, 8, 7, 8, 1);
  r(colors.body, 7, 3, 1, 4);
  r(colors.body, 16, 3, 1, 4);
  // camera window
  r('#16203f', 10, 4, 4, 2);
  r('#ffffff', 10, 4, 1, 1);
  // status light
  r(ledOn ? '#7dff6b' : '#5a1616', 15, 3, 1, 1);
  // landing skids
  r(metalDark, 8, 8, 1, 2);
  r(metalDark, 15, 8, 1, 2);
  r(metal, 6, 10, 5, 1);
  r(metal, 13, 10, 5, 1);
}

function makeDroneTexture(scene, index) {
  const key = `drone${index}`;
  if (scene.textures.exists(key)) return key;
  const colors = PLAYERS[index];
  const tex = scene.textures.createCanvas(key, ART_W * 3, ART_H);
  const c = tex.getContext();
  drawDrone(c, 0, colors, { wideProps: true, ledOn: true });
  drawDrone(c, ART_W, colors, { wideProps: false, ledOn: true });
  drawDrone(c, ART_W * 2, colors, { wideProps: true, ledOn: false });
  tex.add('on0', 0, 0, 0, ART_W, ART_H);
  tex.add('on1', 0, ART_W, 0, ART_W, ART_H);
  tex.add('off', 0, ART_W * 2, 0, ART_W, ART_H);
  tex.refresh();
  return key;
}

function makeCloudTexture(scene) {
  const tex = scene.textures.createCanvas('cloud', 20, 8);
  const c = tex.getContext();
  c.fillStyle = '#ffffff';
  c.fillRect(4, 0, 6, 8);
  c.fillRect(9, 2, 7, 6);
  c.fillRect(0, 4, 20, 4);
  c.fillStyle = '#d8e6f7';
  c.fillRect(0, 7, 20, 1);
  tex.refresh();
}

function makeTargetTexture(scene) {
  const size = 13;
  const tex = scene.textures.createCanvas('target', size, size);
  const c = tex.getContext();
  const mid = (size - 1) / 2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const d = Math.hypot(x - mid, y - mid);
      if (d > 6.4) continue;
      c.fillStyle = d > 5.4 ? '#7a1420' : d > 3.6 ? '#e8483f' : d > 1.8 ? '#ffffff' : '#ffd23f';
      c.fillRect(x, y, 1, 1);
    }
  }
  tex.refresh();
}

function makeMoonTexture(scene) {
  const tex = scene.textures.createCanvas('moon', MOON_ART, MOON_ART);
  const c = tex.getContext();
  const mid = (MOON_ART - 1) / 2;
  const craters = [[35, 42, 9], [82, 32, 6], [72, 78, 12], [30, 86, 7], [97, 62, 5], [52, 22, 4], [56, 104, 6], [100, 92, 4]];
  for (let y = 0; y < MOON_ART; y++) {
    for (let x = 0; x < MOON_ART; x++) {
      const d = Math.hypot(x - mid, y - mid);
      if (d > MOON_ART / 2) continue;
      let color = x - mid + (y - mid) > 48 ? '#aab0bd' : '#c9ced9';
      if (d > MOON_ART / 2 - 2.5) color = '#8e94a3';
      for (const [cx, cy, r] of craters) {
        const dc = Math.hypot(x - cx, y - cy);
        if (dc < r) color = dc > r - 1.5 && x - cx + (y - cy) < 0 ? '#7f8594' : '#9aa0ae';
      }
      c.fillStyle = color;
      c.fillRect(x, y, 1, 1);
    }
  }
  tex.refresh();
}

// Earth gravity near the ground, fading to gentle moon gravity up in space.
function gravityAt(y) {
  const t = Phaser.Math.Clamp((-600 - y) / 900, 0, 1);
  return GRAVITY + (MOON_GRAVITY - GRAVITY) * t;
}

class Drone {
  constructor(scene, index, x) {
    this.scene = scene;
    this.index = index;
    this.on = false;
    this.vx = 0;
    this.vy = 0;
    this.grounded = true;
    this.halfW = (ART_W * SCALE) / 2;
    this.halfH = (ART_H * SCALE) / 2;
    this.x = x;
    this.y = GROUND_Y - this.halfH;
    this.propTimer = 0;
    this.score = 0;
    this.visitedMoon = false;

    this.shadow = scene.add.ellipse(x, GROUND_Y + 6, 80, 12, 0x000000, 0.3);
    this.sprite = scene.add.image(x, this.y, makeDroneTexture(scene, index), 'off').setScale(SCALE).setDepth(2);
    this.label = scene.add
      .text(x, this.y, PLAYERS[index].name, {
        fontFamily: 'Courier New, monospace',
        fontSize: '18px',
        fontStyle: 'bold',
        color: PLAYERS[index].light,
        stroke: '#000000',
        strokeThickness: 4,
      })
      .setOrigin(0.5, 1)
      .setDepth(3);
    this.motor = new Motor(PLAYERS[index].pitch);
  }

  addPoint() {
    this.score += 1;
    this.label.setText(`${PLAYERS[this.index].name}  ${this.score}`);
  }

  toggle() {
    this.on = !this.on;
    if (this.on) {
      sfx.powerOn();
      if (this.grounded) this.vy = -160; // little hop into a hover
    } else {
      sfx.powerOff();
    }
  }

  // input: { x, y } each in -1..1
  update(dt, input) {
    // pushing up while parked on the floor starts the motors
    if (!this.on && this.grounded && input.y < -0.5) this.toggle();

    if (this.on) {
      this.vx += input.x * ACCEL * dt;
      this.vy += input.y * ACCEL * dt;
      const damp = Math.exp(-DRAG * dt);
      this.vx *= damp;
      this.vy *= damp;
    } else {
      this.vy += gravityAt(this.y) * dt;
      this.vx *= Math.exp(-(this.grounded ? 8 : 0.8) * dt);
    }

    this.x += this.vx * dt;
    this.y += this.vy * dt;

    // walls and ceiling
    const bounce = (hit, axis) => {
      if (!hit) return;
      if (Math.abs(this[axis]) > 90) sfx.bump();
      this[axis] *= -0.4;
    };
    if (this.x < this.halfW) { this.x = this.halfW; bounce(this.vx < 0, 'vx'); }
    if (this.x > W - this.halfW) { this.x = W - this.halfW; bounce(this.vx > 0, 'vx'); }
    const ceiling = WORLD_TOP + this.halfH + 20;
    if (this.y < ceiling) { this.y = ceiling; bounce(this.vy < 0, 'vy'); }

    // ground
    const floor = GROUND_Y - this.halfH;
    if (this.y >= floor) {
      this.y = floor;
      if (this.vy > 60) {
        sfx.land(Math.min(1, this.vy / 600));
        this.vy = this.vy > 250 && !this.on ? -this.vy * 0.25 : 0;
      } else if (this.vy > 0) {
        this.vy = 0;
      }
      this.grounded = this.vy === 0;
    } else {
      this.grounded = false;
    }

    // the moon is a solid ball: you can land on top, and slide off its sides
    let restTilt = 0;
    const mx = this.x - MOON_X;
    const my = this.y - MOON_Y;
    const dist = Math.hypot(mx, my);
    const minDist = MOON_R + this.halfH;
    if (dist < minDist && dist > 0) {
      const nx = mx / dist;
      const ny = my / dist;
      this.x = MOON_X + nx * minDist;
      this.y = MOON_Y + ny * minDist;
      const into = -(this.vx * nx + this.vy * ny); // speed going into the surface
      if (into > 0) {
        if (into > 60) sfx.land(Math.min(1, into / 600));
        this.vx += into * nx;
        this.vy += into * ny;
      }
      if (ny < -0.85) {
        // near the top it is flat enough to stand on
        this.grounded = true;
        restTilt = Math.atan2(nx, -ny);
        if (!this.on) {
          this.vx = 0;
          this.vy = 0;
        }
        if (!this.visitedMoon) {
          this.visitedMoon = true;
          this.scene.moonLanding(this, nx, ny);
        }
      }
    }

    // visuals
    const bob = this.on && !this.grounded ? Math.sin(this.scene.time.now / 180 + this.index) * 2 : 0;
    const targetTilt = this.on ? Phaser.Math.Clamp(this.vx / 500, -1, 1) * 0.35 : restTilt;
    this.sprite.rotation += (targetTilt - this.sprite.rotation) * Math.min(1, dt * 10);
    this.sprite.setPosition(Math.round(this.x), Math.round(this.y + bob));

    if (this.on) {
      this.propTimer += dt;
      this.sprite.setFrame(Math.floor(this.propTimer * 30) % 2 ? 'on1' : 'on0');
    } else {
      this.sprite.setFrame('off');
    }

    this.label.setPosition(this.sprite.x, this.sprite.y - this.halfH - 6);

    const height = Phaser.Math.Clamp((floor - this.y) / (GROUND_Y - 60), 0, 1);
    this.shadow.setPosition(this.sprite.x, GROUND_Y + 6);
    this.shadow.setScale(1 - 0.6 * height, 1 - 0.5 * height);
    this.shadow.setAlpha(0.35 * (1 - height));

    const effort = Math.min(1, Math.hypot(input.x, input.y) * 0.6 + Math.max(0, -input.y) * 0.4);
    this.motor.update(this.on ? 1 : 0, this.on ? effort : 0);
  }

  destroy() {
    this.motor.destroy();
    this.sprite.destroy();
    this.label.destroy();
    this.shadow.destroy();
  }
}

class DroneScene extends Phaser.Scene {
  constructor() {
    super('drone');
  }

  create() {
    this.drawWorld();

    this.drones = [new Drone(this, 0, W / 2)]; // drone 0 always exists (keyboard)
    this.padToDrone = new Map(); // gamepad index -> drone
    this.padWasPressed = new Map(); // gamepad index -> was any button down last frame

    makeTargetTexture(this);
    this.targets = [];
    this.nextTargetAt = this.time.now + 1500;

    this.cursors = this.input.keyboard.createCursorKeys();
    this.enterKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ENTER);

    window.addEventListener('keydown', unlockAudio);
    window.addEventListener('pointerdown', unlockAudio);

    this.soundHint = document.getElementById('sound-hint');

    this.camZoom = 1;
    this.camY = H / 2;
  }

  drawWorld() {
    const g = this.add.graphics();
    const left = -SIDE;
    const wide = W + 2 * SIDE;
    // space
    const SPACE = [0x05, 0x06, 0x0f];
    const SKY = [0x4a, 0x8f, 0xe0];
    g.fillStyle(0x05060f);
    g.fillRect(left, WORLD_TOP - 1600, wide, -1500 - (WORLD_TOP - 1600));
    // the sky gets darker in bands on the way up
    const steps = 10;
    for (let i = 0; i < steps; i++) {
      const t = (i + 1) / (steps + 1);
      const [r, gr, b] = SKY.map((c, k) => Math.round(c + (SPACE[k] - c) * t));
      g.fillStyle((r << 16) | (gr << 8) | b);
      g.fillRect(left, -150 * (i + 1), wide, 150);
    }
    // stars, thinning out lower down
    for (let i = 0; i < 700; i++) {
      const y = Phaser.Math.Between(WORLD_TOP - 1500, -700);
      const fade = Phaser.Math.Clamp((-700 - y) / 900, 0, 1);
      if (Math.random() > fade) continue;
      const size = Phaser.Math.Between(1, 2) * 2;
      g.fillStyle(0xffffff, Phaser.Math.FloatBetween(0.4, 1));
      g.fillRect(Phaser.Math.Between(left, W + SIDE), y, size, size);
    }
    // sky near the ground in flat bands, pixel-art style
    const bands = [0x4a8fe0, 0x5a9de8, 0x6cacef, 0x80bbf4, 0x97caf8, 0xb0d9fb];
    const bandH = GROUND_Y / bands.length;
    bands.forEach((color, i) => {
      g.fillStyle(color);
      g.fillRect(left, Math.floor(i * bandH), wide, Math.ceil(bandH));
    });
    // hills
    g.fillStyle(0x6fbf73);
    for (let x = left - 40; x < W + SIDE; x += 160) g.fillEllipse(x + 80, GROUND_Y, 240, 90);
    // ground
    g.fillStyle(0x4caf50);
    g.fillRect(left, GROUND_Y, wide, 8);
    g.fillStyle(0x3b8c3f);
    g.fillRect(left, GROUND_Y + 8, wide, H - GROUND_Y - 8 + 400);
    g.fillStyle(0x2f7033);
    for (let x = left; x < W + SIDE; x += 32) g.fillRect(x + (Math.abs(x / 32) % 2) * 8, GROUND_Y + 20, 8, 4);
    // landing pad
    const padX = W / 2 - 80;
    g.fillStyle(0x555b6e);
    g.fillRect(padX, GROUND_Y, 160, 8);
    g.fillStyle(0xffd23f);
    for (let x = 0; x < 160; x += 32) g.fillRect(padX + x, GROUND_Y, 16, 4);

    makeMoonTexture(this);
    this.add.image(MOON_X, MOON_Y, 'moon').setScale(SCALE);

    makeCloudTexture(this);
    this.clouds = [];
    for (let i = 0; i < 12; i++) {
      // half the clouds near the ground, half higher up
      const y = i < 6 ? Phaser.Math.Between(50, 280) : Phaser.Math.Between(-800, 0);
      const cloud = this.add
        .image(Phaser.Math.Between(0, W), y, 'cloud')
        .setScale(Phaser.Math.Between(3, 6))
        .setAlpha(0.85);
      cloud.speed = Phaser.Math.Between(6, 18);
      this.clouds.push(cloud);
    }
  }

  spawnTarget() {
    // pick a spot on screen that isn't on top of a drone or inside the moon
    const view = this.cameras.main.worldView;
    const top = Math.max(view.top + 80, WORLD_TOP + 80);
    const bottom = Math.min(view.bottom - 80, GROUND_Y - 110);
    if (bottom <= top) return;
    let x, y;
    let found = false;
    for (let tries = 0; tries < 30 && !found; tries++) {
      x = Phaser.Math.Between(60, W - 60);
      y = Phaser.Math.Between(top, bottom);
      found =
        this.drones.every((d) => Math.hypot(d.x - x, d.y - y) > 160) &&
        Math.hypot(x - MOON_X, y - MOON_Y) > MOON_R + 70;
    }
    if (!found) return;
    const target = this.add.image(x, y, 'target').setDepth(1).setScale(0);
    this.tweens.add({ targets: target, scale: SCALE, duration: 250, ease: 'Back.easeOut' });
    target.bornAt = this.time.now;
    // countdown bar under the target
    target.barBack = this.add.rectangle(x - BAR_W / 2 - 2, y + 34, BAR_W + 4, 8, 0x1b2440).setOrigin(0, 0.5).setDepth(1);
    target.bar = this.add.rectangle(x - BAR_W / 2, y + 34, BAR_W, 4, 0x7dff6b).setOrigin(0, 0.5).setDepth(1);
    this.targets.push(target);
    sfx.targetAppear();
  }

  updateTargets() {
    if (this.targets.length < MAX_TARGETS && this.time.now >= this.nextTargetAt) {
      this.spawnTarget();
      this.nextTargetAt = this.time.now + Phaser.Math.Between(1500, 4000);
    }

    // take a target off the board with a little closing animation
    const retire = (target, tween) => {
      target.bar.destroy();
      target.barBack.destroy();
      this.tweens.killTweensOf(target);
      this.tweens.add({ targets: target, duration: 200, onComplete: () => target.destroy(), ...tween });
    };

    this.targets = this.targets.filter((target) => {
      const winner = this.drones.find((d) => Math.hypot(d.x - target.x, d.y - target.y) < TARGET_RADIUS);
      if (!winner) {
        const left = TARGET_LIFE - (this.time.now - target.bornAt);
        if (left <= 0) {
          retire(target, { scale: 0 });
          sfx.targetGone();
          return false;
        }
        const fraction = left / TARGET_LIFE;
        target.bar.width = BAR_W * fraction;
        target.bar.setFillStyle(fraction > 0.6 ? 0x7dff6b : fraction > 0.3 ? 0xffd23f : 0xff5a4a);
        // blink faster and faster at the end
        const blinking = left < TARGET_BLINK && Math.floor(left / (left < 500 ? 60 : 120)) % 2 === 0;
        target.setAlpha(blinking ? 0.25 : 1);
        return true;
      }
      winner.addPoint();
      sfx.point();
      target.setAlpha(1);
      retire(target, { scale: SCALE * 2, alpha: 0 });
      // if the sky was full, don't make the next one pop up instantly
      this.nextTargetAt = Math.max(this.nextTargetAt, this.time.now + 600);
      return false;
    });
  }

  // First touchdown on the moon: plant a flag in the drone's colour.
  moonLanding(drone, nx, ny) {
    sfx.moonLanding();
    const angle = Math.atan2(ny, nx) + (nx >= 0 ? 0.3 : -0.3); // a little to the side of the drone
    const flag = this.add.graphics().setDepth(1);
    flag.setPosition(MOON_X + Math.cos(angle) * MOON_R, MOON_Y + Math.sin(angle) * MOON_R);
    flag.rotation = angle + Math.PI / 2;
    flag.fillStyle(0xffffff);
    flag.fillRect(-2, -44, 4, 44);
    flag.fillStyle(parseInt(PLAYERS[drone.index].body.slice(1), 16));
    flag.fillRect(2, -44, 24, 16);

    const cheer = this.add
      .text(drone.x, drone.y - 60, 'MOON LANDING!', {
        fontFamily: 'Courier New, monospace',
        fontSize: '28px',
        fontStyle: 'bold',
        color: '#ffd23f',
        stroke: '#000000',
        strokeThickness: 6,
      })
      .setOrigin(0.5, 1)
      .setDepth(4);
    this.tweens.add({ targets: cheer, y: cheer.y - 80, alpha: 0, duration: 2500, onComplete: () => cheer.destroy() });
  }

  // Keep every flying drone on screen: follow them up and down, and zoom out
  // when they are far apart.
  updateCamera(dt) {
    const flying = this.drones.filter((d) => d.on || !d.grounded);
    const ys = (flying.length ? flying : this.drones).map((d) => d.y);
    const top = Math.min(...ys);
    const bottom = Math.max(...ys);
    const worldH = H - WORLD_TOP;
    const ease = Math.min(1, dt * 6);

    const zoom = Phaser.Math.Clamp(H / (bottom - top + 420), H / worldH, 1);
    this.camZoom += (zoom - this.camZoom) * ease;
    this.camY += ((top + bottom) / 2 - this.camY) * ease;

    // never show anything below the ground or above the top of space
    const viewH = H / this.camZoom;
    const y = Math.max(WORLD_TOP + viewH / 2, Math.min(H - viewH / 2, this.camY));
    const cam = this.cameras.main;
    cam.setZoom(this.camZoom);
    cam.centerOn(W / 2, y);

    // keep name tags readable when zoomed out
    const labelScale = Math.min(2.5, 1 / this.camZoom);
    for (const drone of this.drones) drone.label.setScale(labelScale);
  }

  // Drones are solid boxes: push overlapping pairs apart and bounce them.
  collideDrones() {
    const limits = {
      x: [HIT_W, W - HIT_W],
      y: [WORLD_TOP + HIT_H + 20, GROUND_Y - (ART_H * SCALE) / 2],
    };
    for (let i = 0; i < this.drones.length; i++) {
      for (let j = i + 1; j < this.drones.length; j++) {
        const a = this.drones[i];
        const b = this.drones[j];
        const overlapX = 2 * HIT_W - Math.abs(b.x - a.x);
        const overlapY = 2 * HIT_H - Math.abs(b.y - a.y);
        if (overlapX <= 0 || overlapY <= 0) continue;

        // separate along the direction where they overlap least
        const axis = overlapX < overlapY ? 'x' : 'y';
        const vel = axis === 'x' ? 'vx' : 'vy';
        const overlap = axis === 'x' ? overlapX : overlapY;
        const dir = b[axis] >= a[axis] ? 1 : -1;
        a[axis] -= (dir * overlap) / 2;
        b[axis] += (dir * overlap) / 2;
        // if one got shoved into a wall or the ground, the other one moves instead
        const [min, max] = limits[axis];
        for (const [me, other] of [[a, b], [b, a]]) {
          const fixed = Phaser.Math.Clamp(me[axis], min, max);
          other[axis] += fixed - me[axis];
          me[axis] = fixed;
        }

        const closing = (a[vel] - b[vel]) * dir; // > 0 when flying into each other
        if (closing > 0) {
          const va = a[vel];
          const vb = b[vel];
          a[vel] = ((1 - BOUNCE) * va + (1 + BOUNCE) * vb) / 2;
          b[vel] = ((1 + BOUNCE) * va + (1 - BOUNCE) * vb) / 2;
          if (closing > 90) sfx.bump();
        }
      }
    }
  }

  addDrone() {
    const index = this.drones.length;
    // spread new drones out left and right of the landing pad
    const side = index % 2 ? -1 : 1;
    const x = W / 2 + side * (140 + 110 * Math.floor((index - 1) / 2));
    const drone = new Drone(this, index, x);
    this.drones.push(drone);
    sfx.join();
    return drone;
  }

  removeDrone(drone) {
    drone.destroy();
    this.drones = this.drones.filter((d) => d !== drone);
    sfx.leave();
  }

  // Match connected gamepads to drones: the first pad shares drone 0 with the
  // keyboard, every extra pad gets a drone of its own.
  syncGamepads() {
    const pads = navigator.getGamepads ? Array.from(navigator.getGamepads()).filter(Boolean) : [];
    const live = new Set(pads.filter((p) => p.connected).map((p) => p.index));

    for (const [padIndex, drone] of this.padToDrone) {
      if (live.has(padIndex)) continue;
      this.padToDrone.delete(padIndex);
      this.padWasPressed.delete(padIndex);
      if (drone !== this.drones[0]) this.removeDrone(drone);
    }

    for (const pad of pads) {
      if (!pad.connected || this.padToDrone.has(pad.index)) continue;
      const taken = new Set(this.padToDrone.values());
      let drone = this.drones.find((d) => !taken.has(d));
      if (!drone) {
        if (this.drones.length >= PLAYERS.length) continue;
        drone = this.addDrone();
      }
      this.padToDrone.set(pad.index, drone);
      // don't treat a button that is already held as a fresh press
      this.padWasPressed.set(pad.index, true);
    }
    return pads;
  }

  update(_time, deltaMs) {
    const dt = Math.min(deltaMs, 50) / 1000;

    for (const cloud of this.clouds) {
      cloud.x += cloud.speed * dt;
      if (cloud.x > W + 80) cloud.x = -80;
    }

    // Sync first: it can add or remove drones, and every drone needs an input slot.
    const pads = this.syncGamepads();
    const inputs = new Map(this.drones.map((d) => [d, { x: 0, y: 0 }]));

    // keyboard -> drone 0
    const first = this.drones[0];
    const key = inputs.get(first);
    if (this.cursors.left.isDown) key.x -= 1;
    if (this.cursors.right.isDown) key.x += 1;
    if (this.cursors.up.isDown) key.y -= 1;
    if (this.cursors.down.isDown) key.y += 1;
    if (Phaser.Input.Keyboard.JustDown(this.enterKey)) first.toggle();

    // gamepads
    for (const pad of pads) {
      const drone = this.padToDrone.get(pad.index);
      if (!drone) continue;
      const input = inputs.get(drone);
      const standard = pad.mapping === 'standard';

      const ax = Number.isFinite(pad.axes[0]) ? pad.axes[0] : 0;
      const ay = Number.isFinite(pad.axes[1]) ? pad.axes[1] : 0;
      if (Math.abs(ax) > DEADZONE) input.x += ax;
      if (Math.abs(ay) > DEADZONE) input.y += ay;
      if (standard) {
        if (pad.buttons[14]?.pressed) input.x -= 1;
        if (pad.buttons[15]?.pressed) input.x += 1;
        if (pad.buttons[12]?.pressed) input.y -= 1;
        if (pad.buttons[13]?.pressed) input.y += 1;
      }

      // any button toggles power (the d-pad is for steering, so it doesn't count)
      const pressed = pad.buttons.some((b, i) => b.pressed && !(standard && i >= 12 && i <= 15));
      if (pressed && !this.padWasPressed.get(pad.index)) {
        unlockAudio();
        drone.toggle();
      }
      this.padWasPressed.set(pad.index, pressed);
    }

    for (const drone of this.drones) {
      const input = inputs.get(drone);
      input.x = Phaser.Math.Clamp(input.x, -1, 1);
      input.y = Phaser.Math.Clamp(input.y, -1, 1);
      drone.update(dt, input);
    }
    this.collideDrones();
    this.updateCamera(dt);

    this.updateTargets();

    this.soundHint.hidden = audioReady();
  }
}

addFullscreenButton();

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: W,
  height: H,
  pixelArt: true,
  backgroundColor: '#05060f',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: DroneScene,
});
