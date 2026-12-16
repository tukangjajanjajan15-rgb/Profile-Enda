// ==========================================
// KONFIGURASI REPOSITORY GITHUB KAMU
// ==========================================
const GITHUB_CONFIG = {
  owner: "mintarsih-dev", // Ganti dengan username GitHub kamu
  repo: "portal-enda",        // Ganti dengan nama repo kamu
  path: "data/articles.json",
  branch: "main"
};

const dateFormatter = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "long",
  year: "numeric",
});
let articles = [];

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}

function formatDate(value) {
  return dateFormatter.format(new Date(`${value}T00:00:00`));
}

function renderArticle(article) {
  const paragraphs = article.content.split(/\n\s*\n/).map((paragraph) =>
    `<p>${escapeHtml(paragraph).replace(/\n/g, "<br>")}</p>`).join("");
  document.querySelector("#feature-article").innerHTML = `
    <div class="article-category">${escapeHtml(article.category)}</div>
    <h1 class="article-title">${escapeHtml(article.title)}</h1>
    <div class="article-meta">
      <span class="meta-avatar">E</span>
      <strong>${escapeHtml(article.author)}</strong>
      <span class="meta-separator">•</span>
      <time datetime="${escapeHtml(article.date)}">${formatDate(article.date)}</time>
    </div>
    <div class="hero-image-wrap"><img class="hero-image" src="${escapeHtml(article.image)}" alt="${escapeHtml(article.title)}"></div>
    <div class="article-body">${paragraphs}</div>
    <div class="article-footer"><span>${escapeHtml(article.category)} · Karawang</span><a class="share-link" href="https://wa.me/?text=${encodeURIComponent(article.title)}%20${encodeURIComponent(location.href)}" target="_blank" rel="noreferrer">Bagikan ↗</a></div>`;
  const instagramCard = document.querySelector("#instagram-card");
  let embedUrl = "";
  if (article.instagram) {
    try {
      const postUrl = new URL(article.instagram);
      const isInstagram = postUrl.hostname === "instagram.com" || postUrl.hostname === "www.instagram.com";
      const match = isInstagram &&
        postUrl.pathname.match(/^\/(p|reel|tv)\/([^/]+)/);
      if (match) embedUrl = `https://www.instagram.com/${match[1]}/${match[2]}/embed`;
    } catch {
      embedUrl = "";
    }
  }
  if (embedUrl) {
    instagramCard.outerHTML = `<div class="instagram-embed" id="instagram-card"><iframe src="${escapeHtml(embedUrl)}" title="Unggahan Instagram terkait" loading="lazy" allowtransparency="true" allowfullscreen></iframe><a class="instagram-embed-link" href="${escapeHtml(article.instagram)}" target="_blank" rel="noreferrer">Buka di Instagram ↗</a></div>`;
  } else {
    instagramCard.outerHTML = `<a class="instagram-placeholder" id="instagram-card" href="${article.instagram ? escapeHtml(article.instagram) : "https://instagram.com/enda1672"}" target="_blank" rel="noreferrer"><span class="ig-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><rect x="3.5" y="3.5" width="17" height="17" rx="5"></rect><circle cx="12" cy="12" r="4"></circle><circle class="ig-flash" cx="17.6" cy="6.5" r="1"></circle></svg></span><span><strong>Instagram</strong><small>${article.instagram ? "Lihat unggahan kegiatan" : "@enda1672"}</small></span><span class="ig-arrow" aria-hidden="true">↗</span></a>`;
  }
}

function renderLatest() {
  const latest = document.querySelector("#latest-list");
  if (!articles.length) {
    latest.innerHTML = '<div class="empty-state">Belum ada berita untuk ditampilkan.</div>';
    return;
  }
  latest.innerHTML = articles.map((article, index) => `
    <a class="latest-item" href="#berita-${encodeURIComponent(article.id)}" data-index="${index}">
      <img class="latest-thumb" src="${escapeHtml(article.image)}" alt="" loading="lazy">
      <span class="latest-copy"><span class="latest-title">${escapeHtml(article.title)}</span><time class="latest-date" datetime="${escapeHtml(article.date)}">${formatDate(article.date)}</time></span>
    </a>`).join("");
  latest.querySelectorAll(".latest-item").forEach((item) => {
    item.addEventListener("click", (event) => {
      event.preventDefault();
      const article = articles[Number(item.dataset.index)];
      renderArticle(article);
      history.replaceState(null, "", `#berita-${encodeURIComponent(article.id)}`);
      if (window.innerWidth <= 650) {
        document.querySelector("#feature-article").scrollIntoView({ behavior: "smooth" });
      }
    });
  });
}

async function loadArticlesData() {
  // 1. Coba ambil langsung dari GitHub API (selalu real-time tanpa cache CDN)
  if (GITHUB_CONFIG.owner !== "USERNAME_GITHUB_KAMU") {
    const apiUrl = `https://api.github.com/repos/${GITHUB_CONFIG.owner}/${GITHUB_CONFIG.repo}/contents/${GITHUB_CONFIG.path}?ref=${GITHUB_CONFIG.branch}&t=${Date.now()}`;
    const res = await fetch(apiUrl, {
      headers: { Accept: "application/vnd.github.v3+json" }
    });
    if (res.ok) {
      const data = await res.json();
      const decoded = decodeURIComponent(escape(atob(data.content)));
      return JSON.parse(decoded);
    }
  }

  // 2. Fallback: ambil langsung dari file lokal ./data/articles.json
  const localRes = await fetch(`./data/articles.json?t=${Date.now()}`);
  if (!localRes.ok) throw new Error("Gagal memuat data berita.");
  return await localRes.json();
}

async function initialize() {
  document.querySelector("#today-date").textContent = dateFormatter.format(new Date()).toUpperCase();
  document.querySelector("#year").textContent = new Date().getFullYear();
  document.querySelector(".menu-toggle").addEventListener("click", (event) => {
    const menu = document.querySelector(".main-nav");
    const isOpen = menu.classList.toggle("open");
    event.currentTarget.setAttribute("aria-expanded", String(isOpen));
  });
  document.querySelectorAll(".main-nav [data-category]").forEach((link) => {
    link.addEventListener("click", (event) => {
      const filtered = articles.filter((article) => article.category === link.dataset.category);
      if (!filtered.length) return;
      event.preventDefault();
      renderArticle(filtered[0]);
      document.querySelector(".main-nav").classList.remove("open");
      document.querySelector(".menu-toggle").setAttribute("aria-expanded", "false");
      history.replaceState(null, "", `#${link.dataset.category.toLowerCase()}`);
      if (window.innerWidth <= 650) document.querySelector("#feature-article").scrollIntoView({ behavior: "smooth" });
    });
  });
  try {
    articles = await loadArticlesData();
    articles.sort((a, b) => b.date.localeCompare(a.date));
    renderLatest();
    if (articles.length) renderArticle(articles[0]);
    else document.querySelector("#feature-article").innerHTML = '<div class="empty-state">Belum ada berita. Silakan kembali lagi nanti.</div>';
  } catch (error) {
    document.querySelector("#feature-article").innerHTML = `<div class="empty-state">${escapeHtml(error.message)}</div>`;
    document.querySelector("#latest-list").innerHTML = '<div class="empty-state">Berita tidak dapat dimuat.</div>';
  }
}

initialize();
