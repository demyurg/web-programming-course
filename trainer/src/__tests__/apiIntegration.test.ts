import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { getAvailableSets, createAttempt } from "../api/trainerApi";

const mockFetch = vi.fn();

describe("API integration", () => {
  beforeEach(() => {
    mockFetch.mockReset();
    vi.stubGlobal("fetch", mockFetch);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("getAvailableSets передаёт код доступа в заголовке", async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ sets: [], currentAttemptId: null }),
    });

    await getAvailableSets("http://localhost:3001", "DEMO-A6");

    expect(mockFetch).toHaveBeenCalledWith(
      "http://localhost:3001/api/available-sets",
      { headers: { "X-Access-Code": "DEMO-A6" } }
    );
  });

  it("createAttempt передаёт код и setId", async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      json: () =>
        Promise.resolve({
          id: "a1",
          setId: "web-basics",
          status: "in-progress",
          answers: [],
        }),
    });

    await createAttempt("http://localhost:3001", "DEMO-A6", "web-basics");

    expect(mockFetch).toHaveBeenCalledWith(
      "http://localhost:3001/api/attempts",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Access-Code": "DEMO-A6",
        },
        body: JSON.stringify({ setId: "web-basics" }),
      }
    );
  });

  it("getAvailableSets выбрасывает ошибку при 401", async () => {
    mockFetch.mockResolvedValue({
      ok: false,
      status: 401,
      json: () => Promise.resolve({ error: { message: "Invalid code" } }),
    });

    await expect(
      getAvailableSets("http://localhost:3001", "wrong")
    ).rejects.toThrow("Invalid code");
  });
});