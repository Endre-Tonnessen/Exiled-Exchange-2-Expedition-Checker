// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-ee2: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

// Turns what the user typed into Settings -> General "PoE log file" into the file to read.
// Origin: written for this fork. Kept free of `electron` so the unit tests can import it
// (log-path.ts cannot). Upstream's field takes the full path of Client.txt; people also
// paste the `logs` folder or the game's install folder, so a directory is accepted and
// Client.txt is looked up in it (directly, then in its `logs` subfolder).
// Read notes/quest-tracker/SOURCES.md before updating.

import fs from "fs/promises";
import path from "path";

async function isDirectory(p: string): Promise<boolean> {
  try {
    return (await fs.stat(p)).isDirectory();
  } catch {
    return false;
  }
}

async function isFile(p: string): Promise<boolean> {
  try {
    return (await fs.stat(p)).isFile();
  } catch {
    return false;
  }
}

/** A file path is returned as typed (a missing file stays missing, so the reader reports
 * "no file"). A directory gives its Client.txt, or `logs/Client.txt` inside it. */
export async function clientLogFile(configured: string): Promise<string> {
  if (!(await isDirectory(configured))) return configured;
  const direct = path.join(configured, "Client.txt");
  if (await isFile(direct)) return direct;
  const nested = path.join(configured, "logs", "Client.txt");
  if (await isFile(nested)) return nested;
  return direct;
}
