// ==========================================
// KONFIGURASI REPOSITORY GITHUB KAMU
// ==========================================
const GITHUB_CONFIG = {
  owner: "mintarsih-dev", // Ganti dengan username GitHub kamu
  repo: "portal-enda",        // Ganti dengan nama repo kamu
  path: "data/articles.json",
  branch: "main"
};

const categories = ["Media", "Parlemen", "Sosialisasi", "Kepartaian"];
const adminDateFormatter = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

let ghToken = localStorage.getItem("enda-gh-token") || "";
let records = [];

function adminEscape(value = "") {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}

function showNotice(message, type = "error") {
  const notice = document.querySelector("#notice");
  if (!notice) return;
  notice.className = `notice ${type}`;
  notice.textContent = message;
  notice.hidden = false;
}

// Ambil isi data/articles.json + SHA file terbaru dari GitHub
async function fetchGitHubFile() {
  const url = `https://api.github.com/repos/${GITHUB_CONFIG.owner}/${GITHUB_CONFIG.repo}/contents/${GITHUB_CONFIG.path}?ref=${GITHUB_CONFIG.branch}&t=${Date.now()}`;
  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${ghToken}`,
      Accept: "application/vnd.github.v3+json",
    },
  });

  if (response.status === 401 || response.status === 403) {
    ghToken = "";
    localStorage.removeItem("enda-gh-token");
    renderLogin("Token GitHub tidak valid atau tidak memiliki izin akses repository.");
    throw new Error("Token tidak valid.");
  }
  if (!response.ok) {
    throw new Error("Gagal membaca data/articles.json di GitHub. Pastikan username, nama repo, dan file sesuai.");
  }

  const fileData = await response.json();
  const decodedContent = decodeURIComponent(escape(atob(fileData.content)));
  return {
    sha: fileData.sha,
    articles: JSON.parse(decodedContent),
  };
}

// Simpan perubahan array berita kembali ke GitHub (Commit otomatis)
async function saveToGitHub(updatedArticles, commitMessage) {
  const { sha } = await fetchGitHubFile();
  const url = `https://api.github.com/repos/${GITHUB_CONFIG.owner}/${GITHUB_CONFIG.repo}/contents/${GITHUB_CONFIG.path}`;

  const jsonString = `${JSON.stringify(updatedArticles, null, 2)}\n`;
  const encodedContent = btoa(unescape(encodeURIComponent(jsonString)));

  const response = await fetch(url, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${ghToken}`,
      Accept: "application/vnd.github.v3+json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      message: commitMessage,
      content: encodedContent,
      sha: sha,
      branch: GITHUB_CONFIG.branch,
    }),
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.message || "Gagal menyimpan perubahan ke GitHub.");
  }
}

function renderLogin(message = "") {
  document.querySelector("#admin-root").innerHTML = `
    <section class="login-panel">
      <div class="section-kicker">AKSES REDAKSI GITHUB</div>
      <h1>Selamat datang.</h1>
      <p class="admin-subtitle">Masukkan Personal Access Token GitHub untuk mengelola publikasi berita.</p>
      <div id="notice" class="notice error" ${message ? "" : "hidden"}>${adminEscape(message)}</div>
      <form id="login-form">
        <div class="field">
          <label for="token">GITHUB PERSONAL ACCESS TOKEN</label>
          <input id="token" name="token" type="password" placeholder="ghp_... atau github_pat_..." required>
        </div>
        <button class="button button-primary" style="margin-top:19px;width:100%" type="submit">Masuk ke Dashboard</button>
      </form>
      <div class="login-tip">Token hanya disimpan di browser perangkat ini dan terhubung ke repository <strong>${adminEscape(GITHUB_CONFIG.owner)}/${adminEscape(GITHUB_CONFIG.repo)}</strong>.</div>
    </section>`;

  document.querySelector("#login-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const inputToken = String(form.get("token") || "").trim();
    if (!inputToken) return;

    ghToken = inputToken;
    try {
      await loadDashboard();
      localStorage.setItem("enda-gh-token", ghToken);
    } catch (error) {
      ghToken = "";
      localStorage.removeItem("enda-gh-token");
      showNotice(error.message);
    }
  });
}

function formMarkup(article = {}) {
  const categoryOptions = categories.map((category) =>
    `<option value="${category}" ${article.category === category ? "selected" : ""}>${category}</option>`).join("");
  return `
    <div class="dashboard-top"><div><h1>Kelola berita</h1><p class="admin-subtitle" style="margin:6px 0 0">Setiap perubahan akan otomatis ter-commit ke GitHub.</p></div><div class="dashboard-actions"><button class="button button-secondary" id="new-article" type="button">+ Berita baru</button><button class="button button-secondary" id="logout" type="button">Keluar</button></div></div>
    <section class="editor-panel" id="editor-panel">
      <h2>${article.id ? "Edit berita" : "Tulis berita baru"}</h2>
      <div id="notice" class="notice" hidden></div>
      <form id="article-form">
        <div class="form-grid">
          <div class="field full"><label for="title">JUDUL BERITA</label><input id="title" name="title" maxlength="180" required value="${adminEscape(article.title || "")}"></div>
          <div class="field"><label for="category">KATEGORI / MENU</label><select id="category" name="category" required><option value="">Pilih kategori</option>${categoryOptions}</select></div>
          <div class="field"><label for="author">NAMA PENULIS</label><input id="author" name="author" required value="${adminEscape(article.author || "Tim Kerja Enda")}"></div>
          <div class="field"><label for="date">TANGGAL PUBLIKASI</label><input id="date" name="date" type="date" required value="${adminEscape(article.date || new Date().toISOString().slice(0, 10))}"></div>
          <div class="field"><label for="image">URL GAMBAR UTAMA</label><input id="image" name="image" type="url" required placeholder="https://..." value="${adminEscape(article.image || "")}"><span class="helper">Gunakan URL gambar publik (http/https).</span></div>
          <div class="field full"><label for="instagram">LINK EMBED / POSTINGAN INSTAGRAM (OPSIONAL)</label><input id="instagram" name="instagram" type="url" placeholder="https://www.instagram.com/p/..." value="${adminEscape(article.instagram || "")}"></div>
          <div class="field full"><label for="content">ISI BERITA</label><textarea id="content" name="content" required placeholder="Tulis isi berita di sini. Pisahkan paragraf dengan satu baris kosong.">${adminEscape(article.content || "")}</textarea><span class="helper">Pisahkan paragraf dengan satu baris kosong.</span></div>
        </div>
        <div class="button-row"><button class="button button-primary" id="save-btn" type="submit">${article.id ? "Simpan perubahan ke GitHub" : "Terbitkan berita ke GitHub"}</button>${article.id ? '<button class="button button-secondary" id="cancel-edit" type="button">Batal</button>' : ""}</div>
      </form>
    </section>
    <section class="table-panel">
      <div class="table-heading"><h2>Berita terbit</h2><span>${records.length} artikel</span></div>
      <div class="table-scroll">${tableMarkup()}</div>
    </section>`;
}

function tableMarkup() {
  if (!records.length) return '<div class="empty-state">Belum ada artikel.</div>';
  return `<table class="article-table"><thead><tr><th>Judul</th><th>Kategori</th><th>Tanggal</th><th>Aksi</th></tr></thead><tbody>${records.map((article) => `
    <tr><td>${adminEscape(article.title)}</td><td><span class="category-tag">${adminEscape(article.category)}</span></td><td>${adminDateFormatter.format(new Date(`${article.date}T00:00:00`))}</td><td><div class="table-actions"><button class="button button-secondary" data-edit="${adminEscape(article.id)}">Edit</button><button class="button button-danger" data-delete="${adminEscape(article.id)}">Hapus</button></div></td></tr>`).join("")}</tbody></table>`;
}

async function loadDashboard(article = null) {
  const { articles } = await fetchGitHubFile();
  articles.sort((a, b) => b.date.localeCompare(a.date));
  records = articles;
  document.querySelector("#admin-root").innerHTML = formMarkup(article || {});
  bindDashboard(article);
}

function generateSlugId(title) {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 45);
  return `${slug || "berita"}-${Date.now().toString(36)}`;
}

function bindDashboard(article) {
  document.querySelector("#new-article").addEventListener("click", () => loadDashboard());
  document.querySelector("#logout").addEventListener("click", () => {
    ghToken = "";
    localStorage.removeItem("enda-gh-token");
    renderLogin();
  });

  document.querySelector("#article-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const saveBtn = document.querySelector("#save-btn");
    saveBtn.disabled = true;
    saveBtn.textContent = "Menyimpan ke GitHub...";

    const form = new FormData(event.currentTarget);
    const payload = {
      title: String(form.get("title") || "").trim(),
      category: String(form.get("category") || "").trim(),
      author: String(form.get("author") || "").trim(),
      date: String(form.get("date") || "").trim(),
      image: String(form.get("image") || "").trim(),
      instagram: String(form.get("instagram") || "").trim(),
      content: String(form.get("content") || "").trim(),
    };

    try {
      const updatedList = [...records];
      if (article && article.id) {
        const idx = updatedList.findIndex((item) => item.id === article.id);
        if (idx >= 0) updatedList[idx] = { ...updatedList[idx], ...payload };
        await saveToGitHub(updatedList, `Update berita: ${payload.title}`);
      } else {
        const newArticle = { id: generateSlugId(payload.title), ...payload };
        updatedList.unshift(newArticle);
        await saveToGitHub(updatedList, `Tambah berita: ${payload.title}`);
      }
      await loadDashboard();
      showNotice(article ? "Perubahan berita berhasil disimpan ke GitHub." : "Berita berhasil diterbitkan ke GitHub.", "success");
    } catch (error) {
      saveBtn.disabled = false;
      saveBtn.textContent = article ? "Simpan perubahan ke GitHub" : "Terbitkan berita ke GitHub";
      showNotice(error.message);
    }
  });

  const cancel = document.querySelector("#cancel-edit");
  if (cancel) cancel.addEventListener("click", () => loadDashboard());

  document.querySelectorAll("[data-edit]").forEach((button) => {
    button.addEventListener("click", () => {
      const selected = records.find((item) => item.id === button.dataset.edit);
      if (!selected) return;
      loadDashboard(selected).then(() => document.querySelector("#editor-panel").scrollIntoView({ behavior: "smooth" }));
    });
  });

  document.querySelectorAll("[data-delete]").forEach((button) => {
    button.addEventListener("click", async () => {
      const selected = records.find((item) => item.id === button.dataset.delete);
      if (!selected || !window.confirm(`Hapus berita "${selected.title}" dari GitHub?`)) return;
      try {
        const updatedList = records.filter((item) => item.id !== selected.id);
        await saveToGitHub(updatedList, `Hapus berita: ${selected.title}`);
        await loadDashboard();
        showNotice("Berita berhasil dihapus dari GitHub.", "success");
      } catch (error) {
        showNotice(error.message);
      }
    });
  });
}

if (ghToken) {
  loadDashboard().catch(() => renderLogin());
} else {
  renderLogin();
}
