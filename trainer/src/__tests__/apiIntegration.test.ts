import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  fetchSets,
  fetchSet,
  createAttempt,
  saveAnswer,
  submitAttempt,
} from "../api/trainerApi";

function jsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response;
}

beforeEach(() => {
  vi.stubGlobal("fetch", vi.fn());
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("fetchSets", () => {
  it("делает GET /api/sets", async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValue(
      jsonResponse([{ id: "web-basics", title: "T", taskCount: 4 }])
    );
    const result = await fetchSets();
    expect(fetch).toHaveBeenCalledWith("http://localhost:3001/api/sets", undefined);
    expect(result[0].id).toBe("web-basics");
  });
});

describe("createAttempt", () => {
  it("отправляет POST с телом {setId}", async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValue(
      jsonResponse({ id: "a1", setId: "web-basics", status: "in-progress", answers: [] }, 201)
    );
    const attempt = await createAttempt("web-basics");
    const [url, init] = (fetch as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(url).toBe("http://localhost:3001/api/attempts");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body)).toEqual({ setId: "web-basics" });
    expect(attempt.id).toBe("a1");
  });
});

describe("saveAnswer", () => {
  it("PUT с taskId в URL и в теле — они совпадают", async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValue(
      jsonResponse({ id: "a1", setId: "s", status: "in-progress", answers: [] })
    );
    await saveAnswer("a1", "ts-1", { taskId: "ts-1", kind: "single-choice", optionId: "b" });
    const [url, init] = (fetch as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(url).toBe("http://localhost:3001/api/attempts/a1/answers/ts-1");
    expect(init.method).toBe("PUT");
    const body = JSON.parse(init.body);
    expect(body.taskId).toBe("ts-1");
    expect(body.kind).toBe("single-choice");
    expect(body.optionId).toBe("b");
  });
});

describe("submitAttempt", () => {
  it("POST submit с пустым объектом и возвращает Result", async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValue(
      jsonResponse({ attemptId: "a1", status: "pending-review", score: null, maxScore: 2, items: [] })
    );
    const result = await submitAttempt("a1");
    const [url, init] = (fetch as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(url).toBe("http://localhost:3001/api/attempts/a1/submit");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body)).toEqual({});
    expect(result.score).toBeNull();
    expect(result.status).toBe("pending-review");
  });
});

describe("ошибки HTTP", () => {
  it("бросает Error с кодом статуса, если response.ok=false", async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValue(jsonResponse({}, 500));
    await expect(fetchSet("web-basics")).rejects.toThrow("HTTP 500");
  });

  it("не вызывает response.json при ошибке", async () => {
    const jsonSpy = vi.fn();
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: false,
      status: 404,
      json: jsonSpy,
    });
    await expect(fetchSet("missing")).rejects.toThrow("HTTP 404");
    expect(jsonSpy).not.toHaveBeenCalled();
  });
});