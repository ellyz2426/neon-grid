// Neon Grid VR — Game Manager
// Twin-Stick Arena Shooter (Geometry Wars / Robotron 2084 style)

import {
  World,
  Mesh,
  Group,
  BoxGeometry,
  SphereGeometry,
  CylinderGeometry,
  MeshBasicMaterial,
  MeshStandardMaterial,
  LineBasicMaterial,
  Color,
  Vector3,
  BufferGeometry,
  Float32BufferAttribute,
  LineSegments,
  EdgesGeometry,
  AdditiveBlending,
  AmbientLight,
  PointLight,
  DirectionalLight,
  Object3D,
} from '@iwsdk/core';
import { AudioManager } from './audio';

// ── Types ──────────────────────────────────────────────────────────────

export type GameMode = 'classic' | 'evolved' | 'deadline' | 'pacifism' | 'waves' | 'boss_rush' | 'zen' | 'hardcore';

export interface EnemyData {
  type: EnemyType;
  mesh: Mesh;
  x: number;
  z: number;
  vx: number;
  vz: number;
  hp: number;
  maxHp: number;
  radius: number;
  age: number;
  splitCount?: number;
  orbitAngle?: number;
  orbitSpeed?: number;
  waverPhase?: number;
  bombTimer?: number;
}

export type EnemyType = 'wanderer' | 'chaser' | 'spinner' | 'splitter' | 'weaver' | 'repulsor' | 'gravity_well' | 'bomber' | 'boss';

export interface Bullet {
  mesh: Mesh;
  x: number;
  z: number;
  vx: number;
  vz: number;
  age: number;
  piercing?: boolean;
}

export interface Geom {
  mesh: Mesh;
  x: number;
  z: number;
  value: number;
  age: number;
}

export interface Particle {
  mesh: Mesh;
  x: number;
  z: number;
  vx: number;
  vz: number;
  life: number;
  maxLife: number;
}

export interface PowerUp {
  mesh: Mesh;
  type: PowerUpType;
  x: number;
  z: number;
  age: number;
}

export type PowerUpType = 'rapid_fire' | 'spread_shot' | 'shield' | 'magnet' | 'bomb' | 'drone';

export interface Drone {
  mesh: Mesh;
  angle: number;
  fireTimer: number;
}

export interface Achievement {
  id: string;
  name: string;
  desc: string;
  unlocked: boolean;
}

// ── Constants ──────────────────────────────────────────────────────────

const ARENA_W = 18;
const ARENA_H = 12;
const HALF_W = ARENA_W / 2;
const HALF_H = ARENA_H / 2;
const WALL_HEIGHT = 0.3;
const GRID_Y = 0;
const PLAYER_SPEED = 6;
const BULLET_SPEED = 18;
const FIRE_RATE = 0.12;
const GEOM_MAGNET_RANGE = 2.5;
const POWERUP_DURATION = 8;
const MAX_BULLETS = 80;
const MAX_PARTICLES = 200;
const MAX_ENEMIES = 80;
const MAX_GEOMS = 60;

const ENEMY_COLORS: Record<EnemyType, number> = {
  wanderer: 0x00ffff,
  chaser: 0xff00ff,
  spinner: 0xffff00,
  splitter: 0x00ff00,
  weaver: 0xff8800,
  repulsor: 0x8800ff,
  gravity_well: 0xff0044,
  bomber: 0xff4444,
  boss: 0xff0000,
};

const ENEMY_HP: Record<EnemyType, number> = {
  wanderer: 1, chaser: 1, spinner: 2, splitter: 2,
  weaver: 1, repulsor: 3, gravity_well: 5, bomber: 1, boss: 30,
};

const ENEMY_SPEED: Record<EnemyType, number> = {
  wanderer: 1.5, chaser: 2.8, spinner: 0, splitter: 1.2,
  weaver: 2.5, repulsor: 1.0, gravity_well: 0, bomber: 4.5, boss: 0.8,
};

const SKIN_COLORS = [
  0x00ffff, 0xff00ff, 0xffff00, 0x00ff00, 0xff8800, 0x8888ff, 0xff4488, 0xffffff,
];

const THEME_CONFIGS = [
  { name: 'Cyber', bg: 0x000811, grid: 0x003366, wall: 0x0066cc },
  { name: 'Inferno', bg: 0x110800, grid: 0x663300, wall: 0xcc6600 },
  { name: 'Matrix', bg: 0x001100, grid: 0x003300, wall: 0x00cc00 },
  { name: 'Vaporwave', bg: 0x110022, grid: 0x440066, wall: 0xcc00ff },
  { name: 'Arctic', bg: 0x001122, grid: 0x224466, wall: 0x88ccff },
];

const MODE_NAMES: Record<GameMode, string> = {
  classic: 'Classic', evolved: 'Evolved', deadline: 'Deadline',
  pacifism: 'Pacifism', waves: 'Waves', boss_rush: 'Boss Rush',
  zen: 'Zen', hardcore: 'Hardcore',
};

const MODE_DESCS: Record<GameMode, string> = {
  classic: '3 lives, infinite waves',
  evolved: 'New enemies unlock over time',
  deadline: '90s score attack',
  pacifism: 'No shooting - dodge to survive',
  waves: 'Discrete wave-based with counter',
  boss_rush: 'Boss every wave',
  zen: 'Infinite lives, no score',
  hardcore: '1 life, faster enemies',
};

// ── Module-level game instance ─────────────────────────────────────
let _gameInstance: GameManager | null = null;
export function setGameInstance(g: GameManager) { _gameInstance = g; }
export function getGame(): GameManager | null { return _gameInstance; }

// ── Game Manager ───────────────────────────────────────────────────────

export class GameManager {
  world: World;
  audio: AudioManager;
  arenaGroup = new Group();
  playerMesh!: Mesh;

  // State
  state: 'title' | 'countdown' | 'playing' | 'paused' | 'gameover' = 'title';
  mode: GameMode = 'classic';
  score = 0;
  highScores: Record<GameMode, number> = {
    classic: 0, evolved: 0, deadline: 0, pacifism: 0,
    waves: 0, boss_rush: 0, zen: 0, hardcore: 0,
  };
  multiplier = 1;
  multiplierCount = 0;
  lives = 3;
  wave = 0;
  waveTimer = 0;
  deadlineTimer = 90;
  totalTime = 0;
  totalKills = 0;
  totalGeoms = 0;
  sessionKills = 0;
  sessionGeoms = 0;
  sessionTime = 0;
  bestMultiplier = 1;
  bestWave = 0;
  gamesPlayed = 0;

