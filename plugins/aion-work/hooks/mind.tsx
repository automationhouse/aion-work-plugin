import { atom, read, update } from "claude-code";
import type { EngineInterface, Register, RenderChildren } from "claude-code";

import type { MindCard, MindToday } from "../types";

// The Mój MIND cards in Claude Code: a card under an AION WORK tool row and the
// "Dziś" pane. Dziś shows private goals, so only /mind today opens it or loads
// its data. The server offers the hub tools only to people with the hub flag,
// so without them this mod draws nothing and leaves /mind today to the skill.

const PANE = "aion-dzis";
const HUB_TOOL = "list_mind_daily_goals";
// The server cards these two for the current week and month alone.
const CURRENT_CARD_TOOLS = new Set([
  "list_mind_priorities",
  "list_mind_milestones",
]);
const CARD_TOOLS = new Set([
  "list_mind_daily_goals",
  "set_mind_daily_goals",
  "set_mind_daily_goal_completion",
  "set_mind_priority_completion",
  "list_mind_priorities",
  "list_mind_milestones",
]);

// The names these skills had before they were English. Claude Code has no alias
// for a skill, so each stays as a command outside the menu that asks for the
// skill in words: a mod cannot start another command.
const OLD_NAMES = {
  herodot: {
    skill: "mind-herodotus",
    ask: "Chcę zrobić refleksję z Herodotem z AION MIND.",
  },
  strateg: {
    skill: "mind-strategist",
    ask: "Chcę porozmawiać ze Strategiem z AION MIND.",
  },
  empatia: {
    skill: "mind-empathy",
    ask: "Chcę porozmawiać z Empatią z AION MIND.",
  },
  kowal: {
    skill: "mind-blacksmith",
    ask: "Chcę porozmawiać z Kowalem Produktywności z AION MIND.",
  },
  trenerka: {
    skill: "mind-coach",
    ask: "Chcę porozmawiać z Trenerką mentalną z AION MIND.",
  },
  podstawy: { skill: "basics", ask: "Uruchom aion-work:basics." },
};
// A command.run hook hears every command of that name, also the person's own,
// so the mod answers only the names Claude Code let it register.
const registeredNames = new Set<string>();

const server = atom({ plugin: "aion-work", key: "server" } as const, null);
const cards = atom(
  { plugin: "aion-work", key: "cards" } as const,
  {},
  { shape: "cards-1" },
);
const today = atom(
  { plugin: "aion-work", key: "today" } as const,
  {},
  { shape: "today-1" },
);

type $ = EngineInterface;
type Elements = ReturnType<$["ui"]["resolve"]>;

