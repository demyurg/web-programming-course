import type { AvailableSetsResponse, TrainingSet } from "../model/domain";
import { getApiBase, request } from "./http";

export async function pingServer(): Promise<{ ok: boolean; message: string }> {
  try {
    const response = await fetch(`${getApiBase()}/sets`, {
      method: "GET",
      signal: AbortSignal.timeout(3000),
    });
    if (response.ok) {
      return { ok: true, message: `Сервер отвечает (HTTP ${response.status})` };
    }
    return { ok: false, message: `Ошибка HTTP ${response.status}` };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : "Сервер недоступен",
    };
  }
}

export async function fetchAvailableSets(): Promise<AvailableSetsResponse> {
  return request<AvailableSetsResponse>("/available-sets");
}

export async function fetchSet(id: string): Promise<TrainingSet> {
  return request<TrainingSet>(`/sets/${id}`);
}
