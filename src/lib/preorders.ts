import "server-only";
import type { Row } from "@libsql/client";
import { getDb } from "@/lib/db";
import type {
  FilterTab,
  Preorder,
  PreorderInput,
  PreorderStats,
  PreordersResponse,
  SortField,
  SortOrder,
} from "@/types";

/** Repository: every query is parameterised. The only interpolated SQL
 *  fragments come from fixed allow-lists below, never from user input. */

const SORT_COLUMNS: Record<SortField, string> = {
  name: "name COLLATE NOCASE",
  products: "products",
  created_at: "created_at",
  starts_at: "starts_at",
  ends_at: "ends_at",
};

export const SORT_FIELDS = Object.keys(SORT_COLUMNS) as SortField[];
export const FILTERS: FilterTab[] = ["all", "active", "inactive", "live", "scheduled", "ended"];

export interface ListParams {
  filter: FilterTab;
  sortField: SortField;
  sortOrder: SortOrder;
  page: number;
  pageSize: number;
  q: string;
}

function toPreorder(row: Row): Preorder {
  return {
    id: Number(row.id),
    name: String(row.name),
    products: Number(row.products),
    preorder_when: String(row.preorder_when) as Preorder["preorder_when"],
    starts_at: String(row.starts_at),
    ends_at: row.ends_at == null ? null : String(row.ends_at),
    status: Number(row.status) ? 1 : 0,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

function filterClause(filter: FilterTab, now: string): { sql: string; args: string[] } {
  switch (filter) {
    case "active":
      return { sql: "status = 1", args: [] };
    case "inactive":
      return { sql: "status = 0", args: [] };
    case "live":
      return {
        sql: "status = 1 AND starts_at <= ? AND (ends_at IS NULL OR ends_at > ?)",
        args: [now, now],
      };
    case "scheduled":
      return { sql: "status = 1 AND starts_at > ?", args: [now] };
    case "ended":
      return { sql: "status = 1 AND ends_at IS NOT NULL AND ends_at <= ?", args: [now] };
    default:
      return { sql: "", args: [] };
  }
}

export async function listPreorders(params: ListParams): Promise<PreordersResponse> {
  const db = await getDb();
  const now = new Date().toISOString();
  const where: string[] = [];
  const args: (string | number)[] = [];

  const f = filterClause(params.filter, now);
  if (f.sql) {
    where.push(f.sql);
    args.push(...f.args);
  }

  const q = params.q.trim();
  if (q) {
    const idMatch = /^#?(\d+)$/.exec(q);
    const like = `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
    if (idMatch) {
      where.push("(id = ? OR name LIKE ? ESCAPE '\\')");
      args.push(Number(idMatch[1]), like);
    } else {
      where.push("name LIKE ? ESCAPE '\\'");
      args.push(like);
    }
  }

  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";
  const order = params.sortOrder === "asc" ? "ASC" : "DESC";
  // NULL end dates sort last regardless of direction; id breaks ties.
  const orderSql =
    params.sortField === "ends_at"
      ? `ORDER BY ends_at IS NULL, ends_at ${order}, id DESC`
      : `ORDER BY ${SORT_COLUMNS[params.sortField]} ${order}, id DESC`;

  const countResult = await db.execute({ sql: `SELECT COUNT(*) AS total FROM preorders ${whereSql}`, args });
  const total = Number(countResult.rows[0]?.total ?? 0);
  const totalPages = Math.max(1, Math.ceil(total / params.pageSize));
  const page = Math.min(params.page, totalPages);

  const rows = await db.execute({
    sql: `SELECT * FROM preorders ${whereSql} ${orderSql} LIMIT ? OFFSET ?`,
    args: [...args, params.pageSize, (page - 1) * params.pageSize],
  });

  return { data: rows.rows.map(toPreorder), total, page, pageSize: params.pageSize, totalPages };
}

export async function getPreorderStats(): Promise<PreorderStats> {
  const db = await getDb();
  const now = new Date().toISOString();
  const result = await db.execute({
    sql: `SELECT
            COUNT(*) AS total,
            COALESCE(SUM(status = 1), 0) AS active,
            COALESCE(SUM(status = 0), 0) AS inactive,
            COALESCE(SUM(status = 1 AND starts_at <= ? AND (ends_at IS NULL OR ends_at > ?)), 0) AS live,
            COALESCE(SUM(status = 1 AND starts_at > ?), 0) AS scheduled,
            COALESCE(SUM(status = 1 AND ends_at IS NOT NULL AND ends_at <= ?), 0) AS ended,
            COALESCE(SUM(products), 0) AS products,
            COALESCE(SUM(CASE WHEN status = 1 AND starts_at <= ? AND (ends_at IS NULL OR ends_at > ?)
                         THEN products ELSE 0 END), 0) AS liveProducts
          FROM preorders`,
    args: [now, now, now, now, now, now],
  });
  const r = result.rows[0];
  return {
    total: Number(r?.total ?? 0),
    active: Number(r?.active ?? 0),
    inactive: Number(r?.inactive ?? 0),
    live: Number(r?.live ?? 0),
    scheduled: Number(r?.scheduled ?? 0),
    ended: Number(r?.ended ?? 0),
    products: Number(r?.products ?? 0),
    liveProducts: Number(r?.liveProducts ?? 0),
  };
}

export async function getPreorder(id: number): Promise<Preorder | null> {
  const db = await getDb();
  const result = await db.execute({ sql: "SELECT * FROM preorders WHERE id = ?", args: [id] });
  return result.rows[0] ? toPreorder(result.rows[0]) : null;
}

export async function createPreorder(input: PreorderInput): Promise<Preorder> {
  const db = await getDb();
  const result = await db.execute({
    sql: `INSERT INTO preorders (name, products, preorder_when, starts_at, ends_at, status)
          VALUES (?, ?, ?, ?, ?, ?) RETURNING *`,
    args: [input.name, input.products, input.preorder_when, input.starts_at, input.ends_at, input.status ? 1 : 0],
  });
  return toPreorder(result.rows[0]);
}

export async function updatePreorder(id: number, input: PreorderInput): Promise<Preorder | null> {
  const db = await getDb();
  const result = await db.execute({
    sql: `UPDATE preorders
          SET name = ?, products = ?, preorder_when = ?, starts_at = ?, ends_at = ?, status = ?,
              updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
          WHERE id = ? RETURNING *`,
    args: [input.name, input.products, input.preorder_when, input.starts_at, input.ends_at, input.status ? 1 : 0, id],
  });
  return result.rows[0] ? toPreorder(result.rows[0]) : null;
}

export async function setPreorderStatus(id: number, status: boolean): Promise<Preorder | null> {
  const db = await getDb();
  const result = await db.execute({
    sql: `UPDATE preorders SET status = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
          WHERE id = ? RETURNING *`,
    args: [status ? 1 : 0, id],
  });
  return result.rows[0] ? toPreorder(result.rows[0]) : null;
}

export async function deletePreorder(id: number): Promise<boolean> {
  const db = await getDb();
  // Products linked to this campaign become standalone catalog items.
  const [, result] = await db.batch(
    [
      { sql: "UPDATE products SET campaign_id = NULL WHERE campaign_id = ?", args: [id] },
      { sql: "DELETE FROM preorders WHERE id = ?", args: [id] },
    ],
    "write",
  );
  return result.rowsAffected > 0;
}