  // Player
  px = 0;
  pz = 0;
  aimX = 0;
  aimZ = -1;
  fireTimer = 0;
  invincibleTimer = 0;
  playerRadius = 0.2;
  shakeTimer = 0;
  shakeIntensity = 0;

  // Power-ups
  activePower: PowerUpType | null = null;
  powerTimer = 0;
  rapidFireRate = 0.05;
  shieldActive = false;
  magnetActive = false;

  // Collections
  enemies: EnemyData[] = [];
  bullets: Bullet[] = [];
  geoms: Geom[] = [];
  particles: Particle[] = [];
  powerups: PowerUp[] = [];
  drones: Drone[] = [];

  // Spawn
  spawnTimer = 0;
  spawnRate = 2.0;
  evolvedUnlockTimer = 0;
  evolvedTypes: EnemyType[] = ['wanderer'];
  waveClearTimer = 0;
  waveActive = false;
  waveEnemiesLeft = 0;

  // Visual
  skinIndex = 0;
  themeIndex = 0;
  countdownValue = 3;
  countdownTimer = 0;
  gridPulse = 0;

  // Achievements
  achievements: Achievement[] = [];

  // Settings
  sfxVolume = 0.5;
  musicVolume = 0.3;

  // Pools
  private bulletPool: Mesh[] = [];
  private particlePool: Mesh[] = [];
  private enemyPool: Map<EnemyType, Mesh[]> = new Map();
  private geomPool: Mesh[] = [];

  constructor(world: World) {
    this.world = world;
    this.audio = new AudioManager();
    this.initAchievements();
    this.loadState();
  }

  // ── Initialization ─────────────────────────────────────────────────

  init() {
    this.buildArena();
    this.buildPlayer();
    this.world.scene.add(this.arenaGroup);
  }

  private buildArena() {
    const theme = THEME_CONFIGS[this.themeIndex];

    // Grid floor
    const gridGeo = new BufferGeometry();
    const verts: number[] = [];
    const step = 1;
    for (let x = -HALF_W; x <= HALF_W; x += step) {
      verts.push(x, GRID_Y, -HALF_H, x, GRID_Y, HALF_H);
    }
    for (let z = -HALF_H; z <= HALF_H; z += step) {
      verts.push(-HALF_W, GRID_Y, z, HALF_W, GRID_Y, z);
    }
    gridGeo.setAttribute('position', new Float32BufferAttribute(verts, 3));
    const gridMat = new LineBasicMaterial({ color: theme.grid, transparent: true, opacity: 0.4 });
    const grid = new LineSegments(gridGeo, gridMat);
    grid.name = 'grid';
    this.arenaGroup.add(grid);

    // Arena floor (solid dark)
    const floorGeo = new BoxGeometry(ARENA_W, 0.02, ARENA_H);
    const floorMat = new MeshBasicMaterial({ color: theme.bg });
    const floor = new Mesh(floorGeo, floorMat);
    floor.position.set(0, GRID_Y - 0.01, 0);
    this.arenaGroup.add(floor);

    // Walls
    const wallMat = new MeshBasicMaterial({ color: theme.wall, transparent: true, opacity: 0.6 });
    const wallConfigs = [
      { w: ARENA_W + 0.2, h: WALL_HEIGHT, d: 0.1, x: 0, z: -HALF_H },
      { w: ARENA_W + 0.2, h: WALL_HEIGHT, d: 0.1, x: 0, z: HALF_H },
      { w: 0.1, h: WALL_HEIGHT, d: ARENA_H, x: -HALF_W, z: 0 },
      { w: 0.1, h: WALL_HEIGHT, d: ARENA_H, x: HALF_W, z: 0 },
    ];
    for (const wc of wallConfigs) {
      const wGeo = new BoxGeometry(wc.w, wc.h, wc.d);
      const wall = new Mesh(wGeo, wallMat.clone());
      wall.position.set(wc.x, GRID_Y + wc.h / 2, wc.z);
      this.arenaGroup.add(wall);
    }

    // Corner glow points
    const corners = [
      [-HALF_W, -HALF_H], [HALF_W, -HALF_H],
      [-HALF_W, HALF_H], [HALF_W, HALF_H],
    ];
    for (const [cx, cz] of corners) {
      const glow = new PointLight(theme.wall, 0.5, 5);
      glow.position.set(cx, GRID_Y + 0.5, cz);
      this.arenaGroup.add(glow);
    }

    // Ambient + directional light
    const ambient = new AmbientLight(0x111122, 0.3);
    this.arenaGroup.add(ambient);
    const dir = new DirectionalLight(0x4444ff, 0.3);
    dir.position.set(0, 10, 0);
    this.arenaGroup.add(dir);
  }

