import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

/* jsdom’da ResizeObserver yo‘q — recharts `ResponsiveContainer` uchun stub. */
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
if (typeof globalThis.ResizeObserver === "undefined") {
  (globalThis as unknown as { ResizeObserver: typeof ResizeObserverStub }).ResizeObserver =
    ResizeObserverStub;
}

afterEach(cleanup);

import { AssistantMessage } from "../components/assistant/assistant-message";
import type { AiAnswer, ChatMessage } from "../components/assistant/types";

const answer: AiAnswer = {
  title: "Savdo yakuni",
  intent: "sales.summary",
  summary: ["4 500 000 so‘m savdo", "5 ta agent ishtirok etdi"],
  lines: ["4 500 000 so‘m savdo"],
  groups: [
    {
      title: "Savdo agentlar bo‘yicha",
      summary: "4 ta agent",
      columns: ["Agent", "Savdo"],
      rows: [
        ["Aziz", "1 250 000 so'm"],
        ["Bekzod", "800 000 so'm"],
        ["Dilnoza", "2 000 000 so'm"],
        ["Jasur", "450 000 so'm"]
      ]
    }
  ],
  charts: [
    {
      id: "chart-0-savdo",
      kind: "bar",
      title: "Savdo agentlar bo‘yicha",
      labels: ["Aziz", "Bekzod", "Dilnoza", "Jasur"],
      series: [{ name: "Savdo", values: [1_250_000, 800_000, 2_000_000, 450_000] }],
      format: "money"
    }
  ],
  insights: [
    { label: "Jami · Savdo", value: "4 500 000 so‘m", hint: "4 ta yozuv", tone: "neutral" },
    { label: "Eng yuqori", value: "Dilnoza — 2 000 000 so‘m", hint: "ulush 44.4%", tone: "good" }
  ],
  followUps: [
    {
      id: "agentlar-0",
      label: "Agentlar kesimida",
      question: "Shu oy savdo agentlar bo‘yicha",
      kind: "drilldown"
    },
    {
      id: "follow-export",
      label: "Excelga chiqarish",
      question: "Shu oy savdo Excelda",
      kind: "export"
    }
  ],
  clarify: {
    question: "Yana qaysi kesimda ko‘ramiz?",
    options: [
      {
        id: "mijoz-0",
        label: "Mijozlar kesimida",
        question: "Shu oy savdo mijozlar bo‘yicha",
        kind: "clarify"
      }
    ]
  },
  speech: "Savdo yakuni. 4 500 000 so‘m savdo.",
  lang: "uz",
  links: [
    { label: "Vazifalar sahifasida ochish", href: "/reports/tasks", hint: "Yaratilgan topshiriq" },
    { label: "Dostup bo‘limini ochish", href: "/access" }
  ],
  voice: { transcript: "salec bugun savdo", normalized: "salec bugun savdo", wakeWord: "salec" },
  meta: { tools: ["sales.summary"], durationMs: 120, truncated: false }
};

const message: ChatMessage = {
  id: 1,
  role: "assistant",
  text: "Savdo yakuni",
  time: "10:00",
  answer
};

function renderMessage() {
  return render(
    <AssistantMessage
      message={message}
      copied={false}
      liked={null}
      busy={false}
      ttsAvailable
      speaking={false}
      onCopy={() => undefined}
      onRegenerate={() => undefined}
      onLike={() => undefined}
      onConfirm={() => undefined}
      onCancel={() => undefined}
      onTableCopy={() => undefined}
      onAsk={() => undefined}
      onSpeak={() => undefined}
      onStopSpeak={() => undefined}
    />
  );
}

describe("AssistantMessage", () => {
  it("sarlavha va ovoz belgisini ko‘rsatadi", () => {
    renderMessage();
    expect(screen.getByText("Savdo yakuni")).toBeTruthy();
    expect(screen.getByText("«salec»")).toBeTruthy();
  });

  it("faktlar, diagramma va jadvalni chizadi", () => {
    renderMessage();
    expect(screen.getByText("Asosiy ko‘rsatkichlar")).toBeTruthy();
    expect(screen.getByText("Jami · Savdo")).toBeTruthy();
    expect(screen.getAllByText("Savdo agentlar bo‘yicha").length).toBeGreaterThan(0);
    expect(screen.getByText("Aziz")).toBeTruthy();
  });

  it("aniqlashtirish va keyingi savollarni ko‘rsatadi", () => {
    renderMessage();
    expect(screen.getByText("Aniqlashtirish")).toBeTruthy();
    expect(screen.getByText("Keyingi qadam")).toBeTruthy();
    expect(screen.getByText("Agentlar kesimida")).toBeTruthy();
    expect(screen.getByText("Excelga chiqarish")).toBeTruthy();
  });

  it("sahifa havolalarini ko‘rsatadi", () => {
    renderMessage();
    const link = screen.getByText("Vazifalar sahifasida ochish").closest("a");
    expect(link?.getAttribute("href")).toBe("/reports/tasks");
    expect(screen.getByText("Dostup bo‘limini ochish")).toBeTruthy();
  });

  it("ovoz bilan o‘qish tugmasi mavjud", () => {
    renderMessage();
    expect(screen.getByText("Ovoz bilan o‘qish")).toBeTruthy();
  });
});
