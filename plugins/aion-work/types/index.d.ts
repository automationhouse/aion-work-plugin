// The MIND cards an AION WORK tool result carries in `structuredContent.card`,
// as far as the Claude Code mod draws them. The server's contract is
// `mindCardSchema` in @aion/lib/journaling; the plugin ships alone, so it
// keeps its own copy of the fields it reads.

export type MindDailyGoal = {
  id: string;
  title: string;
  areaKey: string | null;
  completed: boolean;
};

export type MindPriority = {
  id: string;
  title: string;
  definitionOfDone: string;
  completed: boolean;
};

export type MindMilestone = {
  title: string;
  definitionOfDone: string;
  targetMonthKey: string;
  status: string;
};

export type MindCard =
  | {
      kind: "daily-goals";
      panelUrl: string;
      data: { date: string; goals: MindDailyGoal[] };
    }
  | {
      kind: "priorities";
      panelUrl: string;
      data: { weekKey: string; priorities: MindPriority[] };
    }
  | {
      kind: "milestone";
      panelUrl: string;
      data: { milestone: MindMilestone };
    };

export type MindCardKind = MindCard["kind"];

export type MindToday = { [Kind in MindCardKind]?: MindCard & { kind: Kind } };

declare module "claude-code" {
  interface PluginState {
    "aion-work": {
      // The `$.mcp.call` name of the AION WORK server, set once the server
      // offers the Mój MIND hub tools (the person has the hub flag).
      server: string | null;
      // Cards under tool rows, by tool_use_id.
      cards: Shaped<Record<string, MindCard>>;
      today: Shaped<MindToday>;
    };
  }
}
