import type { SoundLevels } from "../save/save";
import { button, el, setText } from "./dom";

export interface SettingsPanelActions {
  setSound(sound: SoundLevels): void;
  exportSave(): void;
  importSave(text: string): void;
}

type Channel = "master" | "music" | "sfx";
const CHANNELS: readonly [Channel, string][] = [["master", "MASTER"], ["music", "MUSIC"], ["sfx", "EFFECTS"]];

/** Master, music and effect volumes plus mute; S toggles mute in game. */
export class SettingsPanel {
  private readonly root = el("div", "overlay settings hidden");
  private readonly sliders = new Map<Channel, { input: HTMLInputElement; value: HTMLElement }>();
  private readonly muteBtn: HTMLButtonElement;
  private sound: SoundLevels = { master: 0.8, music: 0.5, sfx: 0.7, muted: false };

  constructor(stage: HTMLElement, private readonly actions: SettingsPanelActions) {
    this.root.dataset.testid = "settings";
    const plate = el("div", "plate settings-plate");
    plate.append(el("div", "result-title", "SETTINGS"), el("div", "card-label", "SOUND"));
    for (const [channel, label] of CHANNELS) {
      const input = el("input");
      input.type = "range";
      input.min = "0";
      input.max = "100";
      input.dataset.testid = `settings-${channel}`;
      input.addEventListener("input", () => {
        this.sound = { ...this.sound, [channel]: Number(input.value) / 100, muted: false };
        this.apply();
      });
      const value = el("span", "settings-value");
      const row = el("div", "settings-row");
      row.append(el("span", "settings-name", label), input, value);
      plate.append(row);
      this.sliders.set(channel, { input, value });
    }
    this.muteBtn = button("", "settings-mute", () => this.toggleMute(), "btn");
    const file = el("input");
    file.type = "file";
    file.accept = ".json,application/json";
    file.className = "hidden";
    file.dataset.testid = "settings-import-file";
    file.addEventListener("change", () => {
      const picked = file.files?.[0];
      file.value = "";
      if (picked) void picked.text().then((text) => this.actions.importSave(text));
    });
    const saveRow = el("div", "settings-save");
    saveRow.append(button("EXPORT SAVE", "settings-export", () => this.actions.exportSave()), button("IMPORT SAVE", "settings-import", () => file.click()), file);
    plate.append(
      this.muteBtn,
      el("div", "card-label", "SAVE FILE"),
      el("div", "settings-note", "Browsers can wipe game data, Safari most of all. Export a backup now and then."),
      saveRow,
      button("CLOSE", "settings-close", () => this.close(), "go"),
    );
    this.root.append(plate);
    stage.append(this.root);
  }

  set(sound: SoundLevels): void {
    this.sound = sound;
    this.render();
  }

  toggleMute(): void {
    this.sound = { ...this.sound, muted: !this.sound.muted };
    this.apply();
  }

  isMuted(): boolean {
    return this.sound.muted;
  }

  open(): void {
    this.render();
    this.root.classList.remove("hidden");
  }

  close(): void {
    this.root.classList.add("hidden");
  }

  isOpen(): boolean {
    return !this.root.classList.contains("hidden");
  }

  private apply(): void {
    this.render();
    this.actions.setSound(this.sound);
  }

  private render(): void {
    for (const [channel, { input, value }] of this.sliders) {
      const pct = Math.round(this.sound[channel] * 100);
      input.value = String(pct);
      setText(value, this.sound.muted ? "OFF" : `${pct}%`);
    }
    setText(this.muteBtn, this.sound.muted ? "SOUND: OFF" : "SOUND: ON");
  }
}
