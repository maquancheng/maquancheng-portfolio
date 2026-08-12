const form = document.querySelector('#uploadForm');
const input = document.querySelector('#files');
const drop = document.querySelector('#dropZone');
const summary = document.querySelector('#fileSummary');
const progress = document.querySelector('#progress');
const list = document.querySelector('#projectList');
const dialog = document.querySelector('#shareDialog');

const showFiles = () => {
  const files = [...input.files];
  summary.textContent = files.length ? `已选择 ${files.length} 个文件 · ${files.map(f => f.name).slice(0, 3).join('、')}${files.length > 3 ? '…' : ''}` : '支持图片、视频、PDF 和常用附件';
};
input.addEventListener('change', showFiles);
['dragenter','dragover'].forEach(name => drop.addEventListener(name, e => { e.preventDefault(); drop.classList.add('drag'); }));
['dragleave','drop'].forEach(name => drop.addEventListener(name, e => { e.preventDefault(); drop.classList.remove('drag'); }));
drop.addEventListener('drop', e => { input.files = e.dataTransfer.files; showFiles(); });

form.addEventListener('submit', async e => {
  e.preventDefault();
  if (!input.files.length) return progress.textContent = '请先选择素材文件。';
  const button = form.querySelector('.publish'); button.disabled = true; progress.textContent = '正在上传和整理素材…';
  try {
    const response = await fetch('/api/projects', { method: 'POST', body: new FormData(form) });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || '发布失败');
    form.reset(); showFiles(); progress.textContent = `“${data.title}”已发布，访客页已同步。`; await loadProjects();
  } catch (error) { progress.textContent = error.message; }
  finally { button.disabled = false; }
});

async function loadProjects() {
  const data = await fetch('/api/portfolio').then(r => r.json());
  if (!data.projects.length) { list.innerHTML = '<div class="empty">还没有上传项目。上传第一批素材后，它会出现在这里。</div>'; return; }
  list.innerHTML = data.projects.map(p => `<article class="admin-project"><img class="thumb" src="${p.assets.find(a=>a.kind==='image')?.url || iconFor(p.assets[0]?.kind)}" alt=""><div><h3>${escapeHtml(p.title)}</h3><p>${escapeHtml(p.category)} · ${p.assets.length} 个素材 · ${escapeHtml(p.year)}</p></div><button data-delete="${p.id}">删除</button></article>`).join('');
}
const iconFor = kind => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="100" height="80"><rect width="100" height="80" fill="#7767ee"/><text x="50" y="45" text-anchor="middle" fill="white" font-size="13">${kind || 'FILE'}</text></svg>`)}`;
const escapeHtml = value => String(value || '').replace(/[&<>'"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]));
list.addEventListener('click', async e => {
  const id = e.target.dataset.delete; if (!id || !confirm('确定删除这个项目及其全部素材吗？')) return;
  await fetch(`/api/projects/${id}`, { method: 'DELETE' }); loadProjects();
});

document.querySelector('#shareButton').onclick = () => { const url = `${location.origin}/`; document.querySelector('#shareUrl').value = url; document.querySelector('#qr').src = `/api/qr?url=${encodeURIComponent(url)}`; dialog.showModal(); };
dialog.querySelector('.close').onclick = () => dialog.close();
document.querySelector('#copyUrl').onclick = async () => { await navigator.clipboard.writeText(document.querySelector('#shareUrl').value); document.querySelector('#copyUrl').textContent = '已复制'; };
loadProjects();
