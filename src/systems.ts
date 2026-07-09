// Neon Grid VR — ECS Game System
import {
  createSystem,
  World,
  InputComponent,
  Vector2,
} from '@iwsdk/core';
import { GameManager, setGameInstance, getGame } from './game';

export function initGame(world: World) {
  const g = new GameManager(world);
  g.init();
  setGameInstance(g);
}

export class GameSystem extends createSystem({}) {
  private mouseX = 0;
  private mouseZ = 0;
  private pointerDown = false;
  private boundMouseMove = false;

  init() {
    // Mouse tracking for aiming
    const canvas = this.renderer.domElement;
    canvas.addEventListener('mousemove', (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      // Convert mouse position to NDC
      const ndcX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ndcY = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
      this.mouseX = ndcX;
      this.mouseZ = ndcY; // We'll use this for aim direction
    });
    canvas.addEventListener('mousedown', () => { this.pointerDown = true; });
    canvas.addEventListener('mouseup', () => { this.pointerDown = false; });
    canvas.addEventListener('contextmenu', (e: Event) => e.preventDefault());
    this.boundMouseMove = true;
  }

  update(delta: number, _time: number) {
    const game = getGame();
    if (!game) return;

    // Position camera above arena looking down
    this.camera.position.set(0, 14, 6);
    this.camera.lookAt(0, 0, 0);

    if (game.state !== 'playing' && game.state !== 'countdown') return;

    // ── Movement Input ──
    let moveX = 0;
    let moveZ = 0;

    // Keyboard WASD
    if (this.input.keyboard.getKeyPressed('KeyW') || this.input.keyboard.getKeyPressed('ArrowUp')) moveZ = -1;
    if (this.input.keyboard.getKeyPressed('KeyS') || this.input.keyboard.getKeyPressed('ArrowDown')) moveZ = 1;
    if (this.input.keyboard.getKeyPressed('KeyA') || this.input.keyboard.getKeyPressed('ArrowLeft')) moveX = -1;
    if (this.input.keyboard.getKeyPressed('KeyD') || this.input.keyboard.getKeyPressed('ArrowRight')) moveX = 1;

    // XR left controller (movement)
    const leftGP = this.input.xr?.gamepads?.left;
    if (leftGP) {
      const stick = leftGP.getAxesValues(InputComponent.Thumbstick);
      if (stick) {
        if (Math.abs(stick.x) > 0.15) moveX = stick.x;
        if (Math.abs(stick.y) > 0.15) moveZ = stick.y;
      }
    }

    // Normalize diagonal movement
    const moveLen = Math.sqrt(moveX * moveX + moveZ * moveZ);
    if (moveLen > 1) {
      moveX /= moveLen;
      moveZ /= moveLen;
    }

    // ── Aim Input ──
    let aimX = 0;
    let aimZ = -1;
    let shooting = false;

    // Mouse aim: convert mouse position to world-space aim direction
    // Camera is at (0, 14, 6) looking at (0, 0, 0)
    // Use mouse NDC to compute aim direction relative to player
    aimX = this.mouseX * 2;
    aimZ = -this.mouseZ * 2 - 0.5;

    // Mouse/click shooting
    shooting = this.pointerDown;

    // XR right controller (aim + shoot)
    const rightGP = this.input.xr?.gamepads?.right;
    if (rightGP) {
      const stick = rightGP.getAxesValues(InputComponent.Thumbstick);
      if (stick && (Math.abs(stick.x) > 0.15 || Math.abs(stick.y) > 0.15)) {
        aimX = stick.x;
        aimZ = stick.y;
      }
      if (rightGP.getButtonPressed(InputComponent.Trigger)) {
        shooting = true;
      }
    }

    // Keyboard Escape = pause
    if (this.input.keyboard.getKeyDown('Escape')) {
      game.togglePause();
    }

    // Update game
    game.update(delta, moveX, moveZ, aimX, aimZ, shooting);
    game.checkAchievements();
  }
}
