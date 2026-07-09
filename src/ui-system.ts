// Neon Grid VR — UI System (PanelUI)
import {
  createSystem,
  PanelUI,
  PanelDocument,
  UIKitDocument,
  UIKit,
  eq,
  Entity,
} from '@iwsdk/core';
import { getGame } from './game';
import type { GameManager, GameMode } from './game';

// Helper to safely get a document
const getDoc = (e: Entity) =>
  e.getValue(PanelDocument, 'document') as UIKitDocument | undefined;
const setText = (e: Entity, id: string, text: string) =>
  (getDoc(e)?.getElementById(id) as UIKit.Text | undefined)?.setProperties({ text });
const setVis = (e: Entity, visible: boolean) => {
  if (e.object3D) e.object3D.visible = visible;
};

// Wire a click handler to a UI element by id
const wireClick = (doc: UIKitDocument, id: string, fn: () => void) => {
  const el = doc.getElementById(id);
  if (el) (el as unknown as { addEventListener: (event: string, handler: () => void) => void }).addEventListener('click', fn);
};

export class UISystem extends createSystem({
  title: { required: [PanelUI, PanelDocument], where: [eq(PanelUI, 'config', './ui/title.json')] },
  hud: { required: [PanelUI, PanelDocument], where: [eq(PanelUI, 'config', './ui/hud.json')] },
  gameover: { required: [PanelUI, PanelDocument], where: [eq(PanelUI, 'config', './ui/gameover.json')] },
  pause: { required: [PanelUI, PanelDocument], where: [eq(PanelUI, 'config', './ui/pause.json')] },
  settings: { required: [PanelUI, PanelDocument], where: [eq(PanelUI, 'config', './ui/settings.json')] },
  achvlist: { required: [PanelUI, PanelDocument], where: [eq(PanelUI, 'config', './ui/achvlist.json')] },
  modes: { required: [PanelUI, PanelDocument], where: [eq(PanelUI, 'config', './ui/modes.json')] },
  help: { required: [PanelUI, PanelDocument], where: [eq(PanelUI, 'config', './ui/help.json')] },
  skins: { required: [PanelUI, PanelDocument], where: [eq(PanelUI, 'config', './ui/skins.json')] },
  themes: { required: [PanelUI, PanelDocument], where: [eq(PanelUI, 'config', './ui/themes.json')] },
  leaderboard: { required: [PanelUI, PanelDocument], where: [eq(PanelUI, 'config', './ui/leaderboard.json')] },
  stats: { required: [PanelUI, PanelDocument], where: [eq(PanelUI, 'config', './ui/stats.json')] },
  countdown: { required: [PanelUI, PanelDocument], where: [eq(PanelUI, 'config', './ui/countdown.json')] },
  powerup: { required: [PanelUI, PanelDocument], where: [eq(PanelUI, 'config', './ui/powerup.json')] },
}) {
  private panels: Record<string, Entity | null> = {};
  private activePanel: string | null = null;

  init() {
    const game = getGame()!;
    const panelNames = [
      'title', 'hud', 'gameover', 'pause', 'settings',
      'achvlist', 'modes', 'help', 'skins', 'themes',
      'leaderboard', 'stats', 'countdown', 'powerup',
    ];

    for (const name of panelNames) {
      this.panels[name] = null;

      this.queries[name as keyof typeof this.queries].subscribe('qualify', (entity: Entity) => {
        this.panels[name] = entity;

        // Wire up buttons based on panel
        const doc = getDoc(entity);
        if (!doc) return;

        switch (name) {
          case 'title':
            this.wireTitle(entity, doc, game);
            setVis(entity, true); // Show title on load
            break;
          case 'gameover':
            this.wireGameOver(entity, doc, game);
            break;
          case 'pause':
            this.wirePause(entity, doc, game);
            break;
          case 'settings':
            this.wireSettings(entity, doc, game);
            break;
          case 'modes':
            this.wireModes(entity, doc, game);
            break;
          case 'skins':
            this.wireSkins(entity, doc, game);
            break;
          case 'themes':
            this.wireThemes(entity, doc, game);
            break;
          case 'achvlist':
          case 'help':
          case 'leaderboard':
          case 'stats':
            this.wireBackButton(entity, doc);
            break;
        }
      });
    }
  }

  // ── Button Wiring ──────────────────────────────────────────────────

  private wireTitle(entity: Entity, doc: UIKitDocument, game: GameManager) {
    wireClick(doc, 'btn-play', () => {
      this.showPanel(null);
      game.startGame(game.mode);
      game.audio.play('menu', game.sfxVolume);
    });
    wireClick(doc, 'btn-modes', () => {
      this.showPanel('modes');
      game.audio.play('menu', game.sfxVolume);
    });
    wireClick(doc, 'btn-settings', () => {
      this.showPanel('settings');
      game.audio.play('menu', game.sfxVolume);
    });
    wireClick(doc, 'btn-achievements', () => {
      this.updateAchievements();
      this.showPanel('achvlist');
      game.audio.play('menu', game.sfxVolume);
    });
    wireClick(doc, 'btn-help', () => {
      this.showPanel('help');
      game.audio.play('menu', game.sfxVolume);
    });
    wireClick(doc, 'btn-leaderboard', () => {
      this.updateLeaderboard();
      this.showPanel('leaderboard');
      game.audio.play('menu', game.sfxVolume);
    });
    wireClick(doc, 'btn-stats', () => {
      this.updateStats();
      this.showPanel('stats');
      game.audio.play('menu', game.sfxVolume);
    });
    wireClick(doc, 'btn-skins', () => {
      this.showPanel('skins');
      game.audio.play('menu', game.sfxVolume);
    });
    wireClick(doc, 'btn-themes', () => {
      this.showPanel('themes');
      game.audio.play('menu', game.sfxVolume);
    });
  }

  private wireGameOver(entity: Entity, doc: UIKitDocument, game: GameManager) {
    wireClick(doc, 'btn-retry', () => {
      this.showPanel(null);
      game.startGame(game.mode);
      game.audio.play('menu', game.sfxVolume);
    });
    wireClick(doc, 'btn-menu', () => {
      game.state = 'title';
      this.showPanel('title');
      game.audio.play('menu', game.sfxVolume);
    });
  }

  private wirePause(entity: Entity, doc: UIKitDocument, game: GameManager) {
    wireClick(doc, 'btn-resume', () => {
      game.togglePause();
      this.showPanel(null);
      game.audio.play('menu', game.sfxVolume);
    });
    wireClick(doc, 'btn-quit', () => {
      game.state = 'title';
      this.showPanel('title');
      game.audio.play('menu', game.sfxVolume);
    });
  }

  private wireSettings(_entity: Entity, doc: UIKitDocument, game: GameManager) {
    wireClick(doc, 'btn-sfx-up', () => {
      game.sfxVolume = Math.min(1, game.sfxVolume + 0.1);
      this.updateSettingsDisplay();
      game.saveState();
      game.audio.play('menu', game.sfxVolume);
    });
    wireClick(doc, 'btn-sfx-down', () => {
      game.sfxVolume = Math.max(0, game.sfxVolume - 0.1);
      this.updateSettingsDisplay();
      game.saveState();
    });
    wireClick(doc, 'btn-back', () => {
      this.showPanel('title');
      game.audio.play('menu', game.sfxVolume);
    });
  }

  private wireModes(_entity: Entity, doc: UIKitDocument, game: GameManager) {
    const modes: GameMode[] = ['classic', 'evolved', 'deadline', 'pacifism', 'waves', 'boss_rush', 'zen', 'hardcore'];
    for (const mode of modes) {
      wireClick(doc, 'btn-' + mode, () => {
        game.mode = mode;
        this.showPanel(null);
        game.startGame(mode);
        game.audio.play('menu', game.sfxVolume);
      });
    }
    wireClick(doc, 'btn-back', () => {
      this.showPanel('title');
      game.audio.play('menu', game.sfxVolume);
    });
  }

  private wireSkins(_entity: Entity, doc: UIKitDocument, game: GameManager) {
    for (let i = 0; i < 8; i++) {
      wireClick(doc, 'btn-skin-' + i, () => {
        game.setSkin(i);
        game.audio.play('menu', game.sfxVolume);
      });
    }
    wireClick(doc, 'btn-back', () => {
      this.showPanel('title');
      game.audio.play('menu', game.sfxVolume);
    });
  }

  private wireThemes(_entity: Entity, doc: UIKitDocument, game: GameManager) {
    for (let i = 0; i < 5; i++) {
      wireClick(doc, 'btn-theme-' + i, () => {
        game.setTheme(i);
        game.audio.play('menu', game.sfxVolume);
      });
    }
    wireClick(doc, 'btn-back', () => {
      this.showPanel('title');
      game.audio.play('menu', game.sfxVolume);
    });
  }

  private wireBackButton(entity: Entity, doc: UIKitDocument) {
    const game = getGame()!;
    wireClick(doc, 'btn-back', () => {
      this.showPanel('title');
      game.audio.play('menu', game.sfxVolume);
    });
  }

  // ── Panel Management ───────────────────────────────────────────────

  private showPanel(name: string | null) {
    // Hide all panels
    for (const [key, entity] of Object.entries(this.panels)) {
      if (entity) setVis(entity, false);
    }

    if (name && this.panels[name]) {
      setVis(this.panels[name]!, true);
      this.activePanel = name;
    } else {
      this.activePanel = null;
    }
  }

  // ── Update Displays ────────────────────────────────────────────────

  private updateSettingsDisplay() {
    const game = getGame()!;
    const e = this.panels['settings'];
    if (!e) return;
    setText(e, 'sfx-val', Math.round(game.sfxVolume * 100) + '%');
  }

  private updateAchievements() {
    const game = getGame()!;
    const e = this.panels['achvlist'];
    if (!e) return;
    const count = game.getAchievementCount();
    setText(e, 'achv-count', count + '/' + game.achievements.length);

    // Update individual achievement slots
    for (let i = 0; i < Math.min(game.achievements.length, 12); i++) {
      const a = game.achievements[i];
      setText(e, 'achv-' + i, (a.unlocked ? '[*] ' : '[ ] ') + a.name);
    }
  }

  private updateLeaderboard() {
    const game = getGame()!;
    const e = this.panels['leaderboard'];
    if (!e) return;
    const modes: GameMode[] = ['classic', 'evolved', 'deadline', 'pacifism', 'waves', 'boss_rush', 'zen', 'hardcore'];
    for (const mode of modes) {
      setText(e, 'lb-' + mode, game.highScores[mode].toString());
    }
  }

  private updateStats() {
    const game = getGame()!;
    const e = this.panels['stats'];
    if (!e) return;
    setText(e, 'stat-kills', (game.totalKills + game.sessionKills).toString());
    setText(e, 'stat-geoms', (game.totalGeoms + game.sessionGeoms).toString());
    setText(e, 'stat-time', Math.floor(game.totalTime / 60) + 'm');
    setText(e, 'stat-games', game.gamesPlayed.toString());
    setText(e, 'stat-best-multi', game.bestMultiplier + 'x');
    setText(e, 'stat-best-wave', game.bestWave.toString());
  }

  // ── Per-Frame Update ───────────────────────────────────────────────

  update(_delta: number, _time: number) {
    const game = getGame();
    if (!game) return;

    // Update HUD
    if (game.state === 'playing') {
      const hud = this.panels['hud'];
      if (hud) {
        setVis(hud, true);
        setText(hud, 'score', game.getFormattedScore());
        setText(hud, 'multi', game.multiplier + 'x');
        setText(hud, 'lives', 'x' + game.lives);
        setText(hud, 'wave', 'W' + game.wave);
        if (game.mode === 'deadline') {
          setText(hud, 'timer', Math.ceil(game.deadlineTimer) + 's');
        } else {
          setText(hud, 'timer', '');
        }
      }

      // Power-up indicator
      const puPanel = this.panels['powerup'];
      if (puPanel) {
        if (game.activePower) {
          setVis(puPanel, true);
          setText(puPanel, 'power-name', game.activePower.replace('_', ' ').toUpperCase());
          setText(puPanel, 'power-time', Math.ceil(game.powerTimer) + 's');
        } else {
          setVis(puPanel, false);
        }
      }
    }

    // Countdown
    if (game.state === 'countdown') {
      const cd = this.panels['countdown'];
      if (cd) {
        setVis(cd, true);
        setText(cd, 'count', game.countdownValue > 0 ? game.countdownValue.toString() : 'GO!');
      }
    } else {
      const cd = this.panels['countdown'];
      if (cd) setVis(cd, false);
    }

    // State-based panel visibility
    if (game.state === 'gameover' && this.activePanel !== 'gameover') {
      // Show game over
      const e = this.panels['gameover'];
      if (e) {
        setText(e, 'final-score', game.getFormattedScore());
        setText(e, 'final-multi', 'Best: ' + game.bestMultiplier + 'x');
        setText(e, 'final-kills', game.sessionKills + ' kills');
        setText(e, 'final-wave', 'Wave ' + game.wave);
      }
      const hud = this.panels['hud'];
      if (hud) setVis(hud, false);
      this.showPanel('gameover');
    }

    if (game.state === 'paused' && this.activePanel !== 'pause') {
      this.showPanel('pause');
      const hud = this.panels['hud'];
      if (hud) setVis(hud, false);
    }

    if (game.state === 'playing' && this.activePanel === 'pause') {
      this.showPanel(null);
    }

    if (game.state === 'title' && this.activePanel !== 'title' && this.activePanel !== 'modes' &&
        this.activePanel !== 'settings' && this.activePanel !== 'achvlist' &&
        this.activePanel !== 'help' && this.activePanel !== 'leaderboard' &&
        this.activePanel !== 'stats' && this.activePanel !== 'skins' &&
        this.activePanel !== 'themes') {
      this.showPanel('title');
      const hud = this.panels['hud'];
      if (hud) setVis(hud, false);
    }
  }
}
