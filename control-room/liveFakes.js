// Pretend stores for Live and Growth, in memory, with the shapes of the real ones in clients/stores.js.
export function fakeLiveSales() {
  const sales = new Map();
  return {
    sales,
    add: async (sale) => void sales.set(sale.id, structuredClone(sale)),
    since: async (from, to = null) => structuredClone([...sales.values()].filter((s) => s.at >= from && (!to || s.at < to)).sort((a, b) => a.at.localeCompare(b.at))),
    forget: async (before) => { for (const [id, s] of sales) if (s.at < before) sales.delete(id); },
  };
}

export function fakeSiteVisits() {
  const days = new Map();
  return {
    days,
    add: async (day, by, count = 1) => {
      const was = days.get(day) ?? { day, visits: 0, from: {} };
      days.set(day, { day, visits: was.visits + count, from: { ...was.from, [by]: (was.from[by] ?? 0) + count } });
    },
    list: async (since) => structuredClone([...days.values()].filter((d) => d.day >= since)),
  };
}
