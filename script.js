const observer = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (entry.isIntersecting) {
      entry.target.classList.add('visible');
      observer.unobserve(entry.target);
    }
  });
}, { threshold: 0.12 });

document.querySelectorAll('.reveal').forEach((el) => observer.observe(el));

const toast = document.querySelector('.toast');
document.querySelectorAll('a[href="#case-placeholder"], .placeholder-link').forEach((link) => {
  link.addEventListener('click', (event) => {
    event.preventDefault();
    if (!toast) return;
    toast.classList.add('show');
    window.clearTimeout(window.portfolioToastTimer);
window.portfolioToastTimer = window.setTimeout(() => toast.classList.remove('show'), 2800);
  });
});

const escapeHtml = (value) => String(value || '').replace(/[&<>'"]/g, (c) => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', "'":'&#39;', '"':'&quot;' }[c]));

const editableSelector = 'main h1, main h2, main h3, main p, main time, main .results strong, main .results span, footer span';
function prepareEditableElements() {
  document.querySelectorAll(editableSelector).forEach((element, index) => {
    element.dataset.editId = `edit-${index}`;
  });
}
function applySiteSettings(settings) {
  Object.entries(settings?.elements || {}).forEach(([id, item]) => {
    const element = document.querySelector(`[data-edit-id="${id}"]`);
    if (!element) return;
    if (typeof item.text === 'string' && !element.children.length) element.textContent = item.text;
    const style = item.style || {};
    if (style.fontSize) element.style.fontSize = `${style.fontSize}px`;
    if (style.fontFamily && style.fontFamily !== 'inherit') element.style.fontFamily = style.fontFamily;
    if (style.fontWeight) element.style.fontWeight = style.fontWeight;
    if (style.color) element.style.color = style.color;
    if (style.textAlign) element.style.textAlign = style.textAlign;
    if (style.fontStyle) element.style.fontStyle = style.fontStyle;
    if (style.textDecoration) element.style.textDecoration = style.textDecoration;
    if (style.letterSpacing !== undefined) element.style.letterSpacing = `${style.letterSpacing}px`;
    if (style.lineHeight !== undefined) element.style.lineHeight = style.lineHeight;
  });
}

async function loadUploadedProjects() {
  try {
    const data = await fetch('/api/portfolio').then((response) => {
      if (!response.ok) throw new Error('API unavailable');
      return response.json();
    });
    prepareEditableElements();
    if (!new URLSearchParams(location.search).has('editor')) applySiteSettings(data.siteSettings);
    if (!data.projects?.length) return;
    const container = document.querySelector('#dynamicProjects');
    if (!container) return;
    container.hidden = false;
    document.querySelector('#sampleProjects').hidden = true;
    container.innerHTML = data.projects.map((project, index) => `
      <article class="uploaded-project reveal visible">
        <div class="uploaded-head"><span class="project-index">${String(index + 1).padStart(2, '0')}</span><div><div class="tags"><span>${escapeHtml(project.category)}</span><span>${escapeHtml(project.year)}</span></div><h3>${escapeHtml(project.title)}</h3><p>${escapeHtml(project.summary)}</p><small>${escapeHtml(project.role)}</small></div></div>
        <div class="asset-gallery">${project.assets.map(renderAsset).join('')}</div>
      </article>`).join('');
  } catch (_) { /* 双击静态预览时保留示例项目 */ }
}

prepareEditableElements();

function renderAsset(asset) {
  const name = escapeHtml(asset.name);
  if (asset.kind === 'image') return `<figure><img src="${asset.url}" alt="${name}" loading="lazy"><figcaption>${name}</figcaption></figure>`;
  if (asset.kind === 'video') return `<figure><video src="${asset.url}" controls preload="metadata"></video><figcaption>${name}</figcaption></figure>`;
  if (asset.kind === 'pdf') return `<a class="file-asset" href="${asset.url}" target="_blank"><b>PDF</b><span>${name}</span><small>打开文档 ↗</small></a>`;
  return `<a class="file-asset" href="${asset.url}" download><b>FILE</b><span>${name}</span><small>下载附件 ↓</small></a>`;
}

const shareDialog = document.querySelector('#publicShareDialog');
document.querySelector('#sharePortfolio').addEventListener('click', () => {
  const url = location.protocol === 'file:' ? '请先启动服务器或部署网站' : `${location.origin}/`;
  document.querySelector('#publicUrl').value = url;
  document.querySelector('#publicQr').src = location.protocol === 'file:' ? '' : `/api/qr?url=${encodeURIComponent(url)}`;
  shareDialog.showModal();
});
shareDialog.querySelector('.dialog-close').addEventListener('click', () => shareDialog.close());
document.querySelector('#copyPublicUrl').addEventListener('click', async (event) => {
  await navigator.clipboard.writeText(document.querySelector('#publicUrl').value);
  event.currentTarget.textContent = '已复制';
});

loadUploadedProjects();