export const register: Register = (on) => {
  on("session.start", async ($, e, next) => {
    const started = await next(e);
    await Promise.all(
      Object.entries(OLD_NAMES).map(([name, { skill }]) =>
        registerHidden($, name, skill),
      ),
    );
    void connectHubOnce($);
    return started;
  });

  // /clear empties $.state and raises no session.start after it.
  on("session.end", async ($, e, next) => {
    const ended = await next(e);
    if (e.reason === "clear") await $.ui.close({ id: PANE });
    return ended;
  });

  on("tool.call", async ($, e, next) => {
    const result = await next(e);
    const tool = cardTool(String(e.tool));
    if (!tool || !("text" in result) || result.isError) return result;
    const card = parseCard(result.text);
    if (!card) return result;
    await update($, cards, (all) =>
      keepLast({ ...all, [e.tool_use_id]: card }),
    );
    await update($, today, (day) =>
      intoToday(day, card, CURRENT_CARD_TOOLS.has(tool)),
    );
    // A sign-in through /mcp brings the hub tools after the session started.
    if (!(await read($, server))) void connectHubOnce($);
    return result;
  }).catch(($, e, next) => next(e));

  on("command.run", { command: "aion-work:mind" }, async ($, e, next) => {
    if (e.args.trim().toLowerCase() !== "today") return next(e);
    const text = await toggleToday($);
    return text ? { text } : next(e);
  });

  on("command.run", { command: "dzis" }, async ($, e, next) => {
    if (!registeredNames.has(e.command)) return next(e);
    const text = (await toggleToday($)) ?? "";
    return { text: `${text} ${renamed("mind today")}`.trim() };
  });

  for (const [command, { skill, ask }] of Object.entries(OLD_NAMES)) {
    on("command.run", { command }, async ($, e, next) => {
      if (!registeredNames.has(command)) return next(e);
      const text = `${ask} ${e.args}`.trim();
      const consent = `Typed /${command}`;
      // Refused where Claude Code cannot tell that the person typed it.
      const isStarted = await $.prompt
        .submit({ text, asUser: true, consent })
        .then(
          () => true,
          () => false,
        );
      const hint = isStarted ? "" : " Wpisz ją, żeby zacząć.";
      return { text: `${renamed(skill)}${hint}` };
    });
  }

  on("ui.render", { component: "ToolUse" }, async ($, e, next) => {
    const row = await next(e);
    if (e.props.isRunning || !cardTool(e.props.tool)) return row;
    const card = (await read($, cards))[e.requestId];
    if (!card) return row;
    return withCards($, $.ui.resolve(e), row, [[e.requestId, card]]);
  });

  // The terminal folds a run of MCP calls into one line, which hides the
  // ToolUse rows; the cards of its AION calls then go under that line.
  on("ui.render", { component: "ToolGroup" }, async ($, e, next) => {
    const line = await next(e);
    if (e.props.isExpanded) return line;
    const all = await read($, cards);
    const latest = new Map<MindCard["kind"], [string, MindCard]>();
    for (const { tool_use_id: id, tool, isRunning } of e.props.calls) {
      const card = id && !isRunning && cardTool(tool) ? all[id] : undefined;
      if (id && card) latest.set(card.kind, [id, card]);
    }
    if (latest.size === 0) return line;
    return withCards($, $.ui.resolve(e), line, [...latest.values()]);
  });

  on("ui.render", { component: "Pane", requestId: PANE }, async ($, e) => {
    const els = $.ui.resolve(e);
    const day = await read($, today);
    return e.props.placement === "widget"
      ? glance(els, day)
      : todayView($, els, day);
  });
};

function renamed(name: string) {
  return `Ta komenda nazywa się teraz /${name}.`;
}

// Refused when the person has a command of their own under that name.
async function registerHidden($: $, name: string, skill: string) {
  await $.command
    .register({
      name,
      description: renamed(skill),
      isHidden: true,
      // The other apps list hidden commands too.
      isTerminalOnly: true,
    })
    .then(
      () => registeredNames.add(name),
      () => registeredNames.delete(name),
    );
}

/**
 * Opens or closes Dziś; null when there is nothing to show, so the skill runs
 * and the agent passes on the server's reason (missing consents, no plan).
 */
async function toggleToday($: $) {
  const isOpen = (await $.ui.panes()).some((pane) => pane.id === PANE);
  if (isOpen) {
    await $.ui.close({ id: PANE });
    return "Panel Dziś schowany.";
  }
  if (!(await read($, server))) await connectHubOnce($);
  if (!(await read($, server))) return null;
  if (!(await loadToday($))) return null;
  const { isPlaced } = await $.ui.open({ id: PANE, title: "Dziś" });
  if (isPlaced) return "Panel Dziś otwarty.";
  await $.ui.close({ id: PANE });
  return null;
}

// session.start and a first card can both connect; /dzis goes up once.
let connecting: Promise<void> | undefined;

function connectHubOnce($: $) {
  connecting ??= connectHub($).finally(() => {
    connecting = undefined;
  });
  return connecting;
}

async function connectHub($: $) {
  const connected = await $.mcp.connect("aion-work");
  if (!connected.isConnected) return;
  const tools = await $.tool.list();
  const hasHub = tools.some(
    (tool) =>
      tool.mcp && tool.name.endsWith(`__${HUB_TOOL}`) && isAion(tool.name),
  );
  if (!hasHub) return;
  await update($, server, () => connected.server);
  await registerHidden($, "dzis", "mind today");
}

async function loadToday($: $) {
  const name = await read($, server);
  if (!name) return false;
  const [goals, priorities, milestone] = await Promise.all([
    callCard($, name, "list_mind_daily_goals", {}),
    callCard($, name, "list_mind_priorities", { weeks: 1 }),
    callCard($, name, "list_mind_milestones", { limit: 1 }),
  ]);
  const loaded: MindToday = {};
  for (const card of [goals, priorities, milestone]) {
    if (card) Object.assign(loaded, { [card.kind]: card });
  }
  await update($, today, () => loaded);
  return Object.keys(loaded).length > 0;
}

