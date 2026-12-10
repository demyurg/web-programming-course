import { describe, expect, it, vi, beforeEach } from "vitest";
import { getAvailableSets, createAttempt } from "./trainerApi";

describe("trainerApi", () => {
  beforeEach(() => vi.restoreAllMocks());

  it("шлёт X-Access-Code в обоих запросах и setId в теле создания попытки", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({
        sets: [{ id: "s1", title: "Модуль", taskCount: 2 }],
        currentAttemptId: null,
      }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({
        id: "a1", setId: "s1", status: "in-progress", answers: [], tasks: [],
      }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const sets = await getAvailableSets("http://api", "CODE");
    expect(sets.sets[0].id).toBe("s1");

    await createAttempt("http://api", "CODE", "s1");

    const [, firstInit] = fetchMock.mock.calls[0];
    const [, secondInit] = fetchMock.mock.calls[1];
    expect((firstInit.headers as Record<string, string>)["X-Access-Code"]).toBe("CODE");
    expect((secondInit.headers as Record<string, string>)["X-Access-Code"]).toBe("CODE");
    expect(JSON.parse(secondInit.body as string)).toEqual({ setId: "s1" });
  });
});