// A stand-in for supabase-js on the Research pages, for the tests in this folder. The page talks to it exactly as
// it talks to Supabase; every call goes to the test (window.__sb, see harness.js), which keeps the made-up tables
// and can cut the connection, lose an answer or refuse a row. No real project, key or account is involved.
window.supabase = { createClient: () => {
  const call = async op => {
    try { return await window.__sb(JSON.parse(JSON.stringify(op))); }
    catch (e) { return { data: null, error: { message: "TypeError: Failed to fetch" } }; }   // what supabase-js gives with no connection
  };
  class Q {
    constructor(table) { this.op = { table, action: "select", filters: [] }; }
    select(cols) { if (this.op.action === "insert") this.op.returning = cols || "*"; else this.op.cols = cols || "*"; return this; }
    insert(row) { this.op.action = "insert"; this.op.row = row; return this; }
    order(col) { this.op.order = col; return this; }
    range(a, b) { this.op.range = [a, b]; return this; }
    gt(col, v) { this.op.filters.push(["gt", col, v]); return this; }
    eq(col, v) { this.op.filters.push(["eq", col, v]); return this; }
    in(col, v) { this.op.filters.push(["in", col, v]); return this; }
    single() { this.op.single = true; return this; }
    maybeSingle() { this.op.maybe = true; return this; }
    then(ok, bad) { return call(this.op).then(ok, bad); }
  }
  const url = p => location.origin + "/__audio/" + p;
  return {
    auth: { getSession: async () => ({ data: { session: { user: { id: window.__UID || "user-admin" } } } }) },
    rpc: (name, args) => call({ action: "rpc", name, args: args || {} }),
    from: t => new Q(t),
    storage: { from: () => ({
      createSignedUrls: async paths => ({ data: paths.map(p => ({ path: p, signedUrl: url(p) })) }),
      createSignedUrl: async p => ({ data: { signedUrl: url(p) } }),
      download: async f => (window.__WAVES || {})[f] ? { data: { text: async () => window.__WAVES[f] }, error: null } : ({ data: null, error: { message: "no waveform in the tests" } }),
    }) },
  };
} };
