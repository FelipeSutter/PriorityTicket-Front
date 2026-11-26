import { apiRequest } from "./http";
import { USE_MOCK } from "./config";
import { delay, mockState } from "./mock/db";
import { buildComparison, buildOverview } from "./dashboard";
import type { DashboardOverview, DashboardPeriod, ModelComparison } from "./models";

const query = (days: DashboardPeriod) => (days === null ? "" : `?days=${days}`);

/** Dashboards (Analista/Admin). days = período em dias; null = todo o período. */
export const dashboardService = {
  overview(days: DashboardPeriod): Promise<DashboardOverview> {
    if (USE_MOCK) return delay(buildOverview(mockState.tickets, mockState.logs, days));
    return apiRequest<DashboardOverview>(`/Dashboard/overview${query(days)}`);
  },

  modelComparison(days: DashboardPeriod): Promise<ModelComparison> {
    if (USE_MOCK) {
      return delay(buildComparison(mockState.tickets, mockState.variables.map((v) => v.name), days));
    }
    return apiRequest<ModelComparison>(`/Dashboard/model-comparison${query(days)}`);
  },
};
