// Where the game's Client.txt lives, for the quest tracker. Origin: POSSIBLE_PATH is a
// copy of host-files/GameLogWatcher.ts's (that one is not exported, and importing the
// class would drag in upstream's watcher); the resolver is written for this fork.
// Imports `electron`, so keep it out of anything the unit tests import.
// Read notes/quest-tracker/SOURCES.md before updating.

import path from "path";
import { app } from "electron";
import { guessFileLocation } from "../host-files/utils";
import { clientLogFile } from "./client-log-file";

const POSSIBLE_PATH =
  process.platform === "win32"
    ? [
        "C:\\Program Files (x86)\\Grinding Gear Games\\Path of Exile 2\\logs\\Client.txt",
        "C:\\Program Files (x86)\\Steam\\steamapps\\common\\Path of Exile 2\\logs\\Client.txt",
      ]
    : process.platform === "linux"
      ? [
          path.join(
            app.getPath("home"),
            ".wine/drive_c/Program Files (x86)/Grinding Gear Games/Path of Exile 2/logs/Client.txt",
          ),
          path.join(
            app.getPath("home"),
            ".local/share/Steam/steamapps/common/Path of Exile 2/logs/Client.txt",
          ),
        ]
      : process.platform === "darwin"
        ? [
            path.join(
              app.getPath("home"),
              "Library/Caches/com.GGG.PathOfExile/Logs/Client.txt",
            ),
          ]
        : [];

/** The configured path (a Client.txt or a folder holding it), else the single guessed
 * install path, else null. */
export async function resolveQuestLogPath(
  clientLog: string,
): Promise<string | null> {
  if (clientLog.length) return await clientLogFile(clientLog);
  return (await guessFileLocation(POSSIBLE_PATH)) ?? null;
}
