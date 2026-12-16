export default async function handler(req, res) {
  const OWNER = "tukangjajanjajan15-rgb";
const REPO = "Profile-Enda";
const FILE_PATH = "data/articles.json";
const BRANCH = "main";

  const GITHUB_TOKEN = process.env.GITHUB_TOKEN;
  const ADMIN_USER = process.env.ADMIN_USER || "admin";
  const ADMIN_PASS = process.env.ADMIN_PASSWORD || "enda2026";

  const ghUrl = `https://api.github.com/repos/${OWNER}/${REPO}/contents/${FILE_PATH}`;
  const ghHeaders = {
    Authorization: `Bearer ${GITHUB_TOKEN}`,
    Accept: "application/vnd.github.v3+json",
    "Content-Type": "application/json",
  };

  try {
    // 1. GET: Ambil daftar berita
    if (req.method === "GET") {
      const response = await fetch(`${ghUrl}?ref=${BRANCH}&t=${Date.now()}`, { headers: ghHeaders });
      if (!response.ok) return res.status(500).json({ error: "Gagal mengambil data dari GitHub." });
      const fileData = await response.json();
      const content = Buffer.from(fileData.content, "base64").toString("utf8");
      return res.status(200).json(JSON.parse(content));
    }

    // 2. POST (Action Login): Cek username & password biasa
    if (req.method === "POST" && req.body?.action === "login") {
      const { username, password } = req.body;
      if (username === ADMIN_USER && password === ADMIN_PASS) {
        // Buat sesi sederhana
        const sessionKey = Buffer.from(`${ADMIN_USER}:${ADMIN_PASS}`).toString("base64");
        return res.status(200).json({ ok: true, sessionKey });
      }
      return res.status(401).json({ error: "Username atau password salah." });
    }

    // Validasi login untuk aksi tulis/edit/hapus
    const authHeader = req.headers.authorization || "";
    const expectedKey = `Bearer ${Buffer.from(`${ADMIN_USER}:${ADMIN_PASS}`).toString("base64")}`;
    if (authHeader !== expectedKey) {
      return res.status(401).json({ error: "Sesi tidak valid. Silakan login ulang." });
    }

    if (!GITHUB_TOKEN) {
      return res.status(500).json({ error: "GITHUB_TOKEN belum diatur di Vercel Environment Variables." });
    }

    // Ambil SHA file terbaru sebelum update
    const getRes = await fetch(`${ghUrl}?ref=${BRANCH}&t=${Date.now()}`, { headers: ghHeaders });
    if (!getRes.ok) return res.status(500).json({ error: "Gagal membaca SHA file di GitHub." });
    const currentFile = await getRes.json();
    let articles = JSON.parse(Buffer.from(currentFile.content, "base64").toString("utf8"));

    // 3. POST: Tambah berita baru
    if (req.method === "POST") {
      const { newArticle } = req.body;
      articles.unshift(newArticle);
      await commitGitHub(ghUrl, ghHeaders, articles, currentFile.sha, BRANCH, `Tambah berita: ${newArticle.title}`);
      return res.status(200).json({ ok: true });
    }

    // 4. PUT: Edit berita
    if (req.method === "PUT") {
      const { updatedArticle } = req.body;
      const idx = articles.findIndex((a) => a.id === updatedArticle.id);
      if (idx === -1) return res.status(404).json({ error: "Berita tidak ditemukan." });
      articles[idx] = { ...articles[idx], ...updatedArticle };
      await commitGitHub(ghUrl, ghHeaders, articles, currentFile.sha, BRANCH, `Edit berita: ${updatedArticle.title}`);
      return res.status(200).json({ ok: true });
    }

    // 5. DELETE: Hapus berita
    if (req.method === "DELETE") {
      const { id, title } = req.body;
      articles = articles.filter((a) => a.id !== id);
      await commitGitHub(ghUrl, ghHeaders, articles, currentFile.sha, BRANCH, `Hapus berita: ${title || id}`);
      return res.status(200).json({ ok: true });
    }

    return res.status(405).json({ error: "Metode tidak diizinkan." });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Terjadi kesalahan server." });
  }
}

async function commitGitHub(url, headers, articles, sha, branch, message) {
  const encodedContent = Buffer.from(`${JSON.stringify(articles, null, 2)}\n`, "utf8").toString("base64");
  const putRes = await fetch(url, {
    method: "PUT",
    headers,
    body: JSON.stringify({
      message,
      content: encodedContent,
      sha,
      branch,
    }),
  });
  if (!putRes.ok) {
    const err = await putRes.json().catch(() => ({}));
    throw new Error(err.message || "Gagal commit ke GitHub.");
  }
}