async function callCard(
  $: $,
  name: string,
  tool: string,
  args: Record<string, unknown>,
) {
  const result = await $.mcp.call(name, tool, args).catch(() => null);
  if (!result || result.isError) return null;
  const texts = result.content.flatMap((block) =>
    block.type === "text" ? [block.text] : [],
  );
  return cardFrom(result.structuredContent) ?? parseCard(texts.join("\n"));
}

async function toggle(
  $: $,
  kind: "daily-goals" | "priorities",
  id: string,
  completed: boolean,
) {
  const name = await read($, server);
  if (!name) return;
  const card =
    kind === "priorities"
      ? await callCard($, name, "set_mind_priority_completion", {
          priorityId: id,
          completed,
        })
      : await callCard($, name, "set_mind_daily_goal_completion", {
          goalId: id,
          completed,
        });
  if (!card) {
    $.ui.toast("Nie udało się zapisać w AION MIND. Spróbuj jeszcze raz.");
    return;
  }
  await update($, cards, (all) =>
    Object.fromEntries(
      Object.entries(all).map(([callId, shown]) => [
        callId,
        sameList(shown, card) ? card : shown,
      ]),
    ),
  );
  await update($, today, (day) => intoToday(day, card));
}

// Dziś shows today's goals, this week and this month; a card of another day,
// week or month leaves it as it is. `isCurrent` adds a kind Dziś lacks, such
// as a Kamień milowy set in the app after Dziś loaded.
function intoToday(
  day: MindToday,
  card: MindCard,
  isCurrent = false,
): MindToday {
  const shown = day[card.kind];
  const fits = isCurrent || Boolean(shown && sameList(shown, card));
  return fits ? { ...day, [card.kind]: card } : day;
}

function withCards(
  $: $,
  els: Elements,
  row: RenderChildren,
  shown: [string, MindCard][],
) {
  const { Box } = els;
  return (
    <Box flexDirection="column">
      {row}
      {shown.map(([id, card]) => (
        <Box
          key={id}
          flexDirection="column"
          borderStyle="round"
          paddingX={1}
          marginTop={1}
        >
          {cardView($, els, card, id)}
        </Box>
      ))}
    </Box>
  );
}

// One drawing per card kind, shared by the tool row and the pane.
function cardView($: $, els: Elements, card: MindCard, scope: string) {
  const { Box, Text, Button, Link } = els;
  const panel = <Link href={card.panelUrl} label="Mój MIND ↗" />;
  if (card.kind === "milestone") {
    const { milestone } = card.data;
    return (
      <Box flexDirection="column">
        <Text bold>Kamień milowy · {monthName(milestone.targetMonthKey)}</Text>
        <Text>{milestone.title}</Text>
        <Text dimColor>{milestone.definitionOfDone}</Text>
        {panel}
      </Box>
    );
  }
  const items =
    card.kind === "priorities"
      ? card.data.priorities.map(({ id, title, completed }) => ({
          id,
          title,
          completed,
        }))
      : card.data.goals;
  const done = items.filter((item) => item.completed).length;
  const title =
    card.kind === "priorities"
      ? `Priorytety · ${weekRange(card.data.weekKey)}`
      : `Cele dnia, ${dayLabel(card.data.date)} · ${done} z ${items.length}`;
  return (
    <Box flexDirection="column">
      <Text bold>{title}</Text>
      {items.length === 0 && (
        <Text dimColor>
          {card.kind === "priorities"
            ? "Na ten tydzień nie ma jeszcze Priorytetów."
            : "Tego dnia nie ma jeszcze celów. Poproś AI, żeby je ustawiło."}
        </Text>
      )}
      {items.map((item) => (
        <Button
          key={`${scope}:${item.id}`}
          plain
          onPress={() => toggle($, card.kind, item.id, !item.completed)}
        >
          {item.completed ? "☑ " : "☐ "}
          <Text dimColor={item.completed} strikethrough={item.completed}>
            {item.title}
          </Text>
        </Button>
      ))}
      {panel}
    </Box>
  );
}

