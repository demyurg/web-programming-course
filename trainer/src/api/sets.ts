import type { TrainingSet } from "../domain";
import { request, type ApiConfig } from "./http";

export type SetSummary = {
  id: string;
  title: string;
  taskCount: number;
};

export type AvailableSetsResponse = {
  sets: SetSummary[];
  currentAttemptId: string | null;
};

export function loadAvailableSets(config: ApiConfig): Promise<AvailableSetsResponse> {
  return request<AvailableSetsResponse>(config, "/api/available-sets");
}

export function loadSet(config: ApiConfig, id: string): Promise<TrainingSet> {
  return request<TrainingSet>(config, `/api/sets/${id}`);
}