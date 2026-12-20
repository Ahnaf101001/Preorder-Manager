export type PreorderWhen = "regardless-of-stock" | "out-of-stock";

export interface Preorder {
  id: number;
  name: string;
  products: number;
  preorder_when: PreorderWhen;
  starts_at: string;
  ends_at: string | null;
  status: number; // 1 = active, 0 = inactive
  created_at: string;
  updated_at: string;
}

export type SortField = "name" | "products" | "created_at" | "starts_at" | "ends_at";
export type SortOrder = "asc" | "desc";
export type FilterTab = "all" | "active" | "inactive" | "live" | "scheduled" | "ended";

/** Lifecycle derived from status + schedule window. */
export type ScheduleState = "live" | "scheduled" | "ended" | "inactive";

export interface PreordersResponse {
  data: Preorder[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface PreorderStats {
  total: number;
  active: number;
  inactive: number;
  live: number;
  scheduled: number;
  ended: number;
  products: number;
  liveProducts: number;
}

export interface PreorderInput {
  name: string;
  products: number;
  preorder_when: PreorderWhen;
  starts_at: string;
  ends_at: string | null;
  status: boolean;
}

export interface ApiError {
  error: string;
  fieldErrors?: Partial<Record<keyof PreorderInput, string>>;
}