  private buildPlayer() {
    const color = SKIN_COLORS[this.skinIndex];
    const bodyGeo = new CylinderGeometry(0, 0.2, 0.15, 3);
    const bodyMat = new MeshBasicMaterial({ color, transparent: true, opacity: 0.9 });
    this.playerMesh = new Mesh(bodyGeo, bodyMat);
    this.playerMesh.rotation.x = -Math.PI / 2;
    this.playerMesh.position.set(0, GRID_Y + 0.05, 0);

    // Edge glow
    const edgeGeo = new EdgesGeometry(bodyGeo);
    const edgeMat = new LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 });
    const edges = new LineSegments(edgeGeo, edgeMat);
    this.playerMesh.add(edges);

    this.arenaGroup.add(this.playerMesh);
  }

  // ── State Persistence ──────────────────────────────────────────────

  loadState() {
    try {
      const data = localStorage.getItem('neon-grid-save');
      if (!data) return;
      const s = JSON.parse(data);
      this.highScores = s.highScores || this.highScores;
      this.totalKills = s.totalKills || 0;
      this.totalGeoms = s.totalGeoms || 0;
      this.totalTime = s.totalTime || 0;
      this.gamesPlayed = s.gamesPlayed || 0;
      this.bestMultiplier = s.bestMultiplier || 1;
      this.bestWave = s.bestWave || 0;
      this.skinIndex = s.skinIndex || 0;
      this.themeIndex = s.themeIndex || 0;
      this.sfxVolume = s.sfxVolume ?? 0.5;
      this.musicVolume = s.musicVolume ?? 0.3;
      if (s.achievements) {
        for (const a of this.achievements) {
          if (s.achievements[a.id]) a.unlocked = true;
        }
      }
    } catch { /* ignore */ }
  }

  saveState() {
    try {
      const achvMap: Record<string, boolean> = {};
      for (const a of this.achievements) {
        if (a.unlocked) achvMap[a.id] = true;
      }
      localStorage.setItem('neon-grid-save', JSON.stringify({
        highScores: this.highScores,
        totalKills: this.totalKills,
        totalGeoms: this.totalGeoms,
        totalTime: this.totalTime,
        gamesPlayed: this.gamesPlayed,
        bestMultiplier: this.bestMultiplier,
        bestWave: this.bestWave,
        skinIndex: this.skinIndex,
        themeIndex: this.themeIndex,
        sfxVolume: this.sfxVolume,
        musicVolume: this.musicVolume,
        achievements: achvMap,
      }));
    } catch { /* ignore */ }
  }

  // ── Game Flow ──────────────────────────────────────────────────────

  startGame(mode: GameMode) {
    this.mode = mode;
    this.score = 0;
    this.multiplier = 1;
    this.multiplierCount = 0;
    this.lives = mode === 'hardcore' ? 1 : (mode === 'zen' ? 99 : 3);
    this.wave = 0;
    this.waveTimer = 0;
    this.deadlineTimer = 90;
    this.sessionKills = 0;
    this.sessionGeoms = 0;
    this.sessionTime = 0;
    this.px = 0;
    this.pz = 0;
    this.aimX = 0;
    this.aimZ = -1;
    this.fireTimer = 0;
    this.invincibleTimer = 1.5;
    this.activePower = null;
    this.powerTimer = 0;
    this.shieldActive = false;
    this.magnetActive = false;
    this.spawnTimer = 0;
    this.spawnRate = 2.0;
    this.evolvedUnlockTimer = 0;
    this.evolvedTypes = ['wanderer'];
    this.waveActive = false;
    this.waveEnemiesLeft = 0;
    this.waveClearTimer = 0;
    this.countdownValue = 3;
    this.countdownTimer = 0;

    this.clearAll();
    this.playerMesh.position.set(0, GRID_Y + 0.05, 0);
    this.playerMesh.visible = true;

    this.state = 'countdown';
    this.audio.play('start', this.sfxVolume);
    this.gamesPlayed++;
  }

  private clearAll() {
    for (const e of this.enemies) this.arenaGroup.remove(e.mesh);
    for (const b of this.bullets) this.arenaGroup.remove(b.mesh);
    for (const g of this.geoms) this.arenaGroup.remove(g.mesh);
    for (const p of this.particles) this.arenaGroup.remove(p.mesh);
    for (const pu of this.powerups) this.arenaGroup.remove(pu.mesh);
    for (const d of this.drones) this.arenaGroup.remove(d.mesh);
    this.enemies = [];
    this.bullets = [];
    this.geoms = [];
    this.particles = [];
    this.powerups = [];
    this.drones = [];
  }

  endGame() {
    this.state = 'gameover';
    if (this.score > this.highScores[this.mode]) {
      this.highScores[this.mode] = this.score;
    }
    this.totalKills += this.sessionKills;
    this.totalGeoms += this.sessionGeoms;
    this.totalTime += this.sessionTime;
    if (this.multiplier > this.bestMultiplier) this.bestMultiplier = this.multiplier;
    if (this.wave > this.bestWave) this.bestWave = this.wave;
    this.saveState();
    this.checkAchievements();
    this.audio.play('death', this.sfxVolume);
  }

  togglePause() {
    if (this.state === 'playing') {
      this.state = 'paused';
    } else if (this.state === 'paused') {
      this.state = 'playing';
    }
  }

  // ── Core Update ────────────────────────────────────────────────────

  update(delta: number, moveX: number, moveZ: number, aimX: number, aimZ: number, shooting: boolean) {
    if (this.state === 'countdown') {
      this.countdownTimer += delta;
      if (this.countdownTimer >= 1) {
        this.countdownTimer -= 1;
        this.countdownValue--;
        if (this.countdownValue <= 0) {
          this.state = 'playing';
          this.wave = 1;
          this.waveActive = true;
          if (this.mode === 'waves' || this.mode === 'boss_rush') {
            this.startWave();
          }
        }
        this.audio.play('tick', this.sfxVolume * 0.5);
      }
      return;
    }

    if (this.state !== 'playing') return;

    this.sessionTime += delta;
    this.gridPulse += delta;

    // Deadline mode timer
    if (this.mode === 'deadline') {
      this.deadlineTimer -= delta;
      if (this.deadlineTimer <= 0) {
        this.endGame();
        return;
      }
    }

    // Player movement
    this.updatePlayer(delta, moveX, moveZ);

    // Aiming
    const aimLen = Math.sqrt(aimX * aimX + aimZ * aimZ);
    if (aimLen > 0.1) {
      this.aimX = aimX / aimLen;
      this.aimZ = aimZ / aimLen;
    }

    // Shooting
    if (this.mode !== 'pacifism') {
      this.fireTimer -= delta;
      if (shooting && this.fireTimer <= 0) {
        const rate = this.activePower === 'rapid_fire' ? this.rapidFireRate : FIRE_RATE;
        this.fireTimer = rate;
        this.fireBullet();
      }
    }

    // Update entities
    this.updateBullets(delta);
    this.updateEnemies(delta);
    this.updateGeoms(delta);
    this.updateParticles(delta);
    this.updatePowerups(delta);
    this.updateDrones(delta);
    this.updateSpawning(delta);
    this.checkCollisions();

    // Power-up timer
    if (this.activePower) {
      this.powerTimer -= delta;
      if (this.powerTimer <= 0) {
        this.deactivatePower();
      }
    }

    // Invincibility
    if (this.invincibleTimer > 0) {
      this.invincibleTimer -= delta;
      this.playerMesh.visible = Math.floor(this.invincibleTimer * 10) % 2 === 0;
    } else {
      this.playerMesh.visible = true;
    }

    // Screen shake
    if (this.shakeTimer > 0) {
      this.shakeTimer -= delta;
      const sx = (Math.random() - 0.5) * this.shakeIntensity * (this.shakeTimer / 0.3);
      const sz = (Math.random() - 0.5) * this.shakeIntensity * (this.shakeTimer / 0.3);
      this.arenaGroup.position.set(sx, 0, sz);
    } else {
      this.arenaGroup.position.set(0, 0, 0);
    }

    // Grid pulse
    const grid = this.arenaGroup.getObjectByName('grid') as LineSegments | null;
    if (grid) {
      const mat = grid.material as LineBasicMaterial;
      mat.opacity = 0.3 + Math.sin(this.gridPulse * 2) * 0.1;
    }
  }

  // ── Player ─────────────────────────────────────────────────────────

  private updatePlayer(delta: number, mx: number, mz: number) {
    const speed = PLAYER_SPEED * delta;
    this.px += mx * speed;
    this.pz += mz * speed;

    // Clamp to arena
    this.px = Math.max(-HALF_W + 0.3, Math.min(HALF_W - 0.3, this.px));
    this.pz = Math.max(-HALF_H + 0.3, Math.min(HALF_H - 0.3, this.pz));

    this.playerMesh.position.set(this.px, GRID_Y + 0.05, this.pz);

    // Rotate toward aim direction
    const angle = Math.atan2(this.aimX, this.aimZ);
    this.playerMesh.rotation.set(-Math.PI / 2, 0, -angle);
  }

  // ── Bullets ────────────────────────────────────────────────────────

  private fireBullet() {
    if (this.bullets.length >= MAX_BULLETS) return;

    if (this.activePower === 'spread_shot') {
      // Fire 5 bullets in a spread
      for (let i = -2; i <= 2; i++) {
        const angle = Math.atan2(this.aimX, this.aimZ) + i * 0.15;
        this.createBullet(Math.sin(angle), Math.cos(angle));
      }
    } else {
      this.createBullet(this.aimX, this.aimZ);
    }

    this.audio.play('shoot', this.sfxVolume * 0.3);
  }

  private createBullet(dx: number, dz: number) {
    const geo = new SphereGeometry(0.04, 4, 4);
    const mat = new MeshBasicMaterial({
      color: SKIN_COLORS[this.skinIndex],
      transparent: true,
      opacity: 0.9,
    });
    const mesh = new Mesh(geo, mat);
    mesh.position.set(this.px, GRID_Y + 0.05, this.pz);
    this.arenaGroup.add(mesh);

    this.bullets.push({
      mesh,
      x: this.px,
      z: this.pz,
      vx: dx * BULLET_SPEED,
      vz: dz * BULLET_SPEED,
      age: 0,
    });
  }

  private updateBullets(delta: number) {
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.x += b.vx * delta;
      b.z += b.vz * delta;
      b.age += delta;
      b.mesh.position.set(b.x, GRID_Y + 0.05, b.z);

      // Remove if out of bounds or old
      if (b.x < -HALF_W - 1 || b.x > HALF_W + 1 ||
          b.z < -HALF_H - 1 || b.z > HALF_H + 1 || b.age > 2) {
        this.arenaGroup.remove(b.mesh);
        this.bullets.splice(i, 1);
      }
    }
  }

  // ── Enemies ────────────────────────────────────────────────────────

  spawnEnemy(type: EnemyType, x?: number, z?: number) {
    if (this.enemies.length >= MAX_ENEMIES) return;

    const color = ENEMY_COLORS[type];
    let geo: BoxGeometry | SphereGeometry | CylinderGeometry;

    switch (type) {
      case 'wanderer':
        geo = new BoxGeometry(0.25, 0.25, 0.25);
        break;
      case 'chaser':
        geo = new CylinderGeometry(0, 0.2, 0.3, 4);
        break;
      case 'spinner':
        geo = new BoxGeometry(0.3, 0.05, 0.3);
        break;
      case 'splitter':
        geo = new SphereGeometry(0.2, 6, 4);
        break;
      case 'weaver':
        geo = new CylinderGeometry(0.08, 0.08, 0.3, 6);
        break;
      case 'repulsor':
        geo = new SphereGeometry(0.25, 8, 6);
        break;
      case 'gravity_well':
        geo = new SphereGeometry(0.35, 12, 8);
        break;
      case 'bomber':
        geo = new BoxGeometry(0.2, 0.2, 0.2);
        break;
      case 'boss':
        geo = new SphereGeometry(0.5, 12, 8);
        break;
      default:
        geo = new BoxGeometry(0.25, 0.25, 0.25);
    }

    const mat = new MeshBasicMaterial({ color, transparent: true, opacity: 0.85 });
    const mesh = new Mesh(geo, mat);

    // Edge wireframe
    const edgeGeo = new EdgesGeometry(geo);
    const edgeMat = new LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5 });
    mesh.add(new LineSegments(edgeGeo, edgeMat));

    // Spawn at edge if no position given
    if (x === undefined || z === undefined) {
      const side = Math.floor(Math.random() * 4);
      switch (side) {
        case 0: x = -HALF_W; z = (Math.random() - 0.5) * ARENA_H; break;
        case 1: x = HALF_W; z = (Math.random() - 0.5) * ARENA_H; break;
        case 2: x = (Math.random() - 0.5) * ARENA_W; z = -HALF_H; break;
        default: x = (Math.random() - 0.5) * ARENA_W; z = HALF_H; break;
      }
    }

    mesh.position.set(x, GRID_Y + 0.15, z);
    this.arenaGroup.add(mesh);

    const speed = ENEMY_SPEED[type] * (this.mode === 'hardcore' ? 1.5 : 1);
    const angle = Math.random() * Math.PI * 2;

    this.enemies.push({
      type, mesh, x, z,
      vx: Math.cos(angle) * speed,
      vz: Math.sin(angle) * speed,
      hp: ENEMY_HP[type] * (type === 'boss' ? (1 + this.wave * 0.5) : 1),
      maxHp: ENEMY_HP[type],
      radius: type === 'boss' ? 0.5 : (type === 'gravity_well' ? 0.35 : 0.2),
      age: 0,
      splitCount: type === 'splitter' ? 2 : 0,
      orbitAngle: Math.random() * Math.PI * 2,
      orbitSpeed: (Math.random() * 2 + 1) * (Math.random() > 0.5 ? 1 : -1),
      waverPhase: Math.random() * Math.PI * 2,
      bombTimer: type === 'bomber' ? 3 + Math.random() * 2 : 0,
    });
  }

  private updateEnemies(delta: number) {
    for (const e of this.enemies) {
      e.age += delta;
      const speed = ENEMY_SPEED[e.type] * (this.mode === 'hardcore' ? 1.5 : 1);

      switch (e.type) {
        case 'wanderer':
          // Drift randomly, bounce off walls
          e.x += e.vx * delta;
          e.z += e.vz * delta;
          if (e.x < -HALF_W || e.x > HALF_W) e.vx *= -1;
          if (e.z < -HALF_H || e.z > HALF_H) e.vz *= -1;
          e.mesh.rotation.y += delta * 2;
          break;

        case 'chaser': {
          // Pursue player
          const dx = this.px - e.x;
          const dz = this.pz - e.z;
          const dist = Math.sqrt(dx * dx + dz * dz) || 1;
          e.vx = (dx / dist) * speed;
          e.vz = (dz / dist) * speed;
          e.x += e.vx * delta;
          e.z += e.vz * delta;
          e.mesh.rotation.y = Math.atan2(dx, dz);
          break;
        }

        case 'spinner':
          // Orbit in place
          e.orbitAngle = (e.orbitAngle || 0) + (e.orbitSpeed || 2) * delta;
          e.mesh.rotation.y += delta * 5;
          // Slowly drift toward player
          {
            const dx = this.px - e.x;
            const dz = this.pz - e.z;
            const dist = Math.sqrt(dx * dx + dz * dz) || 1;
            e.x += (dx / dist) * 0.5 * delta;
            e.z += (dz / dist) * 0.5 * delta;
          }
          break;

        case 'splitter':
          // Similar to wanderer but slower
          e.x += e.vx * delta;
          e.z += e.vz * delta;
          if (e.x < -HALF_W || e.x > HALF_W) e.vx *= -1;
          if (e.z < -HALF_H || e.z > HALF_H) e.vz *= -1;
          e.mesh.rotation.x += delta;
          break;

        case 'weaver': {
          // Snake-like motion toward player
          const dx = this.px - e.x;
          const dz = this.pz - e.z;
          const dist = Math.sqrt(dx * dx + dz * dz) || 1;
          e.waverPhase = (e.waverPhase || 0) + delta * 4;
          const sway = Math.sin(e.waverPhase) * 2;
          e.vx = (dx / dist) * speed + (-dz / dist) * sway;
          e.vz = (dz / dist) * speed + (dx / dist) * sway;
          e.x += e.vx * delta;
          e.z += e.vz * delta;
          break;
        }

        case 'repulsor':
          // Push player away, slowly approach
          {
            const dx = this.px - e.x;
            const dz = this.pz - e.z;
            const dist = Math.sqrt(dx * dx + dz * dz) || 1;
            e.x += (dx / dist) * speed * delta;
            e.z += (dz / dist) * speed * delta;
            e.mesh.rotation.y += delta * 3;
          }
          break;

        case 'gravity_well':
          // Stationary, pulses
          e.mesh.scale.setScalar(1 + Math.sin(e.age * 3) * 0.1);
          break;

        case 'bomber': {
          // Rush toward player
          const dx = this.px - e.x;
          const dz = this.pz - e.z;
          const dist = Math.sqrt(dx * dx + dz * dz) || 1;
          e.vx = (dx / dist) * speed;
          e.vz = (dz / dist) * speed;
          e.x += e.vx * delta;
          e.z += e.vz * delta;
          e.mesh.scale.setScalar(1 + Math.sin(e.age * 8) * 0.15);
          break;
        }

        case 'boss': {
          // Slow movement, fires projectiles (handled in spawn system)
          const dx = this.px - e.x;
          const dz = this.pz - e.z;
          const dist = Math.sqrt(dx * dx + dz * dz) || 1;
          e.x += (dx / dist) * speed * delta;
          e.z += (dz / dist) * speed * delta;
          e.mesh.rotation.y += delta;
          break;
        }
      }

      // Clamp to arena
      e.x = Math.max(-HALF_W + 0.2, Math.min(HALF_W - 0.2, e.x));
      e.z = Math.max(-HALF_H + 0.2, Math.min(HALF_H - 0.2, e.z));
      e.mesh.position.set(e.x, GRID_Y + 0.15, e.z);
    }
  }

  // ── Geoms ──────────────────────────────────────────────────────────

  private spawnGeom(x: number, z: number, value: number) {
    if (this.geoms.length >= MAX_GEOMS) return;

    const geo = new BoxGeometry(0.08, 0.08, 0.08);
    const mat = new MeshBasicMaterial({
      color: 0x00ff88,
      transparent: true,
      opacity: 0.9,
    });
    const mesh = new Mesh(geo, mat);
    mesh.position.set(x, GRID_Y + 0.08, z);
    mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, 0);
    this.arenaGroup.add(mesh);

    this.geoms.push({ mesh, x, z, value, age: 0 });
  }

  private updateGeoms(delta: number) {
    const magnetRange = this.magnetActive ? ARENA_W : GEOM_MAGNET_RANGE;

    for (let i = this.geoms.length - 1; i >= 0; i--) {
      const g = this.geoms[i];
      g.age += delta;
      g.mesh.rotation.y += delta * 3;

      // Attract toward player if close or magnet active
      const dx = this.px - g.x;
      const dz = this.pz - g.z;
      const dist = Math.sqrt(dx * dx + dz * dz);

      if (dist < magnetRange) {
        const pull = this.magnetActive ? 12 : 6;
        g.x += (dx / dist) * pull * delta;
        g.z += (dz / dist) * pull * delta;
        g.mesh.position.set(g.x, GRID_Y + 0.08, g.z);
      }

      // Collect
      if (dist < 0.4) {
        this.score += g.value * this.multiplier;
        this.sessionGeoms++;
        this.arenaGroup.remove(g.mesh);
        this.geoms.splice(i, 1);
        this.audio.play('geom', this.sfxVolume * 0.4);
        continue;
      }

      // Fade out old geoms
      if (g.age > 10) {
        this.arenaGroup.remove(g.mesh);
        this.geoms.splice(i, 1);
      }
    }
  }

  // ── Particles ──────────────────────────────────────────────────────

  spawnParticles(x: number, z: number, color: number, count: number) {
    for (let i = 0; i < count && this.particles.length < MAX_PARTICLES; i++) {
      const geo = new BoxGeometry(0.03, 0.03, 0.03);
      const mat = new MeshBasicMaterial({ color, transparent: true, opacity: 1 });
      const mesh = new Mesh(geo, mat);
      mesh.position.set(x, GRID_Y + 0.1, z);
      this.arenaGroup.add(mesh);

      const angle = Math.random() * Math.PI * 2;
      const speed = 2 + Math.random() * 6;
      const life = 0.3 + Math.random() * 0.5;

      this.particles.push({
        mesh, x, z,
        vx: Math.cos(angle) * speed,
        vz: Math.sin(angle) * speed,
        life, maxLife: life,
      });
    }
  }

  private updateParticles(delta: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= delta;
      p.x += p.vx * delta;
      p.z += p.vz * delta;
      p.vx *= 0.95;
      p.vz *= 0.95;

      const t = p.life / p.maxLife;
      p.mesh.position.set(p.x, GRID_Y + 0.1 * t, p.z);
      const mat = p.mesh.material as MeshBasicMaterial;
      mat.opacity = t;
      p.mesh.scale.setScalar(t);

      if (p.life <= 0) {
        this.arenaGroup.remove(p.mesh);
        this.particles.splice(i, 1);
      }
    }
  }

  // ── Power-ups ──────────────────────────────────────────────────────

  private spawnPowerUp(x: number, z: number) {
    if (this.powerups.length >= 3) return;
    if (Math.random() > 0.15) return; // 15% chance

    const types: PowerUpType[] = ['rapid_fire', 'spread_shot', 'shield', 'magnet', 'bomb', 'drone'];
    const type = types[Math.floor(Math.random() * types.length)];
    const colors: Record<PowerUpType, number> = {
      rapid_fire: 0xff8800,
      spread_shot: 0x00ff00,
      shield: 0x0088ff,
      magnet: 0xff00ff,
      bomb: 0xff0000,
      drone: 0xffff00,
    };

    const geo = new SphereGeometry(0.12, 8, 6);
    const mat = new MeshBasicMaterial({ color: colors[type], transparent: true, opacity: 0.8 });
    const mesh = new Mesh(geo, mat);
    mesh.position.set(x, GRID_Y + 0.15, z);
    this.arenaGroup.add(mesh);

    this.powerups.push({ mesh, type, x, z, age: 0 });
  }

  private updatePowerups(delta: number) {
    for (let i = this.powerups.length - 1; i >= 0; i--) {
      const pu = this.powerups[i];
      pu.age += delta;
      pu.mesh.rotation.y += delta * 4;
      pu.mesh.position.y = GRID_Y + 0.15 + Math.sin(pu.age * 3) * 0.05;

      // Collect
      const dx = this.px - pu.x;
      const dz = this.pz - pu.z;
      const dist = Math.sqrt(dx * dx + dz * dz);
      if (dist < 0.4) {
        this.activatePower(pu.type);
        this.arenaGroup.remove(pu.mesh);
        this.powerups.splice(i, 1);
        this.audio.play('powerup', this.sfxVolume);
        continue;
      }

      // Expire
      if (pu.age > 12) {
        this.arenaGroup.remove(pu.mesh);
        this.powerups.splice(i, 1);
      }
    }
  }

  private activatePower(type: PowerUpType) {
    if (type === 'bomb') {
      // Screen clear
      this.screenClear();
      return;
    }

    if (type === 'drone') {
      this.spawnDrone();
      return;
    }

    this.activePower = type;
    this.powerTimer = POWERUP_DURATION;

    switch (type) {
      case 'shield': this.shieldActive = true; break;
      case 'magnet': this.magnetActive = true; break;
    }
  }

  private deactivatePower() {
    this.shieldActive = false;
    this.magnetActive = false;
    this.activePower = null;
    this.powerTimer = 0;
  }

  private screenClear() {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      this.spawnParticles(e.x, e.z, ENEMY_COLORS[e.type], 8);
      this.spawnGeom(e.x, e.z, 5);
      this.arenaGroup.remove(e.mesh);
    }
    this.score += this.enemies.length * 25 * this.multiplier;
    this.sessionKills += this.enemies.length;
    this.enemies = [];
    this.shakeTimer = 0.4;
    this.shakeIntensity = 0.15;
    this.audio.play('bomb', this.sfxVolume);
  }

  // ── Drones ─────────────────────────────────────────────────────────

  private spawnDrone() {
    if (this.drones.length >= 2) return;

    const geo = new CylinderGeometry(0, 0.1, 0.1, 3);
    const mat = new MeshBasicMaterial({ color: 0xffff00, transparent: true, opacity: 0.8 });
    const mesh = new Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    this.arenaGroup.add(mesh);

    this.drones.push({
      mesh,
      angle: this.drones.length * Math.PI,
      fireTimer: 0,
    });
  }

  private updateDrones(delta: number) {
    for (let i = this.drones.length - 1; i >= 0; i--) {
      const d = this.drones[i];
      d.angle += delta * 3;
      const orbR = 0.6;
      const dx = this.px + Math.cos(d.angle) * orbR;
      const dz = this.pz + Math.sin(d.angle) * orbR;
      d.mesh.position.set(dx, GRID_Y + 0.1, dz);

      // Fire at nearest enemy
      d.fireTimer -= delta;
      if (d.fireTimer <= 0 && this.enemies.length > 0) {
        d.fireTimer = 0.3;
        let nearest = this.enemies[0];
        let nearDist = Infinity;
        for (const e of this.enemies) {
          const ex = e.x - dx;
          const ez = e.z - dz;
          const ed = ex * ex + ez * ez;
          if (ed < nearDist) { nearDist = ed; nearest = e; }
        }
        const ax = nearest.x - dx;
        const az = nearest.z - dz;
        const al = Math.sqrt(ax * ax + az * az) || 1;
        this.createDroneBullet(dx, dz, ax / al, az / al);
      }
    }
  }

  private createDroneBullet(x: number, z: number, dx: number, dz: number) {
    if (this.bullets.length >= MAX_BULLETS) return;
    const geo = new SphereGeometry(0.03, 4, 4);
    const mat = new MeshBasicMaterial({ color: 0xffff00, transparent: true, opacity: 0.9 });
    const mesh = new Mesh(geo, mat);
    mesh.position.set(x, GRID_Y + 0.05, z);
    this.arenaGroup.add(mesh);
    this.bullets.push({ mesh, x, z, vx: dx * BULLET_SPEED * 0.7, vz: dz * BULLET_SPEED * 0.7, age: 0 });
  }

  // ── Spawning ───────────────────────────────────────────────────────

  private updateSpawning(delta: number) {
    if (this.mode === 'waves' || this.mode === 'boss_rush') {
      this.updateWaveMode(delta);
      return;
    }

    this.spawnTimer -= delta;
    if (this.spawnTimer <= 0) {
      this.spawnTimer = this.spawnRate;
      this.spawnRate = Math.max(0.4, this.spawnRate - 0.02);

      // Select enemy type
      if (this.mode === 'evolved') {
        this.evolvedUnlockTimer += this.spawnRate;
        if (this.evolvedUnlockTimer > 15 && !this.evolvedTypes.includes('chaser')) this.evolvedTypes.push('chaser');
        if (this.evolvedUnlockTimer > 30 && !this.evolvedTypes.includes('spinner')) this.evolvedTypes.push('spinner');
        if (this.evolvedUnlockTimer > 50 && !this.evolvedTypes.includes('splitter')) this.evolvedTypes.push('splitter');
        if (this.evolvedUnlockTimer > 70 && !this.evolvedTypes.includes('weaver')) this.evolvedTypes.push('weaver');
        if (this.evolvedUnlockTimer > 90 && !this.evolvedTypes.includes('repulsor')) this.evolvedTypes.push('repulsor');
        if (this.evolvedUnlockTimer > 120 && !this.evolvedTypes.includes('bomber')) this.evolvedTypes.push('bomber');
        if (this.evolvedUnlockTimer > 150 && !this.evolvedTypes.includes('gravity_well')) this.evolvedTypes.push('gravity_well');
      }

      const types: EnemyType[] = this.mode === 'evolved' ? this.evolvedTypes : this.getTypesForWave();
      const type = types[Math.floor(Math.random() * types.length)];
      const count = 1 + Math.floor(this.sessionTime / 30);
      for (let i = 0; i < Math.min(count, 4); i++) {
        this.spawnEnemy(type);
      }

      // Boss spawn every 5 pseudo-waves in classic/hardcore
      this.waveTimer += this.spawnRate;
      if (this.waveTimer > 20) {
        this.waveTimer = 0;
        this.wave++;
        if (this.wave % 5 === 0) {
          this.spawnEnemy('boss');
        }
      }
    }
  }

  private getTypesForWave(): EnemyType[] {
    const w = this.wave;
    const types: EnemyType[] = ['wanderer'];
    if (w >= 2) types.push('chaser');
    if (w >= 3) types.push('spinner');
    if (w >= 4) types.push('splitter');
    if (w >= 5) types.push('weaver');
    if (w >= 7) types.push('repulsor');
    if (w >= 8) types.push('bomber');
    if (w >= 10) types.push('gravity_well');
    return types;
  }

  private updateWaveMode(delta: number) {
    if (!this.waveActive) {
      this.waveClearTimer -= delta;
      if (this.waveClearTimer <= 0) {
        this.wave++;
        this.waveActive = true;
        this.startWave();
      }
      return;
    }

    // Check if wave is cleared
    if (this.enemies.length === 0 && this.waveEnemiesLeft <= 0) {
      this.waveActive = false;
      this.waveClearTimer = 2;
    }

    // Staggered spawning
    if (this.waveEnemiesLeft > 0) {
      this.spawnTimer -= delta;
      if (this.spawnTimer <= 0) {
        this.spawnTimer = 0.6;
        const types = this.mode === 'boss_rush'
          ? (['boss'] as EnemyType[])
          : this.getTypesForWave();
        const type = types[Math.floor(Math.random() * types.length)];
        this.spawnEnemy(type);
        this.waveEnemiesLeft--;
      }
    }
  }

  private startWave() {
    const baseCount = this.mode === 'boss_rush' ? 1 : 5;
    this.waveEnemiesLeft = baseCount + Math.floor(this.wave * 1.5);
    this.spawnTimer = 0;
    this.audio.play('wave', this.sfxVolume * 0.5);
  }

  // ── Collisions ─────────────────────────────────────────────────────

  private checkCollisions() {
    // Bullet-Enemy
    for (let bi = this.bullets.length - 1; bi >= 0; bi--) {
      const b = this.bullets[bi];
      for (let ei = this.enemies.length - 1; ei >= 0; ei--) {
        const e = this.enemies[ei];
        const dx = b.x - e.x;
        const dz = b.z - e.z;
        const dist = Math.sqrt(dx * dx + dz * dz);
        if (dist < e.radius + 0.05) {
          e.hp--;
          if (e.hp <= 0) {
            this.killEnemy(ei);
          } else {
            // Hit flash
            const mat = e.mesh.material as MeshBasicMaterial;
            mat.color.set(0xffffff);
            setTimeout(() => mat.color.set(ENEMY_COLORS[e.type]), 50);
            this.audio.play('hit', this.sfxVolume * 0.3);
          }
          this.arenaGroup.remove(b.mesh);
          this.bullets.splice(bi, 1);
          break;
        }
      }
    }

    // Player-Enemy
    if (this.invincibleTimer <= 0) {
      for (let ei = this.enemies.length - 1; ei >= 0; ei--) {
        const e = this.enemies[ei];
        const dx = this.px - e.x;
        const dz = this.pz - e.z;
        const dist = Math.sqrt(dx * dx + dz * dz);

        // Repulsor push effect
        if (e.type === 'repulsor' && dist < 3) {
          const pushForce = 8 / (dist + 0.5);
          this.px += (dx / dist) * pushForce * 0.016;
          this.pz += (dz / dist) * pushForce * 0.016;
        }

        // Gravity well pull effect
        if (e.type === 'gravity_well' && dist < 4) {
          const pullForce = 3 / (dist + 0.5);
          this.px -= (dx / dist) * pullForce * 0.016;
          this.pz -= (dz / dist) * pullForce * 0.016;
        }

        if (dist < this.playerRadius + e.radius) {
          if (this.shieldActive) {
            this.killEnemy(ei);
            this.shieldActive = false;
            this.activePower = null;
            continue;
          }

          // Pacifism mode: enemies die on contact with gates (not implemented here, player dies)
          this.playerHit();
          break;
        }
      }
    }
  }

  private killEnemy(index: number) {
    const e = this.enemies[index];
    this.spawnParticles(e.x, e.z, ENEMY_COLORS[e.type], 12);
    this.spawnGeom(e.x, e.z, e.type === 'boss' ? 50 : 5);
    this.spawnPowerUp(e.x, e.z);

    // Score
    const baseScore = e.type === 'boss' ? 500 : (e.type === 'gravity_well' ? 100 : 25);
    this.score += baseScore * this.multiplier;
    this.multiplierCount++;
    if (this.multiplierCount >= 10) {
      this.multiplier++;
      this.multiplierCount = 0;
      if (this.multiplier > this.bestMultiplier) {
        this.bestMultiplier = this.multiplier;
      }
    }

    this.sessionKills++;

    // Splitter
    if (e.type === 'splitter' && (e.splitCount || 0) > 0) {
      for (let i = 0; i < 2; i++) {
        const child = e;
        const nx = e.x + (Math.random() - 0.5) * 0.5;
        const nz = e.z + (Math.random() - 0.5) * 0.5;
        this.spawnEnemy('wanderer', nx, nz);
      }
    }

    this.arenaGroup.remove(e.mesh);
    this.enemies.splice(index, 1);
    this.shakeTimer = 0.1;
    this.shakeIntensity = 0.04;
    this.audio.play('explode', this.sfxVolume * 0.5);
  }

  private playerHit() {
    this.lives--;
    this.multiplier = 1;
    this.multiplierCount = 0;
    this.spawnParticles(this.px, this.pz, SKIN_COLORS[this.skinIndex], 20);
    this.shakeTimer = 0.3;
    this.shakeIntensity = 0.12;

    if (this.lives <= 0 && this.mode !== 'zen') {
      this.endGame();
    } else {
      this.invincibleTimer = 2;
      this.px = 0;
      this.pz = 0;
      this.audio.play('hit', this.sfxVolume);
    }

    // Clear drones on death
    for (const d of this.drones) this.arenaGroup.remove(d.mesh);
    this.drones = [];
  }

  // ── Theme & Skin ───────────────────────────────────────────────────

  setTheme(index: number) {
    this.themeIndex = index;
    // Rebuild arena with new theme
    this.arenaGroup.clear();
    this.buildArena();
    this.buildPlayer();
    this.saveState();
  }

  setSkin(index: number) {
    this.skinIndex = index;
    const mat = this.playerMesh.material as MeshBasicMaterial;
    mat.color.set(SKIN_COLORS[index]);
    this.saveState();
  }

  // ── Achievements ───────────────────────────────────────────────────

  private initAchievements() {
    const defs: [string, string, string][] = [
      ['first_blood', 'First Blood', 'Kill your first enemy'],
      ['centurion', 'Centurion', 'Kill 100 enemies in one game'],
      ['mass_murderer', 'Mass Murderer', 'Kill 500 enemies in one game'],
      ['genocide', 'Genocide', 'Kill 1000 enemies total'],
      ['score_1k', 'Getting Started', 'Score 1,000 points'],
      ['score_10k', 'Skilled', 'Score 10,000 points'],
      ['score_50k', 'Expert', 'Score 50,000 points'],
      ['score_100k', 'Master', 'Score 100,000 points'],
      ['score_500k', 'Legend', 'Score 500,000 points'],
      ['multi_5', '5x Combo', 'Reach 5x multiplier'],
      ['multi_10', '10x Combo', 'Reach 10x multiplier'],
      ['multi_20', '20x Unstoppable', 'Reach 20x multiplier'],
      ['wave_5', 'Wave Rider', 'Reach wave 5'],
      ['wave_10', 'Survivor', 'Reach wave 10'],
      ['wave_20', 'Endurance', 'Reach wave 20'],
      ['wave_50', 'Immortal', 'Reach wave 50'],
      ['pacifist', 'Pacifist', 'Survive 60s in Pacifism mode'],
      ['speed_demon', 'Speed Demon', 'Score 5,000 in Deadline mode'],
      ['untouchable', 'Untouchable', 'Complete wave 5 without getting hit'],
      ['boss_slayer', 'Boss Slayer', 'Kill your first boss'],
      ['boss_master', 'Boss Master', 'Kill 10 bosses total'],
      ['geom_100', 'Collector', 'Collect 100 geoms in one game'],
      ['geom_500', 'Hoarder', 'Collect 500 geoms total'],
      ['bomb_5', 'Demolition', 'Screen-clear 5 times in one game'],
      ['rapid_master', 'Trigger Happy', 'Use Rapid Fire 3 times in one game'],
      ['shield_save', 'Shield Save', 'Block a hit with Shield'],
      ['drone_kills', 'Drone Commander', 'Have 2 drones active at once'],
      ['classic_1', 'Classic Champion', 'Score 25,000 in Classic'],
      ['evolved_1', 'Evolution Master', 'Survive 120s in Evolved'],
      ['zen_5min', 'Inner Peace', 'Play Zen mode for 5 minutes'],
      ['hardcore_10k', 'Iron Will', 'Score 10,000 in Hardcore'],
      ['all_modes', 'Versatile', 'Play all 8 game modes'],
      ['skin_all', 'Fashionista', 'Try all skins'],
      ['theme_all', 'Decorator', 'Try all themes'],
      ['marathon', 'Marathon', 'Play for 30 minutes total'],
      ['games_10', 'Dedicated', 'Play 10 games'],
      ['games_50', 'Addicted', 'Play 50 games'],
      ['perfect_wave', 'Perfect Wave', 'Clear a wave without missing a shot'],
      ['spread_kill', 'Spread the Love', 'Kill 3 enemies with one spread shot'],
      ['magnet_30', 'Magnet Master', 'Collect 30 geoms with one magnet'],
    ];

    this.achievements = defs.map(([id, name, desc]) => ({ id, name, desc, unlocked: false }));
  }

  checkAchievements() {
    const check = (id: string, condition: boolean) => {
      const a = this.achievements.find(a => a.id === id);
      if (a && !a.unlocked && condition) {
        a.unlocked = true;
        this.saveState();
      }
    };

    check('first_blood', this.sessionKills >= 1);
    check('centurion', this.sessionKills >= 100);
    check('mass_murderer', this.sessionKills >= 500);
    check('genocide', this.totalKills + this.sessionKills >= 1000);
    check('score_1k', this.score >= 1000);
    check('score_10k', this.score >= 10000);
    check('score_50k', this.score >= 50000);
    check('score_100k', this.score >= 100000);
    check('score_500k', this.score >= 500000);
    check('multi_5', this.multiplier >= 5);
    check('multi_10', this.multiplier >= 10);
    check('multi_20', this.multiplier >= 20);
    check('wave_5', this.wave >= 5);
    check('wave_10', this.wave >= 10);
    check('wave_20', this.wave >= 20);
    check('wave_50', this.wave >= 50);
    check('pacifist', this.mode === 'pacifism' && this.sessionTime >= 60);
    check('speed_demon', this.mode === 'deadline' && this.score >= 5000);
    check('boss_slayer', this.sessionKills >= 1);
    check('geom_100', this.sessionGeoms >= 100);
    check('geom_500', this.totalGeoms + this.sessionGeoms >= 500);
    check('classic_1', this.mode === 'classic' && this.score >= 25000);
    check('evolved_1', this.mode === 'evolved' && this.sessionTime >= 120);
    check('zen_5min', this.mode === 'zen' && this.sessionTime >= 300);
    check('hardcore_10k', this.mode === 'hardcore' && this.score >= 10000);
    check('games_10', this.gamesPlayed >= 10);
    check('games_50', this.gamesPlayed >= 50);
    check('marathon', this.totalTime >= 1800);
    check('drone_kills', this.drones.length >= 2);
  }

  getAchievementCount(): number {
    return this.achievements.filter(a => a.unlocked).length;
  }

  // ── Getters ────────────────────────────────────────────────────────

  getFormattedScore(): string {
    if (this.score >= 1000000) return (this.score / 1000000).toFixed(1) + 'M';
    if (this.score >= 1000) return (this.score / 1000).toFixed(1) + 'K';
    return this.score.toString();
  }

  getModeName(): string { return MODE_NAMES[this.mode]; }
  getModeDesc(): string { return MODE_DESCS[this.mode]; }
  getSkinColor(): number { return SKIN_COLORS[this.skinIndex]; }
  getThemeName(): string { return THEME_CONFIGS[this.themeIndex].name; }
  getModeList(): GameMode[] { return Object.keys(MODE_NAMES) as GameMode[]; }
  getSkinCount(): number { return SKIN_COLORS.length; }
  getThemeCount(): number { return THEME_CONFIGS.length; }
}
