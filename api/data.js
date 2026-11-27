const { neon } = require("@neondatabase/serverless");

module.exports = async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") return res.status(200).end();

  const url = process.env.DATABASE_URL;
  if (!url) return res.status(500).json({ error: "DATABASE_URL not set" });

  const sql = neon(url);

  try {
    if (req.method === "GET") {
      const id = req.query.id;
      if (!id || typeof id !== "string" || id.length > 100) {
        return res.status(400).json({ error: "invalid id" });
      }
      const rows = await sql`SELECT data, updated_at FROM data_money WHERE id = ${id}`;
      if (!rows.length) return res.status(200).json({ data: null });
      return res.status(200).json({ data: rows[0].data, updated_at: rows[0].updated_at });
    }

    if (req.method === "POST") {
      let body = req.body;
      if (typeof body === "string") {
        try { body = JSON.parse(body); } catch (e) { return res.status(400).json({ error: "bad json" }); }
      }
      const id = body && body.id;
      const data = body && body.data;
      if (!id || typeof id !== "string" || id.length > 100 || !data || typeof data !== "object") {
        return res.status(400).json({ error: "invalid payload" });
      }
      if (JSON.stringify(data).length > 100000) {
        return res.status(413).json({ error: "payload too large" });
      }
      await sql`INSERT INTO data_money (id, data, updated_at)
                VALUES (${id}, ${JSON.stringify(data)}::jsonb, now())
                ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = now()`;
      return res.status(200).json({ ok: true });
    }

    return res.status(405).json({ error: "method not allowed" });
  } catch (err) {
    return res.status(500).json({ error: "server error" });
  }
};