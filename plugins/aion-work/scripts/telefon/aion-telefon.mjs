#!/usr/bin/env node
// AION w kieszeni: pairs this computer with the AION app on one phone and runs
// the phone's messages through Claude Code or Codex here. See
// references/telefon.md for how the agent uses it.
import { spawn, spawnSync } from "node:child_process";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { chmodSync, closeSync, existsSync, mkdirSync, openSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { homedir, hostname } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import {
  ENVIRONMENTS,
  HOST_TO_PHONE,
  MAX_PROMPT_CHARS,
  PHONE_TO_HOST,
  b64,
  createReplayGuard,
  deriveKeys,
  generateKeys,
  isEnvelope,
  newId,
  open,
  pairingLink,
  seal,
  topicFor,
} from "./protocol.mjs";
import { connectChannel } from "./realtime.mjs";
import { runAgent } from "./runner.mjs";
import { renderSVG } from "./uqr.mjs";

const PAIRING_MS = 10 * 60 * 1000;
const MAX_QUEUE = 5;
// Leaves room in the 200k-character envelope after encryption and base64url.
const MAX_REPLY_BYTES = 100_000;

function clipReply(text) {
  let clipped = text;
  while (Buffer.byteLength(JSON.stringify(clipped)) > MAX_REPLY_BYTES) clipped = clipped.slice(0, Math.floor(clipped.length * 0.9));
  return clipped;
}
const MAX_LOG_BYTES = 1_000_000;

const home = process.env.AION_TELEFON_HOME || join(homedir(), ".aion", "telefon");
const paths = {
  state: join(home, "state.json"),
  pid: join(home, "host.pid"),
  lock: join(home, "command.lock"),
  log: join(home, "host.log"),
  qr: join(home, "polacz-telefon.html"),
};

const hash = (text) => createHash("sha256").update(text).digest();

function ensureHome() {
  mkdirSync(home, { recursive: true, mode: 0o700 });
  chmodSync(home, 0o700);
}

function readState() {
  if (!existsSync(paths.state)) return null;
  return JSON.parse(readFileSync(paths.state, "utf8"));
}

function writeState(state) {
  ensureHome();
  const temporary = `${paths.state}.tmp`;
  writeFileSync(temporary, JSON.stringify(state, null, 2), { mode: 0o600 });
  renameSync(temporary, paths.state);
}

function readPid() {
  if (!existsSync(paths.pid)) return null;
  const pid = Number(readFileSync(paths.pid, "utf8"));
  return Number.isInteger(pid) && pid > 0 ? pid : null;
}

// A stale pid file can name a process the system reused for something else.
function isHost(pid) {
  const ps = spawnSync("ps", ["-p", String(pid), "-o", "command="], { encoding: "utf8" });
  return !ps.error && ps.status === 0 && ps.stdout.includes("aion-telefon.mjs");
}

function isAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

function runningPid() {
  const pid = readPid();
  return pid && isAlive(pid) && isHost(pid) ? pid : null;
}

const sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

// Two commands at once could each start a host, and both would run the same
// message. Nobody takes over a lock that is there, as two commands could do
// that at once too; only a hard kill leaves one behind.
function lockCommand() {
  ensureHome();
  try {
    closeSync(openSync(paths.lock, "wx", 0o600));
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
    throw new Error(
      `Inna komenda właśnie zmienia usługę. Spróbuj ponownie za chwilę. Jeśli to samo zobaczysz po minucie, usuń plik ${paths.lock}.`,
    );
  }
  process.on("exit", () => rmSync(paths.lock, { force: true }));
  for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(signal, () => process.exit(1));
}

// Waits for the old host, so it cannot write its pairing over a new one or
// leave its agent running next to the next host's.
function stopHost() {
  const pid = runningPid();
  if (!pid) return false;
  process.kill(pid);
  for (let waited = 0; waited < 12_000 && isAlive(pid); waited += 200) sleep(200);
  if (isAlive(pid)) throw new Error("Poprzednia usługa jeszcze się nie zatrzymała. Spróbuj ponownie za chwilę.");
  return true;
}

function startDetached({ keepAwake }) {
  ensureHome();
  if (existsSync(paths.log) && statSync(paths.log).size > MAX_LOG_BYTES)
    writeFileSync(paths.log, "", { mode: 0o600 });
  const log = openSync(paths.log, "a", 0o600);
  const child = spawn(process.execPath, [fileURLToPath(import.meta.url), "run"], {
    detached: true,
    stdio: ["ignore", log, log],
  });
  closeSync(log);
  child.on("error", () => {});
  if (child.pid === undefined) throw new Error("Nie udało się uruchomić usługi.");
  child.unref();
  writeFileSync(paths.pid, String(child.pid), { mode: 0o600 });
  // caffeinate keeps the Mac from idle sleep only while the host lives.
  if (keepAwake && process.platform === "darwin") {
    spawn("caffeinate", ["-i", "-w", String(child.pid)], { detached: true, stdio: "ignore" })
      .on("error", () => {})
      .unref();
  }
  return child.pid;
}

function openFile(path) {
  const command = process.platform === "darwin" ? "open" : "xdg-open";
  // Without a browser opener the agent still has the page path to give.
  spawn(command, [path], { detached: true, stdio: "ignore" })
    .on("error", () => {})
    .unref();
}

function pairingPage(link, hostName) {
  const svg = renderSVG(link, { ecc: "M", border: 2, pixelSize: 8 });
  const escape = (text) => text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  return `<!doctype html><html lang="pl"><head><meta charset="utf-8"><title>Połącz telefon z AION</title>
<style>body{font-family:system-ui,sans-serif;background:#111113;color:#edeef0;display:grid;place-items:center;min-height:100vh;margin:0}
main{max-width:420px;text-align:center}.qr{background:#fff;padding:16px;border-radius:16px;display:inline-block}.qr svg{display:block;width:320px;height:320px}p{color:#b0b4ba;line-height:1.5}</style></head>
<body><main><h1>Połącz telefon z AION</h1><div class="qr">${svg}</div>
<p>Zeskanuj kod aparatem telefonu, na którym masz aplikację AION. Kod działa 10 minut i tylko raz.</p>
<p>Komputer: ${escape(hostName)}</p>
<p>Gdy aparat nie otwiera aplikacji, prześlij sobie ten link na telefon i otwórz go tam:</p>
<p style="word-break:break-all;user-select:all;color:#edeef0">${escape(link)}</p></main></body></html>`;
}

function pair(options) {
  const env = options.env ?? "prod";
  if (!ENVIRONMENTS[env]) throw new Error(`Nieznane środowisko: ${env}`);
  const agent = options.agent ?? "claude";
  if (!["claude", "codex"].includes(agent)) throw new Error(`Nieznany agent: ${agent}`);
  const hostName = (options.name ?? hostname()).replace(/\.local$/, "").slice(0, 40);
  const secret = b64(randomBytes(16));
  // Every pairing starts a new channel and key, so an earlier phone and an
  // earlier QR code stop working at once.
  const state = {
    version: 1,
    env,
    agent,
    hostName,
    cwd: process.cwd(),
    channel: b64(randomBytes(16)),
    hostKey: generateKeys(),
    pairing: { secretHash: hash(secret).toString("base64url"), expiresAt: Date.now() + PAIRING_MS },
    phone: null,
    conversations: {},
  };
  stopHost();
  writeState(state);
  const link = pairingLink({
    ref: ENVIRONMENTS[env].ref,
    channel: state.channel,
    hostKey: state.hostKey.x,
    secret,
    hostName,
    agent,
  });
  writeFileSync(paths.qr, pairingPage(link, hostName), { mode: 0o600 });
  startDetached({ keepAwake: options["keep-awake"] });
  if (!options["no-open"]) openFile(paths.qr);
  // The link holds the pairing secret, so it stays out of this output, which
  // the agent and its provider read.
  console.log(`Kod QR jest na stronie: ${paths.qr}`);
  console.log("Zeskanuj go aparatem telefonu w ciągu 10 minut, potem sprawdź: status.");
}

function status() {
  const state = readState();
  const pid = runningPid();
  if (!state) {
    console.log("Telefon nie jest połączony. Uruchom: pair.");
    return;
  }
  const pairing = state.pairing && state.pairing.expiresAt > Date.now();
  console.log(
    [
      `Usługa: ${pid ? `działa (pid ${pid})` : "zatrzymana"}`,
      `Telefon: ${state.phone ? `połączony (${state.phone.device || "telefon"})` : pairing ? "czeka na zeskanowanie kodu" : "niepołączony"}`,
      `Agent: ${state.agent === "codex" ? "Codex" : "Claude Code"}`,
      `Folder: ${state.cwd}`,
      `Środowisko: ${state.env}`,
    ].join("\n"),
  );
}

function host() {
  let state = readState();
  if (!state) throw new Error("Brak parowania. Uruchom: pair.");
  const log = (text) => console.log(`[${new Date().toISOString()}] ${text}`);
  const environment = ENVIRONMENTS[state.env];
  const seen = new Map(Object.entries(state.seen ?? {}));
  const replay = createReplayGuard(undefined, seen);
  const keysFor = (phoneKey) => deriveKeys(state.hostKey, phoneKey, state.channel);
  const queue = [];
  let current = null;
  let stopping = false;
  // Finished answers wait here for a phone that was closed when they came.
  const finished = new Map();

  const channel = connectChannel({
    ...environment,
    topic: topicFor(state.channel),
    presenceKey: "host",
    log,
    onBroadcast: (event, envelope) => {
      if (event !== PHONE_TO_HOST || !isEnvelope(envelope)) return;
      receive(envelope);
    },
  });

  const reply = (message) => {
    if (!state.phone) return;
    channel.broadcast(
      HOST_TO_PHONE,
      seal({
        keys: keysFor(state.phone.key),
        channel: state.channel,
        event: HOST_TO_PHONE,
        phoneKey: state.phone.key,
        message: { id: newId(), ts: Date.now(), ...message },
      }),
    );
  };

  function acceptPairing(envelope, message) {
    const pairing = state.pairing;
    if (!pairing || pairing.expiresAt < Date.now() || typeof message.secret !== "string") return;
    const expected = Buffer.from(pairing.secretHash, "base64url");
    if (!timingSafeEqual(hash(message.secret), expected)) {
      log("Odrzucono parowanie z błędnym kodem.");
      return;
    }
    const device = typeof message.device === "string" ? message.device.slice(0, 60) : "";
    state = { ...state, pairing: null, phone: { key: envelope.p, device, pairedAt: Date.now() } };
    writeState(state);
    log(`Połączono telefon: ${device || "bez nazwy"}.`);
    reply({ type: "paired", host: state.hostName, agent: state.agent });
  }

  function receive(envelope) {
    if (stopping) return;
    const pairingOpen = state.pairing && state.pairing.expiresAt > Date.now();
    const fromPhone = state.phone?.key === envelope.p;
    if (!fromPhone && !pairingOpen) return;
    let keys;
    try {
      keys = keysFor(envelope.p);
    } catch {
      return;
    }
    const message = open({ keys, channel: state.channel, event: PHONE_TO_HOST, envelope });
    if (!message || !replay(message)) return;
    if (message.type === "pair") return acceptPairing(envelope, message);
    if (!fromPhone) return;
    if (message.type === "hello") return greet(message);
    if (message.type === "cancel") return cancel(message.request);
    if (message.type === "prompt") {
      state = { ...state, seen: Object.fromEntries(seen) };
      writeState(state);
      return enqueue(message);
    }
  }

  function cancel(request) {
    if (current?.request === request) return current.cancel();
    const index = queue.findIndex((task) => task.request === request);
    if (index === -1) return;
    queue.splice(index, 1);
    reply({ type: "error", request, text: "Przerwano." });
  }

  function greet(message) {
    const pending = Array.isArray(message.pending) ? message.pending.slice(0, 20) : [];
    for (const request of pending) {
      if (typeof request !== "string") continue;
      if (finished.has(request)) {
        reply(finished.get(request));
        continue;
      }
      if (current?.request === request || queue.some((task) => task.request === request)) {
        reply({ type: "accepted", request });
        continue;
      }
      // It may have run before a restart, so a blind resend could repeat its work.
      reply({ type: "error", request, text: "Komputer nie ma wyniku tej wiadomości. Sprawdź pliki, zanim wyślesz ją jeszcze raz." });
    }
  }

  function enqueue(message) {
    const text = typeof message.text === "string" ? message.text.trim() : "";
    const conversation =
      typeof message.conversation === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(message.conversation)
        ? message.conversation
        : "";
    if (!text || text.length > MAX_PROMPT_CHARS || !conversation) {
      reply({ type: "error", request: message.id, text: "Wiadomość jest pusta albo za długa." });
      return;
    }
    if (queue.length >= MAX_QUEUE) {
      reply({ type: "error", request: message.id, text: "Komputer ma już kolejkę zadań. Spróbuj za chwilę." });
      return;
    }
    queue.push({ request: message.id, text, conversation });
    reply({ type: "accepted", request: message.id });
    if (!current) void next();
  }

  async function next() {
    if (stopping) return;
    const task = queue.shift();
    if (!task) return;
    log("Start zadania z telefonu.");
    const run = runAgent({
      agent: state.agent,
      cwd: state.cwd,
      prompt: task.text,
      session: state.conversations[task.conversation],
      onProgress: (text) => reply({ type: "progress", request: task.request, text }),
    });
    current = { ...run, request: task.request };
    const result = await run.result;
    current = null;
    if (stopping) return;
    if (result.session) {
      state = { ...state, conversations: { ...state.conversations, [task.conversation]: result.session } };
      writeState(state);
    }
    log(result.error ? "Zadanie zakończone błędem." : "Zadanie zakończone.");
    const answer = result.error
      ? { type: "error", request: task.request, text: result.error.slice(0, 2000) }
      : { type: "reply", request: task.request, text: clipReply(result.reply) };
    finished.set(task.request, answer);
    if (finished.size > 20) finished.delete(finished.keys().next().value);
    reply(answer);
    void next();
  }

  writeFileSync(paths.pid, String(process.pid), { mode: 0o600 });
  process.on("exit", () => {
    if (readPid() === process.pid) rmSync(paths.pid, { force: true });
  });
  log(`Usługa działa. Folder: ${state.cwd}. Agent: ${state.agent}.`);
  // A stopping host takes no new work, writes no state and exits only after
  // its agent has.
  const shutdown = async () => {
    if (stopping) return;
    stopping = true;
    current?.cancel();
    await current?.result;
    channel.close();
    process.exit(0);
  };
  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
}

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    env: { type: "string" },
    agent: { type: "string" },
    name: { type: "string" },
    "no-open": { type: "boolean", default: false },
    "keep-awake": { type: "boolean", default: false },
  },
});

