const categories = ["Media", "Parlemen", "Sosialisasi", "Kepartaian"];
const adminDateFormatter = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

let sessionKey = sessionStorage.getItem("enda-session-key") || "";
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

async function callApi(method, body = null) {
  const options = {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(sessionKey ? { Authorization: `Bearer ${sessionKey}` } : {}),
    },
  };
  if (body) options.body = JSON.stringify(body);

  const response = await fetch("/api/articles", options);
  const data = await response.json();

  if (!response.ok) {
    if (response.status === 401 && sessionKey) {
      sessionKey = "";
      sessionStorage.removeItem("enda-session-key");
      renderLogin("Sesi berakhir. Silakan login kembali.");
    }
    throw new Error(data.error || "Permintaan gagal.");
  }
  return data;
}

function renderLogin(message = "") {
  document.querySelector("#admin-root").innerHTML = `
    <section class="login-panel">
      <div class="section-kicker">AKSES TERBATAS</div>
      <h1>Selamat datang.</h1>
      <p class="admin-subtitle">Masuk untuk mengelola berita dan publikasi kegiatan.</p>
      <div id="notice" class="notice error" ${message ? "" : "hidden"}>${adminEscape(message)}</div>
      <form id="login-form">
        <div class="field">
          <label for="username">USERNAME</label>
          <input id="username" name="username" autocomplete="username" required>
        </div>
        <div class="field" style="margin-top:15px">
          <label for="password">PASSWORD</label>
          <input id="password" name="password" type="password" autocomplete="current-password" required>
        </div>
        <button class="button button-primary" style="margin-top:19px;width:100%" type="submit">Masuk ke Dashboard</button>
      </form>
    </section>`;

  document.querySelector("#login-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      const res = await callApi("POST", {
        action: "login",
        username: form.get("username"),
        password: form.get("password"),
      });
      sessionKey = res.sessionKey;
      sessionStorage.setItem("enda-session-key", sessionKey);
      await loadDashboard();
    } catch (error) {
      showNotice(error.message);
    }
  });
}

function formMarkup(article = {}) {
  const categoryOptions = categories.map((category) =>
    `<option value="${category}" ${article.category === category ? "selected" : ""}>${category}</option>`).join("");
  return `
    <div class="dashboard-top"><div><h1>Kelola berita</h1><p class="admin-subtitle" style="margin:6px 0 0">Tulis dan kelola publikasi yang tampil di portal.</p></div><div class="dashboard-actions"><button class="button button-secondary" id="new-article" type="button">+ Berita baru</button><button class="button button-secondary" id="logout" type="button">Keluar</button></div></div>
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
        <div class="button-row"><button class="button button-primary" id="save-btn" type="submit">${article.id ? "Simpan perubahan" : "Terbitkan berita"}</button>${article.id ? '<button class="button button-secondary" id="cancel-edit" type="button">Batal</button>' : ""}</div>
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
  records = await callApi("GET");
  records.sort((a, b) => b.date.localeCompare(a.date));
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
    sessionKey = "";
    sessionStorage.removeItem("enda-session-key");
    renderLogin();
  });

  document.querySelector("#article-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const saveBtn = document.querySelector("#save-btn");
    saveBtn.disabled = true;
    saveBtn.textContent = "Menyimpan...";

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
      if (article && article.id) {
        await callApi("PUT", { updatedArticle: { id: article.id, ...payload } });
      } else {
        await callApi("POST", { newArticle: { id: generateSlugId(payload.title), ...payload } });
      }
      await loadDashboard();
      showNotice(article ? "Perubahan berita berhasil disimpan." : "Berita berhasil diterbitkan.", "success");
    } catch (error) {
      saveBtn.disabled = false;
      saveBtn.textContent = article ? "Simpan perubahan" : "Terbitkan berita";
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
      if (!selected || !window.confirm(`Hapus berita "${selected.title}"?`)) return;
      try {
        await callApi("DELETE", { id: selected.id, title: selected.title });
        await loadDashboard();
        showNotice("Berita berhasil dihapus.", "success");
      } catch (error) {
        showNotice(error.message);
      }
    });
  });
}

if (sessionKey) {
  loadDashboard().catch(() => renderLogin());
} else {
  renderLogin();
}
