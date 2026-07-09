// Neon Grid VR — Entry Point
import { World, PanelUI, ScreenSpace, Follower } from '@iwsdk/core';
import { GameSystem, initGame } from './systems';
import { UISystem } from './ui-system';

const container = document.getElementById('scene-container') as HTMLDivElement;

const world = await World.create(container, {
  xr: { offer: 'once' },
  input: { canvasPointerEvents: true },
  features: {
    locomotion: false,
    grabbing: false,
    physics: false,
  },
});

// Initialize game manager
initGame(world);

// Helper: create a screen-space panel entity (hidden by default)
function screenPanel(config: string, mw: number, mh: number) {
  const e = world.createTransformEntity();
  e.object3D!.position.set(0, 1.6, -2);
  e.object3D!.visible = false;
  e.addComponent(PanelUI, { config, maxWidth: mw, maxHeight: mh });
  e.addComponent(ScreenSpace);
  return e;
}

// Helper: create a follower panel entity (hidden by default)
function followerPanel(config: string, mw: number, mh: number, y: number, z: number) {
  const e = world.createTransformEntity();
  e.object3D!.visible = false;
  e.addComponent(PanelUI, { config, maxWidth: mw, maxHeight: mh });
  e.addComponent(Follower, { target: world.player.head });
  e.object3D!.position.set(0, y, z);
  return e;
}

// Create UI panel entities — all hidden; UISystem shows title on qualify
screenPanel('./ui/title.json', 0.8, 1.0);
followerPanel('./ui/hud.json', 0.6, 0.15, 0.35, -0.8);
screenPanel('./ui/gameover.json', 0.7, 0.8);
screenPanel('./ui/pause.json', 0.6, 0.6);
screenPanel('./ui/settings.json', 0.6, 0.7);
screenPanel('./ui/achvlist.json', 0.7, 0.9);
screenPanel('./ui/modes.json', 0.7, 1.0);
screenPanel('./ui/help.json', 0.6, 0.8);
screenPanel('./ui/skins.json', 0.5, 0.5);
screenPanel('./ui/themes.json', 0.5, 0.5);
screenPanel('./ui/leaderboard.json', 0.7, 0.8);
screenPanel('./ui/stats.json', 0.6, 0.8);
followerPanel('./ui/countdown.json', 0.4, 0.25, 0, -1);
followerPanel('./ui/powerup.json', 0.3, 0.1, -0.25, -0.8);

// Register systems
world.registerSystem(GameSystem);
world.registerSystem(UISystem);
