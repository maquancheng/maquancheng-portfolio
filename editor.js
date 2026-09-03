const frame = document.querySelector('#portfolioFrame');
const stage = document.querySelector('#stage');
const controls = document.querySelector('#textControls');
const empty = document.querySelector('#emptySelection');
const selectionName = document.querySelector('#selectionName');
const statusText = document.querySelector('#saveStatus');
const statusBar = document.querySelector('.stage-note');
const textValue = document.querySelector('#textValue');
const textHint = document.querySelector('#textHint');
const fontFamily = document.querySelector('#fontFamily');
const fontSize = document.querySelector('#fontSize');
const fontSizeRange = document.querySelector('#fontSizeRange');
const fontWeight = document.querySelector('#fontWeight');
const textColor = document.querySelector('#textColor');
const colorValue = document.querySelector('#colorValue');
const letterSpacing = document.querySelector('#letterSpacing');
const lineHeight = document.querySelector('#lineHeight');
const italicButton = document.querySelector('#italicButton');
const underlineButton = document.querySelector('#underlineButton');
const publishButton = document.querySelector('#publishSettings');
const saveToast = document.querySelector('#saveToast');

let settings = { elements: {} };
let selected = null;
let originals = new Map();
let dirty = false;
let toastTimer;

const setStatus = (message, state = '') => {
  statusText.textContent = message;
  statusBar.className = `stage-note ${state}`.trim();
};
const showToast = (message, state) => {
  window.clearTimeout(toastTimer);
  saveToast.textContent = message;
  saveToast.className = `save-toast ${state}`.trim();
  saveToast.hidden = false;
  toastTimer = window.setTimeout(() => { saveToast.hidden = true; }, state === 'error' ? 8000 : 4000);
};
const rgbToHex = (color) => {
  const parts = color.match(/\d+/g);
  if (!parts || parts.length < 3) return '#171714';
  return `#${parts.slice(0, 3).map((part) => Number(part).toString(16).padStart(2, '0')).join('')}`;
};
const cleanFontName = (value) => value.split(',')[0].replace(/["']/g, '').trim();
const selectedItem = () => {
  if (!selected) return null;
  const id = selected.dataset.editId;
  settings.elements[id] ||= { style: {} };
  settings.elements[id].style ||= {};
  return settings.elements[id];
};
const markDirty = () => {
  dirty = true;
  localStorage.setItem('portfolio-editor-draft', JSON.stringify(settings));
  setStatus('有尚未发布的修改', 'dirty');
};

async function loadSettings() {
  const response = await fetch('/api/site-settings');
  if (!response.ok) throw new Error('无法读取编辑配置');
  settings = await response.json();
  settings.elements ||= {};
  const draft = localStorage.getItem('portfolio-editor-draft');
  if (draft) {
    try {
      const parsed = JSON.parse(draft);
      if (parsed?.elements && confirm('检测到上次未发布的本地草稿，是否恢复？')) {
        settings = parsed;
        dirty = true;
        setStatus('已恢复未发布草稿', 'dirty');
      }
    } catch { localStorage.removeItem('portfolio-editor-draft'); }
  }
}

function setupFrame() {
  const doc = frame.contentDocument;
  if (!doc) return;
  originals = new Map();
  const style = doc.createElement('style');
  style.textContent = '[data-edit-id]{cursor:text;transition:outline .12s,box-shadow .12s}[data-edit-id]:hover{outline:2px dashed #6255d9;outline-offset:4px}[data-edit-id].editor-selected{outline:3px solid #6255d9!important;outline-offset:5px;box-shadow:0 0 0 7px rgba(98,85,217,.12)}';
  doc.head.appendChild(style);
  doc.querySelectorAll('[data-edit-id]').forEach((element) => {
    originals.set(element.dataset.editId, { html: element.innerHTML, style: element.getAttribute('style') });
  });
  doc.addEventListener('click', (event) => {
    const target = event.target.closest('[data-edit-id]');
    if (!target) {
      if (event.target.closest('a,button')) event.preventDefault();
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    selectElement(target);
  }, true);
  applyAllToFrame();
}

function applyStyle(element, style = {}) {
  if (style.fontSize) element.style.fontSize = `${style.fontSize}px`;
  if (style.fontFamily && style.fontFamily !== 'inherit') element.style.fontFamily = style.fontFamily;
  if (style.fontWeight) element.style.fontWeight = style.fontWeight;
  if (style.color) element.style.color = style.color;
  if (style.textAlign) element.style.textAlign = style.textAlign;
  if (style.fontStyle) element.style.fontStyle = style.fontStyle;
  if (style.textDecoration) element.style.textDecoration = style.textDecoration;
  if (style.letterSpacing !== undefined) element.style.letterSpacing = `${style.letterSpacing}px`;
  if (style.lineHeight !== undefined) element.style.lineHeight = style.lineHeight;
}
function applyAllToFrame() {
  const doc = frame.contentDocument;
  if (!doc) return;
  Object.entries(settings.elements || {}).forEach(([id, item]) => {
    const element = doc.querySelector(`[data-edit-id="${id}"]`);
    if (!element) return;
    if (typeof item.text === 'string' && !element.children.length) element.textContent = item.text;
    applyStyle(element, item.style);
  });
}

function selectElement(element) {
  selected?.classList.remove('editor-selected');
  selected = element;
  selected.classList.add('editor-selected');
  controls.hidden = false;
  empty.hidden = true;
  const label = element.textContent.trim().replace(/\s+/g, ' ').slice(0, 34) || element.tagName;
  selectionName.textContent = label;
  const computed = frame.contentWindow.getComputedStyle(element);
  const item = settings.elements[element.dataset.editId] || {};
  const canEditText = !element.children.length;
  textValue.disabled = !canEditText;
  textValue.value = canEditText ? (item.text ?? element.textContent.trim()) : element.textContent.trim();
  textHint.textContent = canEditText ? '修改后会立即显示在左侧预览中' : '该标题包含特殊排版，只调整样式以保留设计效果';
  const currentFont = item.style?.fontFamily || cleanFontName(computed.fontFamily);
  fontFamily.value = [...fontFamily.options].some((option) => option.value === currentFont) ? currentFont : 'inherit';
  fontSize.value = Math.round(parseFloat(item.style?.fontSize || computed.fontSize));
  fontSizeRange.value = fontSize.value;
  fontWeight.value = item.style?.fontWeight || (['400','500','600','700','800','900'].includes(computed.fontWeight) ? computed.fontWeight : '400');
  textColor.value = item.style?.color || rgbToHex(computed.color);
  colorValue.textContent = textColor.value.toUpperCase();
  letterSpacing.value = item.style?.letterSpacing ?? (computed.letterSpacing === 'normal' ? 0 : parseFloat(computed.letterSpacing));
  lineHeight.value = item.style?.lineHeight ?? (computed.lineHeight === 'normal' ? 1.2 : (parseFloat(computed.lineHeight) / parseFloat(computed.fontSize)).toFixed(2));
  italicButton.classList.toggle('active', (item.style?.fontStyle || computed.fontStyle) === 'italic');
  underlineButton.classList.toggle('active', (item.style?.textDecoration || computed.textDecorationLine).includes('underline'));
  document.querySelectorAll('[data-align]').forEach((button) => button.classList.toggle('active', button.dataset.align === (item.style?.textAlign || computed.textAlign)));
}

function updateStyle() {
  const item = selectedItem();
  if (!item) return;
  item.style = {
    fontFamily: fontFamily.value,
    fontSize: Number(fontSize.value),
    fontWeight: fontWeight.value,
    color: textColor.value,
    textAlign: document.querySelector('[data-align].active')?.dataset.align || 'left',
    fontStyle: italicButton.classList.contains('active') ? 'italic' : 'normal',
    textDecoration: underlineButton.classList.contains('active') ? 'underline' : 'none',
    letterSpacing: Number(letterSpacing.value),
    lineHeight: Number(lineHeight.value)
  };
  const original = originals.get(selected.dataset.editId);
  selected.setAttribute('style', original?.style || '');
  applyStyle(selected, item.style);
  markDirty();
}

textValue.addEventListener('input', () => {
  if (!selected || selected.children.length) return;
  selectedItem().text = textValue.value;
  selected.textContent = textValue.value;
  selected.classList.add('editor-selected');
  markDirty();
});
fontSize.addEventListener('input', () => { fontSizeRange.value = fontSize.value; updateStyle(); });
fontSizeRange.addEventListener('input', () => { fontSize.value = fontSizeRange.value; updateStyle(); });
[fontFamily, fontWeight, textColor, letterSpacing, lineHeight].forEach((input) => input.addEventListener('input', () => {
  if (input === textColor) colorValue.textContent = textColor.value.toUpperCase();
  updateStyle();
}));
italicButton.addEventListener('click', () => { italicButton.classList.toggle('active'); updateStyle(); });
underlineButton.addEventListener('click', () => { underlineButton.classList.toggle('active'); updateStyle(); });
document.querySelectorAll('[data-align]').forEach((button) => button.addEventListener('click', () => {
  document.querySelectorAll('[data-align]').forEach((item) => item.classList.remove('active'));
  button.classList.add('active');
  updateStyle();
}));

document.querySelectorAll('[data-view]').forEach((button) => button.addEventListener('click', () => {
  document.querySelectorAll('[data-view]').forEach((item) => item.classList.remove('active'));
  button.classList.add('active');
  stage.classList.toggle('mobile', button.dataset.view === 'mobile');
}));

document.querySelector('#resetSelected').addEventListener('click', () => {
  if (!selected) return;
  const id = selected.dataset.editId;
  const original = originals.get(id);
  if (original) {
    selected.innerHTML = original.html;
    if (original.style === null) selected.removeAttribute('style'); else selected.setAttribute('style', original.style);
  }
  delete settings.elements[id];
  markDirty();
  selectElement(selected);
});
document.querySelector('#resetAll').addEventListener('click', () => {
  if (!confirm('确定恢复全部默认文字和样式吗？')) return;
  settings = { elements: {} };
  markDirty();
  frame.src = `/?editor=${Date.now()}`;
  selected = null;
  controls.hidden = true;
  empty.hidden = false;
  selectionName.textContent = '尚未选择';
});

publishButton.addEventListener('click', async () => {
  if (publishButton.disabled) return;
  publishButton.disabled = true;
  publishButton.textContent = '正在保存…';
  setStatus('正在保存并发布…');
  try {
    const response = await fetch('/api/site-settings', {
      method: 'PUT',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(settings)
    });
    if (response.status === 401) throw new Error('登录已失效，请关闭此页面后重新打开编辑器并登录');
    if (response.status === 503) throw new Error('管理员密码尚未正确配置，请检查 Render 环境变量');
    if (!response.ok) throw new Error((await response.text()) || `服务器返回 ${response.status}`);
    settings = await response.json();
    dirty = false;
    localStorage.removeItem('portfolio-editor-draft');
    setStatus('已保存，访客页面现在可以看到修改', 'saved');
    showToast('保存成功，公开作品集已更新。', 'saved');
  } catch (error) {
    setStatus(`保存失败：${error.message}`, 'error');
    showToast(`保存失败：${error.message}`, 'error');
  } finally {
    publishButton.disabled = false;
    publishButton.textContent = '保存并发布';
  }
});
document.querySelector('#exportSettings').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(settings, null, 2)], { type: 'application/json' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `portfolio-style-backup-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  URL.revokeObjectURL(link.href);
});
document.querySelector('#importSettings').addEventListener('change', async (event) => {
  const file = event.target.files[0];
  if (!file) return;
  try {
    const parsed = JSON.parse(await file.text());
    if (!parsed?.elements || typeof parsed.elements !== 'object') throw new Error('配置文件格式不正确');
    settings = parsed;
    markDirty();
    frame.src = `/?editor=${Date.now()}`;
  } catch (error) { setStatus(`导入失败：${error.message}`, 'error'); }
  event.target.value = '';
});

frame.addEventListener('load', () => window.setTimeout(setupFrame, 250));
loadSettings().then(() => {
  frame.src = `/?editor=${Date.now()}`;
  if (!dirty) setStatus('点击预览中的文字开始编辑');
}).catch((error) => setStatus(error.message, 'error'));

window.addEventListener('beforeunload', (event) => {
  if (!dirty) return;
  event.preventDefault();
  event.returnValue = '';
});