function todayView($: $, els: Elements, day: MindToday) {
  const { Box } = els;
  const shown = [day["daily-goals"], day.priorities, day.milestone].filter(
    (card) => card !== undefined,
  );
  return (
    <Box flexDirection="column" gap={1}>
      {shown.map((card) => cardView($, els, card, PANE))}
    </Box>
  );
}

function glance({ Box, Text }: Elements, day: MindToday) {
  const goals = day["daily-goals"]?.data.goals ?? [];
  const next = goals.find((goal) => !goal.completed);
  const done = goals.length - goals.filter((goal) => !goal.completed).length;
  return (
    <Box flexDirection="column">
      <Text bold>
        Dziś {goals.length > 0 ? `${done} z ${goals.length}` : ""}
      </Text>
      {next && (
        <Text dimColor wrap="truncate-end">
          {next.title} · następny
        </Text>
      )}
    </Box>
  );
}

function cardTool(tool: string) {
  const name = tool.split("__").at(-1) ?? "";
  return isAion(tool) && CARD_TOOLS.has(name) ? name : null;
}

function isAion(tool: string) {
  return tool.startsWith("mcp__") && tool.includes("aion-work");
}

// The server sends a readable summary first and the result as one JSON line
// after it; the model reads the text blocks joined.
function parseCard(text: string | undefined): MindCard | null {
  if (!text) return null;
  for (const candidate of [text, ...text.split("\n").reverse()]) {
    const card = cardFrom(parseJson(candidate));
    if (card) return card;
  }
  return null;
}

function cardFrom(value: unknown): MindCard | null {
  if (typeof value !== "object" || value === null || !("card" in value))
    return null;
  const card = value.card;
  if (typeof card !== "object" || card === null) return null;
  const kind = "kind" in card ? card.kind : null;
  if (!("data" in card) || !("panelUrl" in card)) return null;
  const { data } = card;
  if (typeof data !== "object" || data === null) return null;
  const isValid =
    (kind === "daily-goals" && "goals" in data && Array.isArray(data.goals)) ||
    (kind === "priorities" &&
      "priorities" in data &&
      Array.isArray(data.priorities)) ||
    (kind === "milestone" &&
      "milestone" in data &&
      typeof data.milestone === "object" &&
      data.milestone !== null);
  return isValid ? (card as MindCard) : null;
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function sameList(shown: MindCard, saved: MindCard) {
  if (shown.kind !== saved.kind) return false;
  if (shown.kind === "priorities" && saved.kind === "priorities")
    return shown.data.weekKey === saved.data.weekKey;
  if (shown.kind === "daily-goals" && saved.kind === "daily-goals")
    return shown.data.date === saved.data.date;
  if (shown.kind === "milestone" && saved.kind === "milestone")
    return (
      shown.data.milestone.targetMonthKey ===
      saved.data.milestone.targetMonthKey
    );
  return false;
}

function keepLast(all: Record<string, MindCard>) {
  return Object.fromEntries(Object.entries(all).slice(-50));
}

const MONTHS = [
  "styczeń",
  "luty",
  "marzec",
  "kwiecień",
  "maj",
  "czerwiec",
  "lipiec",
  "sierpień",
  "wrzesień",
  "październik",
  "listopad",
  "grudzień",
];

const WEEKDAYS = [
  "niedziela",
  "poniedziałek",
  "wtorek",
  "środa",
  "czwartek",
  "piątek",
  "sobota",
];

function dayLabel(date: string) {
  const day = new Date(`${date}T00:00:00Z`);
  return `${WEEKDAYS[day.getUTCDay()]}, ${day.getUTCDate()}.${day.getUTCMonth() + 1}`;
}

function monthName(monthKey: string) {
  return MONTHS[Number(monthKey.slice(5, 7)) - 1] ?? monthKey;
}

function weekRange(weekKey: string) {
  const start = new Date(`${weekKey}T00:00:00Z`);
  const end = new Date(start.getTime() + 6 * 86_400_000);
  const day = (date: Date) => `${date.getUTCDate()}.${date.getUTCMonth() + 1}`;
  return `${day(start)}-${day(end)}`;
}
