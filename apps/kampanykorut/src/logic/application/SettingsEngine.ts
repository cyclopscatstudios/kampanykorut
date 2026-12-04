import { setLanguage } from "@logic/i18n/i18n";
import { createLogger } from "@shared/logger/logger";
import { StorageEngine } from "@shared/logic/application/StorageEngine";
import { GameSettings } from "@shared/types";
import { inject, singleton } from "tsyringe";
import { Emitter } from "./Emitter";
import type { SessionKey } from "./SessionKey";

const log = createLogger("SettingsEngine");

@singleton()
export class SettingsEngine extends Emitter<GameSettings> {
  private defaultSettings: GameSettings = {
    showAdvisorFeedback: true,
        language: "hu",
    analyticsEnabled: true,
  };

  constructor(
    @inject(StorageEngine) private storage: StorageEngine<SessionKey>,
  ) {
    log.debug("SettingsEngine initialized");
    super();
    this.init();
  }

  private init() {
    const currentSettings = this.storage.getItem("settings", "localStorage");
    const settings = currentSettings
      ? JSON.parse(currentSettings)
            : this.defaultSettings;
    log.debug("Initializing settings with: ", settings);
    this.updateGameSettings(settings);
  }

  getGameSettings(): GameSettings {
    const stored = this.storage.getItem("settings", "localStorage");
    return stored ? JSON.parse(stored) : this.defaultSettings;
  }

  updateGameSettings(settings: Partial<GameSettings>): void {
    const current = this.getGameSettings();
    const updated = { ...current, ...settings };
    if (settings.language) {
      setLanguage(settings.language);
    }
    this.notify(updated);
    this.storage.setItem("settings", JSON.stringify(updated), "localStorage");
  }
}