const [command] = positionals;
// Windows starts npm CLIs through .cmd shims and a shell that searches the
// working folder; until that is handled, the host runs on macOS and Linux.
if (process.platform === "win32") {
  console.error("AION w kieszeni działa na razie na macOS i Linuksie.");
  process.exit(1);
}
const major = Number(process.versions.node.split(".")[0]);
if (major < 22) {
  console.error(`AION w kieszeni wymaga Node 22 lub nowszego (jest ${process.versions.node}).`);
  process.exit(1);
}

const commands = {
  pair: () => pair(values),
  status,
  start: () => {
    if (!readState()?.phone) throw new Error("Telefon nie jest połączony. Uruchom: pair.");
    stopHost();
    console.log(`Usługa uruchomiona (pid ${startDetached({ keepAwake: values["keep-awake"] })}).`);
  },
  stop: () => console.log(stopHost() ? "Usługa zatrzymana." : "Usługa nie działała."),
  unpair: () => {
    stopHost();
    const state = readState();
    if (state) writeState({ ...state, phone: null, pairing: null, conversations: {} });
    console.log("Telefon odłączony od tego komputera.");
  },
  run: host,
};

if (!commands[command]) {
  console.error("Użycie: aion-telefon.mjs pair|status|start|stop|unpair [--env prod|dev] [--agent claude|codex] [--name <nazwa>] [--keep-awake] [--no-open]");
  process.exit(2);
}
try {
  if (["pair", "start", "stop", "unpair"].includes(command)) lockCommand();
  commands[command]();
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
