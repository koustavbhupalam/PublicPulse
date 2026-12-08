// Small helpers shared by the data-access modules.
import { query } from '../db/index.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isId = (v) => typeof v === 'string' && UUID.test(v);
/** String form of an id or a populated object (for comparisons). */
export const idOf = (v) => (v && typeof v === 'object' ? String(v._id) : v ? String(v) : null);

/**
 * UPDATE <table> SET <only the given columns> WHERE id = $1 RETURNING *.
 * `values` maps column name -> value; undefined values are skipped.
 */
export async function updateRow(table, id, values) {
  const cols = Object.entries(values).filter(([, v]) => v !== undefined);
  if (!cols.length) return (await query(`select * from ${table} where id = $1`, [id]))[0] || null;
  const sets = cols.map(([c], i) => `${c} = $${i + 2}`);
  const rows = await query(`update ${table} set ${sets.join(', ')}, updated_at = now() where id = $1 returning *`, [
    id,
    ...cols.map(([, v]) => v),
  ]);
  return rows[0] || null;
}

export async function insertRow(table, values) {
  const cols = Object.entries(values).filter(([, v]) => v !== undefined);
  const rows = await query(
    `insert into ${table} (${cols.map(([c]) => c).join(', ')}) values (${cols.map((_, i) => `$${i + 1}`).join(', ')}) returning *`,
    cols.map(([, v]) => v),
  );
  return rows[0];
}

/** Escape LIKE wildcards in user input. */
export const likeEscape = (s) => String(s).replace(/[\\%_]/g, (m) => `\\${m}`);
