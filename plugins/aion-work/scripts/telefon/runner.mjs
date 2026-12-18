// Runs one phone message through the person's own Claude Code or Codex CLI,
// signed in with their own plan, in the AION folder the phone was paired from.
import { spawn } from "node:child_process";
import { accessSync, constants, statSync } from "node:fs";
import { delimiter, isAbsolute, join, resolve } from "node:path";
import { createInterface } from "node:readline";

const EXIT_GRACE_MS = 2000;
const RUN_TIMEOUT_MS = 20 * 60 * 1000;
const SESSION_ID = /^[A-Za-z0-9-]{8,64}$/;

const PHONE_NOTE =
  "[Wiadomość z telefonu przez AION w kieszeni. Osoba czyta odpowiedź na telefonie, " +
  "więc odpowiadaj zwięźle i zacznij od wyniku. Nie możesz zadać pytania w trakcie pracy: " +
  "jeśli czegoś brakuje, zapytaj w odpowiedzi.]\n\n";

// Claude Code in print mode denies every tool its settings do not allow, so
// the phone gets file edits in this folder and AION's own server, nothing
// more; shell commands stay behind the person's settings.
function claudeArgs(session) {
  return [
    "-p",
    "--output-format",
    "stream-json",
    "--verbose",
    "--permission-mode",
    "acceptEdits",
    "--allowedTools",
    "mcp__plugin_aion-work_aion-work",
    // The routines behind the phone's commands live in the plugin's own files.
    "Read(~/.claude/plugins/cache/*/aion-work/**)",
    ...(session ? ["--resume", session] : []),
  ];
}

// Codex runs its shell inside the workspace-write sandbox: writes only in
// this folder, no network for commands.
function codexArgs(session) {
  const common = ["--json", "--skip-git-repo-check"];
  if (session)
    return ["exec", "resume", session, ...common, "-c", 'sandbox_mode="workspace-write"', "-"];
  return ["exec", ...common, "--sandbox", "workspace-write", "-"];
}

function readClaude(event, emit) {
  if (event.session_id) emit.session(event.session_id);
  if (event.type === "assistant") {
    for (const part of event.message?.content ?? []) {
      if (part.type === "tool_use") emit.progress(`Narzędzie: ${part.name}`);
    }
  }
  if (event.type === "result") {
    if (event.is_error) emit.fail(String(event.result ?? "Claude Code zgłosił błąd."));
    else emit.reply(String(event.result ?? ""));
  }
}

function readCodex(event, emit) {
  if (event.type === "thread.started") emit.session(event.thread_id);
  if (event.type === "item.completed") {
    const item = event.item ?? {};
    if (item.type === "agent_message") emit.text(String(item.text ?? ""));
    if (item.type === "command_execution") emit.progress("Polecenie w terminalu");
    if (item.type === "file_change") emit.progress("Zmiana pliku");
    if (item.type === "mcp_tool_call") emit.progress(`Narzędzie: ${item.tool ?? "MCP"}`);
  }
  if (event.type === "turn.completed") emit.done();
  if (event.type === "turn.failed" || event.type === "error")
    emit.fail(String(event.error?.message ?? event.message ?? "Codex zgłosił błąd."));
}

// Looks the CLI up on PATH but never in the AION folder itself, since a
// shared folder could hold a file named like the CLI.
function findCommand(name, cwd) {
  for (const dir of (process.env.PATH ?? "").split(delimiter)) {
    if (!isAbsolute(dir) || resolve(dir) === resolve(cwd)) continue;
    const candidate = join(dir, name);
    try {
      accessSync(candidate, constants.X_OK);
      if (statSync(candidate).isFile()) return candidate;
    } catch {}
  }
  return null;
}

/**
 * Resolves with { reply, session } or { error }. The prompt goes in on stdin,
 * never as an argument, so no phone text can turn into a CLI flag.
 */
export function runAgent({ agent, cwd, prompt, session, onProgress }) {
  const resume = session && SESSION_ID.test(session) ? session : null;
  const command = agent === "codex" ? "codex" : "claude";
  const args = agent === "codex" ? codexArgs(resume) : claudeArgs(resume);
  const path = findCommand(command, cwd);
  if (!path) return { result: Promise.resolve({ error: `Nie znaleziono polecenia ${command} na tym komputerze.` }), cancel: () => {} };
  const child = spawn(path, args, { cwd, stdio: ["pipe", "pipe", "pipe"] });

  let settle;
  const result = new Promise((resolve) => (settle = resolve));
  let finished = false;
  let found = resume;
  let lastText = "";
  // The CLI's last word wins (Codex can report an error and still finish the
  // turn), and the run settles only when the process has exited.
  let outcome = null;
  const finish = (value) => {
    if (finished) return;
    finished = true;
    clearTimeout(timer);
    lines.close();
    child.stdout.destroy();
    child.stderr.destroy();
    settle({ ...value, session: found });
  };
  const emit = {
    session: (id) => {
      if (typeof id === "string" && SESSION_ID.test(id)) found = id;
    },
    progress: (text) => onProgress(text),
    text: (text) => {
      lastText = text;
    },
    reply: (text) => {
      outcome = { reply: text };
    },
    done: () => {
      outcome = { reply: lastText };
    },
    fail: (text) => {
      outcome = { error: text };
    },
  };
  const read = agent === "codex" ? readCodex : readClaude;

  let stopReason = null;
  const stop = (reason) => {
    if (stopReason) return;
    stopReason = reason;
    if (child.exitCode !== null || child.signalCode !== null) return finish({ error: reason });
    child.kill();
    setTimeout(() => child.kill("SIGKILL"), 5000).unref();
  };
  const timer = setTimeout(() => stop("Przekroczono 20 minut pracy."), RUN_TIMEOUT_MS);

  const lines = createInterface({ input: child.stdout });
  lines.on("line", (line) => {
    let event;
    try {
      event = JSON.parse(line);
    } catch {
      return;
    }
    read(event, emit);
  });
  let stderr = "";
  child.stderr.on("data", (chunk) => {
    stderr = (stderr + chunk).slice(-2000);
  });
  // After a successful spawn an error (a failed kill) is followed by close.
  child.on("error", (error) => {
    if (child.pid === undefined) finish({ error: error.message });
  });
  // A CLI that exits before reading its input would otherwise crash the host.
  child.stdin.on("error", () => {});
  const conclude = (code) => {
    if (stopReason) finish({ error: stopReason });
    else if (outcome) finish(outcome);
    else finish({ error: stderr.trim().split("\n").pop() || `${command} zakończył pracę bez wyniku (kod ${code}).` });
  };
  // The CLI's own children can keep its pipes open after it exits, so close
  // may never come: a short grace after exit lets the last output arrive.
  child.on("exit", (code) => {
    if (stopReason) conclude(code);
    else setTimeout(() => conclude(code), EXIT_GRACE_MS);
  });
  child.on("close", conclude);
  child.stdin.end(PHONE_NOTE + prompt);

  return { result, cancel: () => stop("Przerwano.") };
}
