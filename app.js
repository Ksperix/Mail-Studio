(() => {
  const STATE_KEY = 'mailStudioState_v1';
  const GAS_KEY = 'mailStudioGas_v2';
  const PIN_SESSION_KEY = 'mailStudioPin_v1';
  const CUSTOM_TEMPLATES_KEY = 'mailStudioCustomTemplates_v1';

  const BUILTIN_LABELS = {
    angel_update: 'Aktualizacja / Karta',
    holiday_plan: 'Plan / Newsletter',
    minimal: 'Minimalistyczny',
  };

  const { BLOCK_TYPES, clone, uid, renderEmailHtml, renderPlainText } = window.EmailBlocks;

  let docState = loadState();
  let gasConfig = loadGasConfig();
  let customTemplates = loadCustomTemplates();
  let selectedBlockId = docState.blocks[0]?.id || null;
  let rightTab = 'block';
  let cachedSignatureHtml = '';
  let cachedSenderEmail = '';

  let previewFrameReady = false;
  let pendingPreviewHtml = null;
  let lastSrcdocHtml = null;
  let queueRequestId = 0;

  const el = {
    templateSelect: document.getElementById('templateSelect'),
    newFromTemplateBtn: document.getElementById('newFromTemplateBtn'),
    openTemplatesBtn: document.getElementById('openTemplatesBtn'),
    previewDesktopBtn: document.getElementById('previewDesktopBtn'),
    previewMobileBtn: document.getElementById('previewMobileBtn'),
    toggleSignaturePreview: document.getElementById('toggleSignaturePreview'),
    copyVisualBtn: document.getElementById('copyVisualBtn'),
    copyHtmlBtn: document.getElementById('copyHtmlBtn'),
    showHtmlBtn: document.getElementById('showHtmlBtn'),
    downloadHtmlBtn: document.getElementById('downloadHtmlBtn'),
    openSettingsBtn: document.getElementById('openSettingsBtn'),
    openSendModalBtn: document.getElementById('openSendModalBtn'),
    gasStatusDot: document.getElementById('gasStatusDot'),
    blockList: document.getElementById('blockList'),
    blockCount: document.getElementById('blockCount'),
    addBlockTrigger: document.getElementById('addBlockTrigger'),
    addBlockPopover: document.getElementById('addBlockPopover'),
    exportJsonBtn: document.getElementById('exportJsonBtn'),
    importJsonInput: document.getElementById('importJsonInput'),
    metaSubject: document.getElementById('metaSubject'),
    metaPreheader: document.getElementById('metaPreheader'),
    previewShell: document.getElementById('previewShell'),
    previewFrame: document.getElementById('previewFrame'),
    tabBlockBtn: document.getElementById('tabBlockBtn'),
    tabGlobalBtn: document.getElementById('tabGlobalBtn'),
    inspectorBody: document.getElementById('inspectorBody'),
    // Templates modal
    newTemplateNameInput: document.getElementById('newTemplateNameInput'),
    saveNewTemplateBtn: document.getElementById('saveNewTemplateBtn'),
    customTemplatesList: document.getElementById('customTemplatesList'),
    exportTemplatesBtn: document.getElementById('exportTemplatesBtn'),
    importTemplatesInput: document.getElementById('importTemplatesInput'),
    // GAS settings modal
    gasPinInput: document.getElementById('gasPinInput'),
    gasRememberPinInput: document.getElementById('gasRememberPinInput'),
    gasSenderNameInput: document.getElementById('gasSenderNameInput'),
    gasFromAliasInput: document.getElementById('gasFromAliasInput'),
    testGasBtn: document.getElementById('testGasBtn'),
    saveGasBtn: document.getElementById('saveGasBtn'),
    gasTestResult: document.getElementById('gasTestResult'),
    // Send / Schedule modal
    sendTabComposeBtn: document.getElementById('sendTabComposeBtn'),
    sendTabQueueBtn: document.getElementById('sendTabQueueBtn'),
    sendComposePane: document.getElementById('sendComposePane'),
    sendQueuePane: document.getElementById('sendQueuePane'),
    sendModalFooter: document.getElementById('sendModalFooter'),
    sendToInput: document.getElementById('sendToInput'),
    recipientSummary: document.getElementById('recipientSummary'),
    sendModeWrap: document.getElementById('sendModeWrap'),
    ccBccRow: document.getElementById('ccBccRow'),
    ccBccNotice: document.getElementById('ccBccNotice'),
    sendCcInput: document.getElementById('sendCcInput'),
    sendBccInput: document.getElementById('sendBccInput'),
    sendReplyToInput: document.getElementById('sendReplyToInput'),
    sendNameInput: document.getElementById('sendNameInput'),
    sendSubjectInput: document.getElementById('sendSubjectInput'),
    sendIncludeSigInput: document.getElementById('sendIncludeSigInput'),
    scheduleFields: document.getElementById('scheduleFields'),
    sendScheduleInput: document.getElementById('sendScheduleInput'),
    executeSendBtn: document.getElementById('executeSendBtn'),
    sendStatusBox: document.getElementById('sendStatusBox'),
    refreshQueueBtn: document.getElementById('refreshQueueBtn'),
    scheduledList: document.getElementById('scheduledList'),
    queueStatusBox: document.getElementById('queueStatusBox'),
    // HTML modal
    htmlOutputArea: document.getElementById('htmlOutputArea'),
    copyModalHtmlBtn: document.getElementById('copyModalHtmlBtn'),
    toastContainer: document.getElementById('toastContainer'),
  };

  function refreshIcons() {
    if (window.lucide && typeof window.lucide.createIcons === 'function') {
      window.lucide.createIcons();
    }
  }

  function makeLucideIcon(name) {
    const i = document.createElement('i');
    i.setAttribute('data-lucide', name);
    return i;
  }

  function ensureUniqueBlockIds(blocks) {
    const seen = new Set();
    return (Array.isArray(blocks) ? blocks : []).map((b) => {
      const next = clone(b);
      if (!next || typeof next !== 'object') return null;
      if (!next.id || seen.has(next.id)) {
        next.id = uid(next.type || 'blk');
      }
      seen.add(next.id);
      return next;
    }).filter(Boolean);
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STATE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.blocks) && parsed.theme) {
          parsed.blocks = ensureUniqueBlockIds(parsed.blocks);
          return parsed;
        }
      }
    } catch (_) {}
    const fallback = clone(window.EMAIL_TEMPLATES.angel_update);
    fallback.blocks = ensureUniqueBlockIds(fallback.blocks);
    return fallback;
  }

  function saveState() {
    try {
      localStorage.setItem(STATE_KEY, JSON.stringify(docState));
    } catch (_) {}
  }

  function loadCustomTemplates() {
    try {
      const raw = localStorage.getItem(CUSTOM_TEMPLATES_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (_) {}
    return [];
  }

  function saveCustomTemplates() {
    try {
      localStorage.setItem(CUSTOM_TEMPLATES_KEY, JSON.stringify(customTemplates));
    } catch (_) {}
  }

  function loadGasConfig() {
    let saved = {};
    try {
      const raw = localStorage.getItem(GAS_KEY);
      if (raw) saved = JSON.parse(raw) || {};
    } catch (_) {}

    let sessionPin = '';
    try {
      sessionPin = sessionStorage.getItem(PIN_SESSION_KEY) || '';
    } catch (_) {}

    const rememberPin = Boolean(saved.rememberPin);
    const pin = sessionPin || (rememberPin ? (saved.pin || '') : '');

    return {
      pin,
      rememberPin,
      senderName: saved.senderName || '',
      fromAlias: saved.fromAlias || '',
    };
  }

  function saveGasConfig() {
    try {
      if (gasConfig.pin) {
        sessionStorage.setItem(PIN_SESSION_KEY, gasConfig.pin);
      } else {
        sessionStorage.removeItem(PIN_SESSION_KEY);
      }
    } catch (_) {}

    const toStore = {
      rememberPin: Boolean(gasConfig.rememberPin),
      senderName: gasConfig.senderName || '',
      fromAlias: gasConfig.fromAlias || '',
    };
    if (gasConfig.rememberPin && gasConfig.pin) {
      toStore.pin = gasConfig.pin;
    }

    try {
      localStorage.setItem(GAS_KEY, JSON.stringify(toStore));
    } catch (_) {}
    updateGasIndicator();
  }

  function updateGasIndicator() {
    el.gasStatusDot?.classList.toggle('ok', Boolean(gasConfig.pin));
  }

  function syncMetaInputs() {
    if (el.metaSubject) el.metaSubject.value = docState.subject || '';
    if (el.metaPreheader) el.metaPreheader.value = docState.preheader || '';
  }

  function toast(message) {
    const node = document.createElement('div');
    node.className = 'toast';
    node.textContent = message;
    el.toastContainer.appendChild(node);
    setTimeout(() => node.remove(), 3000);
  }

  function setStatus(box, type, text) {
    if (!box) return;
    box.className = `status-box ${type}`;
    box.textContent = text;
  }

  function openModal(id) {
    document.getElementById(id)?.classList.remove('hidden');
    refreshIcons();
  }

  function closeModal(id) {
    document.getElementById(id)?.classList.add('hidden');
  }

  async function copyTextSafe(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch (_) {}
    }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-9999px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch (_) {
      return false;
    }
  }

  function downloadBlob(content, mimeType, filename) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function getSelectedBlock() {
    return docState.blocks.find((b) => b.id === selectedBlockId) || null;
  }

  function loadTemplateObject(tplObj, label = '') {
    if (!tplObj || !Array.isArray(tplObj.blocks) || !tplObj.theme) {
      toast('Nieprawidłowy format szablonu.');
      return;
    }
    const next = clone(tplObj);
    next.blocks = ensureUniqueBlockIds(next.blocks);
    docState = next;
    selectedBlockId = docState.blocks[0]?.id || null;
    syncMetaInputs();
    renderBlockList();
    renderInspector();
    updatePreviewAndPersist({ resetScroll: true });
    if (label) toast(`Załadowano szablon: ${label}`);
  }

  function populateTemplateSelect() {
    const prev = el.templateSelect.value;
    el.templateSelect.innerHTML = '';

    const gBuiltin = document.createElement('optgroup');
    gBuiltin.label = 'Wbudowane';
    for (const key of Object.keys(window.EMAIL_TEMPLATES)) {
      const opt = document.createElement('option');
      opt.value = `builtin:${key}`;
      opt.textContent = BUILTIN_LABELS[key] || key;
      gBuiltin.appendChild(opt);
    }
    el.templateSelect.appendChild(gBuiltin);

    if (customTemplates.length > 0) {
      const gCustom = document.createElement('optgroup');
      gCustom.label = 'Moje szablony';
      customTemplates.forEach((tpl) => {
        const opt = document.createElement('option');
        opt.value = `custom:${tpl.id}`;
        opt.textContent = tpl.name;
        gCustom.appendChild(opt);
      });
      el.templateSelect.appendChild(gCustom);
    }

    if ([...el.templateSelect.options].some((o) => o.value === prev)) {
      el.templateSelect.value = prev;
    }
  }

  function renderCustomTemplatesList() {
    const root = el.customTemplatesList;
    root.innerHTML = '';

    if (customTemplates.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'hint';
      empty.style.textAlign = 'center';
      empty.style.padding = '12px 0';
      empty.textContent = 'Nie masz jeszcze zapisanych własnych szablonów. Wpisz nazwę powyżej i kliknij „Zapisz”.';
      root.appendChild(empty);
      return;
    }

    customTemplates.forEach((tpl) => {
      const card = document.createElement('div');
      card.className = 'list-card';

      const meta = document.createElement('div');
      meta.className = 'list-card-meta';
      const title = document.createElement('div');
      title.className = 'list-card-title';
      title.textContent = tpl.name;
      const sub = document.createElement('div');
      sub.className = 'list-card-sub';
      const count = tpl.data?.blocks?.length || 0;
      const d = tpl.updatedAt ? new Date(tpl.updatedAt) : null;
      const dateStr = d && !Number.isNaN(d.getTime()) ? d.toLocaleDateString('pl-PL') : '';
      sub.textContent = `${count} bloków${dateStr ? ' • zaktualizowano ' + dateStr : ''}`;
      meta.append(title, sub);

      const actions = document.createElement('div');
      actions.className = 'list-card-actions';

      const loadBtn = document.createElement('button');
      loadBtn.type = 'button';
      loadBtn.className = 'btn btn-secondary btn-sm';
      loadBtn.textContent = 'Załaduj';
      loadBtn.addEventListener('click', () => {
        loadTemplateObject(tpl.data, tpl.name);
        el.templateSelect.value = `custom:${tpl.id}`;
        closeModal('templatesModal');
      });

      const overwriteBtn = document.createElement('button');
      overwriteBtn.type = 'button';
      overwriteBtn.className = 'btn btn-ghost btn-sm';
      overwriteBtn.title = 'Nadpisz tym, co masz teraz w edytorze';
      overwriteBtn.textContent = 'Nadpisz';
      overwriteBtn.addEventListener('click', () => {
        tpl.data = clone(docState);
        tpl.updatedAt = new Date().toISOString();
        saveCustomTemplates();
        renderCustomTemplatesList();
        toast(`Nadpisano szablon „${tpl.name}”.`);
      });

      const renameBtn = document.createElement('button');
      renameBtn.type = 'button';
      renameBtn.className = 'mini-btn';
      renameBtn.title = 'Zmień nazwę';
      renameBtn.appendChild(makeLucideIcon('pen-line'));
      renameBtn.addEventListener('click', () => {
        const nextName = prompt('Nowa nazwa szablonu:', tpl.name);
        if (!nextName || !nextName.trim()) return;
        tpl.name = nextName.trim();
        tpl.updatedAt = new Date().toISOString();
        saveCustomTemplates();
        populateTemplateSelect();
        renderCustomTemplatesList();
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'mini-btn danger';
      delBtn.title = 'Usuń szablon';
      delBtn.appendChild(makeLucideIcon('trash-2'));
      delBtn.addEventListener('click', () => {
        if (!confirm(`Usunąć szablon „${tpl.name}”?`)) return;
        customTemplates = customTemplates.filter((x) => x.id !== tpl.id);
        saveCustomTemplates();
        populateTemplateSelect();
        renderCustomTemplatesList();
        toast('Usunięto szablon.');
      });

      actions.append(loadBtn, overwriteBtn, renameBtn, delBtn);
      card.append(meta, actions);
      root.appendChild(card);
    });

    refreshIcons();
  }

  function buildAddBlockPopover() {
    const pop = el.addBlockPopover;
    pop.innerHTML = '';

    const groups = {};
    for (const [key, meta] of Object.entries(BLOCK_TYPES)) {
      const g = meta.group || 'Inne';
      if (!groups[g]) groups[g] = [];
      groups[g].push([key, meta]);
    }

    for (const [groupName, entries] of Object.entries(groups)) {
      const title = document.createElement('div');
      title.className = 'picker-group-title';
      title.textContent = groupName;
      pop.appendChild(title);

      const grid = document.createElement('div');
      grid.className = 'picker-grid';

      for (const [key, meta] of entries) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'picker-item';
        const labelSpan = document.createElement('span');
        labelSpan.textContent = meta.label;
        btn.append(makeLucideIcon(meta.icon), labelSpan);
        btn.addEventListener('click', () => {
          const block = meta.create();
          if (!block.id) block.id = uid(block.type || key);
          docState.blocks.push(block);
          selectedBlockId = block.id;
          rightTab = 'block';
          pop.classList.add('hidden');
          renderTabs();
          renderBlockList();
          renderInspector();
          updatePreviewAndPersist();
          toast(`Dodano: ${meta.label}`);
        });
        grid.appendChild(btn);
      }

      pop.appendChild(grid);
    }

    refreshIcons();
  }

  function applyPreviewHtml(html, resetScroll = false) {
    const frame = el.previewFrame;
    if (!frame) return;

    if (!previewFrameReady) {
      pendingPreviewHtml = html;
      if (frame.dataset.srcdocSet !== '1') {
        lastSrcdocHtml = html;
        frame.dataset.srcdocSet = '1';
        frame.srcdoc = html;
      }
      return;
    }

    let doc;
    try {
      doc = frame.contentDocument;
    } catch (_) {
      doc = null;
    }

    if (!doc || !doc.body || !doc.head) {
      previewFrameReady = false;
      pendingPreviewHtml = html;
      lastSrcdocHtml = html;
      frame.dataset.srcdocSet = '1';
      frame.srcdoc = html;
      return;
    }

    const scrollY = resetScroll ? 0 : (frame.contentWindow?.scrollY || 0);
    const headMatch = html.match(/<head[^>]*>([\s\S]*)<\/head>/i);
    const bodyMatch = html.match(/<body([^>]*)>([\s\S]*)<\/body>/i);

    if (headMatch) {
      doc.head.innerHTML = headMatch[1];
    }

    if (bodyMatch) {
      const attrs = bodyMatch[1] || '';
      const styleMatch = attrs.match(/\bstyle=(["'])([\s\S]*?)\1/i);
      doc.body.setAttribute('style', styleMatch ? styleMatch[2] : '');
      doc.body.style.backgroundColor = docState.theme.outerBg || '#f4f6fb';
      doc.body.innerHTML = bodyMatch[2];
    }

    frame.contentWindow?.scrollTo(0, scrollY);
  }

  function updatePreviewAndPersist(options = {}) {
    saveState();
    const sigHtml = el.toggleSignaturePreview.checked ? cachedSignatureHtml : '';
    const html = renderEmailHtml(docState, { signatureHtml: sigHtml });
    applyPreviewHtml(html, Boolean(options.resetScroll));

    for (const item of el.blockList.querySelectorAll('.block-item')) {
      const b = docState.blocks.find((x) => x.id === item.dataset.id);
      if (b && BLOCK_TYPES[b.type]) {
        const snip = item.querySelector('.block-snippet');
        if (snip) snip.textContent = BLOCK_TYPES[b.type].snippet(b) || '—';
      }
    }
  }

  function renderBlockList() {
    el.blockCount.textContent = String(docState.blocks.length);
    el.blockList.innerHTML = '';

    docState.blocks.forEach((b, idx) => {
      const meta = BLOCK_TYPES[b.type];
      if (!meta) return;

      const card = document.createElement('div');
      card.className = `block-item ${b.id === selectedBlockId ? 'active' : ''}`;
      card.dataset.id = b.id;

      const iconTile = document.createElement('div');
      iconTile.className = 'block-icon-tile';
      iconTile.appendChild(makeLucideIcon(meta.icon));

      const info = document.createElement('div');
      info.className = 'block-item-info';

      const typeLabel = document.createElement('div');
      typeLabel.className = 'block-type';
      typeLabel.textContent = meta.label;

      const snippet = document.createElement('div');
      snippet.className = 'block-snippet';
      snippet.textContent = meta.snippet(b) || '—';

      info.append(typeLabel, snippet);

      const actions = document.createElement('div');
      actions.className = 'block-actions';

      const mkBtn = (iconName, title, cls, handler) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `mini-btn ${cls || ''}`;
        btn.title = title;
        btn.appendChild(makeLucideIcon(iconName));
        btn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          handler();
        });
        return btn;
      };

      actions.append(
        mkBtn('arrow-up', 'Przesuń wyżej', '', () => moveBlock(idx, -1)),
        mkBtn('arrow-down', 'Przesuń niżej', '', () => moveBlock(idx, 1)),
        mkBtn('copy', 'Duplikuj', '', () => duplicateBlock(idx)),
        mkBtn('trash-2', 'Usuń', 'danger', () => deleteBlock(idx))
      );

      card.addEventListener('click', () => {
        selectedBlockId = b.id;
        rightTab = 'block';
        renderTabs();
        renderBlockList();
        renderInspector();
      });

      card.append(iconTile, info, actions);
      el.blockList.appendChild(card);
    });

    refreshIcons();
  }

  function moveBlock(idx, delta) {
    const next = idx + delta;
    if (next < 0 || next >= docState.blocks.length) return;
    const arr = docState.blocks;
    [arr[idx], arr[next]] = [arr[next], arr[idx]];
    renderBlockList();
    updatePreviewAndPersist();
  }

  function duplicateBlock(idx) {
    const copy = clone(docState.blocks[idx]);
    copy.id = uid(copy.type);
    docState.blocks.splice(idx + 1, 0, copy);
    selectedBlockId = copy.id;
    renderBlockList();
    renderInspector();
    updatePreviewAndPersist();
  }

  function deleteBlock(idx) {
    const [removed] = docState.blocks.splice(idx, 1);
    if (removed && removed.id === selectedBlockId) {
      selectedBlockId = docState.blocks[Math.min(idx, docState.blocks.length - 1)]?.id || null;
    }
    renderBlockList();
    renderInspector();
    updatePreviewAndPersist();
  }

  // Pomocniki formularzy inspektora
  function makeSection(title, ...children) {
    const sec = document.createElement('div');
    sec.className = 'inspector-section';
    if (title) {
      const head = document.createElement('div');
      head.className = 'inspector-section-title';
      head.textContent = title;
      sec.appendChild(head);
    }
    children.filter(Boolean).forEach((c) => sec.appendChild(c));
    return sec;
  }

  function makeField(labelText, inputEl) {
    const wrap = document.createElement('label');
    wrap.className = 'field';
    const span = document.createElement('span');
    span.textContent = labelText;
    wrap.append(span, inputEl);
    return wrap;
  }

  function makeTextInput(value, onInput, placeholder = '') {
    const inp = document.createElement('input');
    inp.type = 'text';
    inp.value = value ?? '';
    inp.placeholder = placeholder;
    inp.addEventListener('input', () => {
      onInput(inp.value);
      updatePreviewAndPersist();
    });
    return inp;
  }

  function makeNumberInput(value, onInput, min = 0, max = 999, step = 1, placeholder = '') {
    const inp = document.createElement('input');
    inp.type = 'number';
    inp.min = String(min);
    inp.max = String(max);
    inp.step = String(step);
    inp.placeholder = placeholder;
    inp.value = value === undefined || value === null || value === '' ? '' : String(value);

    const clamp = (n) => Math.min(max, Math.max(min, n));

    inp.addEventListener('input', () => {
      if (inp.value === '') {
        if (placeholder) {
          onInput('');
          updatePreviewAndPersist();
        }
        return;
      }
      const num = Number(inp.value);
      if (Number.isNaN(num)) return;
      onInput(clamp(num));
      updatePreviewAndPersist();
    });

    inp.addEventListener('blur', () => {
      if (inp.value === '') {
        if (placeholder) {
          onInput('');
        } else {
          const fallback = clamp(0);
          inp.value = String(fallback);
          onInput(fallback);
        }
        updatePreviewAndPersist();
        return;
      }
      const num = Number(inp.value);
      if (!Number.isNaN(num)) {
        const clamped = clamp(num);
        if (clamped !== num) inp.value = String(clamped);
        onInput(clamped);
        updatePreviewAndPersist();
      }
    });

    return inp;
  }

  function normalizeHexColor(val) {
    const trimmed = String(val || '').trim();
    const short = trimmed.match(/^#([0-9a-fA-F]{3})$/);
    if (short) {
      const [r, g, b] = short[1];
      return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
    }
    if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed.toLowerCase();
    return null;
  }

  function makeColorField(labelText, value, onInput, allowEmpty = false) {
    const wrap = document.createElement('div');
    wrap.className = 'field';
    const span = document.createElement('span');
    span.textContent = labelText;

    const row = document.createElement('div');
    row.className = 'color-field';

    const picker = document.createElement('input');
    picker.type = 'color';
    picker.value = normalizeHexColor(value) || '#2563eb';

    const hex = document.createElement('input');
    hex.type = 'text';
    hex.value = value || '';
    if (allowEmpty) hex.placeholder = 'brak';

    picker.addEventListener('input', () => {
      hex.value = picker.value;
      onInput(picker.value);
      updatePreviewAndPersist();
    });
    hex.addEventListener('input', () => {
      const trimmed = hex.value.trim();
      if (allowEmpty && trimmed === '') {
        onInput('');
        updatePreviewAndPersist();
        return;
      }
      const normalized = normalizeHexColor(trimmed);
      if (normalized) {
        picker.value = normalized;
        onInput(trimmed);
        updatePreviewAndPersist();
        return;
      }
      if (/^(transparent|rgba?\([^)]+\))$/i.test(trimmed)) {
        onInput(trimmed);
        updatePreviewAndPersist();
      }
    });

    row.append(picker, hex);
    wrap.append(span, row);
    return wrap;
  }

  function makeSelect(options, value, onChange) {
    const sel = document.createElement('select');
    for (const [val, lbl] of options) {
      const opt = document.createElement('option');
      opt.value = String(val);
      opt.textContent = lbl;
      if (String(val) === String(value)) opt.selected = true;
      sel.appendChild(opt);
    }
    sel.addEventListener('change', () => {
      onChange(sel.value);
      updatePreviewAndPersist();
    });
    return sel;
  }

  function makeCheckbox(labelText, checked, onChange) {
    const label = document.createElement('label');
    label.className = 'inline-check';
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = Boolean(checked);
    cb.addEventListener('change', () => {
      onChange(cb.checked);
      updatePreviewAndPersist();
    });
    const span = document.createElement('span');
    span.textContent = labelText;
    label.append(cb, span);
    return label;
  }

  function makeRow(...items) {
    const r = document.createElement('div');
    r.className = items.length === 4 ? 'field-row-4' : items.length === 3 ? 'field-row-3' : 'field-row';
    items.forEach((it) => r.appendChild(it));
    return r;
  }

  // Wizualne wyrównanie poziome
  function makeHorizontalAlignField(labelText, value, onChange, includeJustify = true, isButton = false) {
    const wrap = document.createElement('div');
    wrap.className = 'field';
    const span = document.createElement('span');
    span.textContent = labelText;

    const grp = document.createElement('div');
    grp.className = 'align-group';

    const opts = [
      ['left', 'align-left', 'Do lewej'],
      ['center', 'align-center', 'Wyśrodkuj'],
      ['right', 'align-right', 'Do prawej'],
    ];
    if (includeJustify) {
      opts.push(['justify', 'align-justify', isButton ? 'Pełna szerokość' : 'Wyjustuj']);
    }

    const buttons = [];
    opts.forEach(([val, iconName, title]) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `align-btn ${(value || 'left') === val ? 'active' : ''}`;
      btn.title = title;
      btn.appendChild(makeLucideIcon(iconName));
      btn.addEventListener('click', () => {
        buttons.forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        onChange(val);
        updatePreviewAndPersist();
      });
      buttons.push(btn);
      grp.appendChild(btn);
    });

    wrap.append(span, grp);
    return wrap;
  }

  // Wizualne wyrównanie pionowe (inline SVG)
  function makeVerticalAlignSvg(pos) {
    if (pos === 'top') {
      return '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M2 2.5h12"/><rect x="5" y="5" width="6" height="8" rx="1.2"/></svg>';
    }
    if (pos === 'middle') {
      return '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M2 8h2.5M11.5 8H14"/><rect x="5" y="3.5" width="6" height="9" rx="1.2"/></svg>';
    }
    return '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M2 13.5h12"/><rect x="5" y="3" width="6" height="8" rx="1.2"/></svg>';
  }

  function makeVerticalAlignField(labelText, value, onChange) {
    const wrap = document.createElement('div');
    wrap.className = 'field';
    const span = document.createElement('span');
    span.textContent = labelText;

    const grp = document.createElement('div');
    grp.className = 'align-group';

    const opts = [
      ['top', 'Do góry'],
      ['middle', 'Do środka (pion)'],
      ['bottom', 'Do dołu'],
    ];

    const buttons = [];
    opts.forEach(([val, title]) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `align-btn ${(value || 'top') === val ? 'active' : ''}`;
      btn.title = title;
      btn.innerHTML = makeVerticalAlignSvg(val);
      btn.addEventListener('click', () => {
        buttons.forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        onChange(val);
        updatePreviewAndPersist();
      });
      buttons.push(btn);
      grp.appendChild(btn);
    });

    wrap.append(span, grp);
    return wrap;
  }

  // Pole tekstowe z paskiem B / I / U / Wstaw link
  function makeRichTextArea(labelText, value, onInput, rows = 4) {
    const wrap = document.createElement('div');
    wrap.className = 'field rt-wrap';

    const label = document.createElement('span');
    label.textContent = labelText;

    const toolbar = document.createElement('div');
    toolbar.className = 'rt-toolbar';

    const ta = document.createElement('textarea');
    ta.rows = rows;
    ta.value = value ?? '';

    const linkPanel = document.createElement('div');
    linkPanel.className = 'rt-link-panel hidden';
    const linkTextInput = document.createElement('input');
    linkTextInput.type = 'text';
    linkTextInput.placeholder = 'Tekst linku (np. Kliknij tutaj)';
    const linkUrlInput = document.createElement('input');
    linkUrlInput.type = 'text';
    linkUrlInput.placeholder = 'Adres: https://... lub mailto:...';
    const linkActions = document.createElement('div');
    linkActions.className = 'rt-link-actions';
    const cancelLinkBtn = document.createElement('button');
    cancelLinkBtn.type = 'button';
    cancelLinkBtn.className = 'btn btn-ghost btn-sm';
    cancelLinkBtn.textContent = 'Anuluj';
    const applyLinkBtn = document.createElement('button');
    applyLinkBtn.type = 'button';
    applyLinkBtn.className = 'btn btn-primary btn-sm';
    applyLinkBtn.textContent = 'Wstaw link';
    linkActions.append(cancelLinkBtn, applyLinkBtn);
    linkPanel.append(linkTextInput, linkUrlInput, linkActions);

    let savedRange = [0, 0];

    function wrapSelection(prefix, suffix, fallbackText) {
      const start = ta.selectionStart ?? ta.value.length;
      const end = ta.selectionEnd ?? ta.value.length;
      const selected = ta.value.slice(start, end) || fallbackText;
      const inserted = `${prefix}${selected}${suffix}`;
      ta.focus();
      ta.setRangeText(inserted, start, end, 'select');
      ta.setSelectionRange(start + prefix.length, start + prefix.length + selected.length);
      onInput(ta.value);
      updatePreviewAndPersist();
    }

    const mkRtBtn = (iconName, title, onClick, textLabel = '') => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'rt-btn';
      btn.title = title;
      btn.appendChild(makeLucideIcon(iconName));
      if (textLabel) {
        const s = document.createElement('span');
        s.textContent = textLabel;
        btn.appendChild(s);
      }
      btn.addEventListener('mousedown', (e) => e.preventDefault());
      btn.addEventListener('click', onClick);
      return btn;
    };

    const sep = document.createElement('div');
    sep.className = 'rt-sep';

    const linkToggleBtn = mkRtBtn(
      'link',
      'Wstaw link',
      () => {
        savedRange = [ta.selectionStart ?? ta.value.length, ta.selectionEnd ?? ta.value.length];
        linkTextInput.value = ta.value.slice(savedRange[0], savedRange[1]);
        linkUrlInput.value = 'https://';
        linkPanel.classList.toggle('hidden');
        if (!linkPanel.classList.contains('hidden')) {
          (linkTextInput.value ? linkUrlInput : linkTextInput).focus();
        }
      },
      'Link'
    );

    const closeLinkPanel = () => {
      linkPanel.classList.add('hidden');
      ta.focus();
    };

    const submitLink = () => {
      const rawUrl = linkUrlInput.value.trim();
      if (!rawUrl || /^https?:\/\/$/i.test(rawUrl)) {
        linkUrlInput.focus();
        return;
      }
      const normalizedUrl = /^(https?:\/\/|mailto:|tel:|#)/i.test(rawUrl)
        ? rawUrl
        : rawUrl.includes('@') && !rawUrl.includes('/')
          ? `mailto:${rawUrl}`
          : `https://${rawUrl}`;
      const safeUrl = normalizedUrl.replace(/\(/g, '%28').replace(/\)/g, '%29').replace(/\s+/g, '%20');
      const rawLabel = linkTextInput.value.trim() || normalizedUrl.replace(/^mailto:/i, '');
      const safeLabel = rawLabel.replace(/\[/g, '(').replace(/\]/g, ')');
      const md = `[${safeLabel}](${safeUrl})`;
      const [start, end] = savedRange;
      ta.focus();
      ta.setRangeText(md, start, end, 'end');
      linkPanel.classList.add('hidden');
      onInput(ta.value);
      updatePreviewAndPersist();
    };

    cancelLinkBtn.addEventListener('click', closeLinkPanel);
    applyLinkBtn.addEventListener('click', submitLink);

    [linkTextInput, linkUrlInput].forEach((input) => {
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          submitLink();
        } else if (e.key === 'Escape') {
          e.preventDefault();
          closeLinkPanel();
        }
      });
    });

    toolbar.append(
      mkRtBtn('bold', 'Pogrubienie', () => wrapSelection('**', '**', 'tekst')),
      mkRtBtn('italic', 'Kursywa', () => wrapSelection('*', '*', 'tekst')),
      mkRtBtn('underline', 'Podkreślenie', () => wrapSelection('__', '__', 'tekst')),
      sep,
      linkToggleBtn
    );

    ta.addEventListener('input', () => {
      onInput(ta.value);
      updatePreviewAndPersist();
    });

    wrap.append(label, toolbar, linkPanel, ta);
    return wrap;
  }

  function renderTabs() {
    el.tabBlockBtn.classList.toggle('active', rightTab === 'block');
    el.tabGlobalBtn.classList.toggle('active', rightTab === 'global');
  }

  function renderInspector(preserveScroll = false) {
    const root = el.inspectorBody;
    const prevScroll = preserveScroll ? root.scrollTop : 0;
    root.innerHTML = '';

    if (rightTab === 'global') {
      const t = docState.theme;
      root.append(
        makeSection(
          'Wiadomość',
          makeField('Temat wiadomości', makeTextInput(docState.subject || '', (v) => (docState.subject = v), 'Wpisz temat wiadomości...')),
          makeField('Preheader (podgląd w skrzynce)', makeTextInput(docState.preheader || '', (v) => (docState.preheader = v), 'Krótki tekst podglądu...'))
        ),
        makeSection(
          'Kolory i karta główna',
          makeColorField('Tło zewnętrzne maila', t.outerBg, (v) => (t.outerBg = v)),
          makeColorField('Tło głównej karty', t.cardBg, (v) => (t.cardBg = v)),
          makeColorField('Kolor ramki karty', t.cardBorder, (v) => (t.cardBorder = v))
        ),
        makeSection(
          'Wymiary i marginesy',
          makeRow(
            makeField('Szerokość (px)', makeNumberInput(t.maxWidth, (v) => (t.maxWidth = v), 360, 760)),
            makeField('Zaokrąglenie (px)', makeNumberInput(t.cardRadius, (v) => (t.cardRadius = v), 0, 40))
          ),
          makeRow(
            makeField('Marg. boczny (px)', makeNumberInput(t.sidePad, (v) => (t.sidePad = v), 10, 64)),
            makeField('Góra karty (px)', makeNumberInput(t.cardPadTop, (v) => (t.cardPadTop = v), 0, 80))
          ),
          makeField('Dół karty (px, gdy brak stopki blokowej)', makeNumberInput(t.cardPadBottom, (v) => (t.cardPadBottom = v), 0, 80))
        ),
        makeSection(
          'Typografia',
          makeField(
            'Czcionka bezpieczna dla poczty',
            makeSelect(
              [
                ["-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif", 'System Sans (nowoczesna)'],
                ['Arial, Helvetica, sans-serif', 'Arial / Helvetica'],
                ["Georgia, 'Times New Roman', serif", 'Georgia (szeryfowa)'],
                ['Verdana, Geneva, sans-serif', 'Verdana'],
              ],
              t.fontFamily,
              (v) => (t.fontFamily = v)
            )
          )
        )
      );
      if (preserveScroll) root.scrollTop = prevScroll;
      refreshIcons();
      return;
    }

    const b = getSelectedBlock();
    if (!b) {
      const empty = document.createElement('div');
      empty.className = 'inspector-empty';
      empty.textContent = 'Wybierz blok po lewej stronie lub dodaj nowy.';
      root.appendChild(empty);
      return;
    }

    switch (b.type) {
      case 'eyebrow':
        root.append(
          makeSection(
            'Treść',
            makeField('Tekst etykiety', makeTextInput(b.text, (v) => (b.text = v))),
            makeField('Link po kliknięciu (opcjonalnie)', makeTextInput(b.linkUrl || '', (v) => (b.linkUrl = v), 'https://...')),
            makeRow(
              makeColorField('Kolor', b.color, (v) => (b.color = v)),
              makeField('Rozmiar (px)', makeNumberInput(b.size, (v) => (b.size = v), 9, 22))
            ),
            makeRow(
              makeField('Odstęp liter', makeNumberInput(b.letterSpacing ?? 1.3, (v) => (b.letterSpacing = v), -1, 8, 0.1)),
              makeField('Grubość', makeSelect([[500, 'Medium'], [600, 'SemiBold'], [700, 'Bold'], [800, 'ExtraBold']], b.fontWeight || 700, (v) => (b.fontWeight = Number(v))))
            )
          )
        );
        break;

      case 'heading':
        root.append(
          makeSection(
            'Treść i styl',
            makeRichTextArea('Treść nagłówka', b.text, (v) => (b.text = v), 2),
            makeField('Link na całym nagłówku (opcjonalnie)', makeTextInput(b.linkUrl || '', (v) => (b.linkUrl = v), 'https://...')),
            makeRow(
              makeField('Rozmiar (px)', makeNumberInput(b.size, (v) => (b.size = v), 14, 52)),
              makeField('Grubość', makeSelect([[600, 'SemiBold'], [700, 'Bold'], [800, 'ExtraBold']], b.fontWeight || (b.level === 'h1' ? 800 : 700), (v) => (b.fontWeight = Number(v))))
            ),
            makeRow(
              makeField('Interlinia', makeNumberInput(b.lineHeight ?? 1.25, (v) => (b.lineHeight = v), 1, 2.2, 0.05)),
              makeColorField('Kolor', b.color, (v) => (b.color = v))
            )
          )
        );
        break;

      case 'text':
      case 'note':
        root.append(
          makeSection(
            'Treść i formatowanie',
            makeRichTextArea('Treść', b.text, (v) => (b.text = v), b.type === 'text' ? 5 : 3),
            makeRow(
              makeField('Rozmiar (px)', makeNumberInput(b.size, (v) => (b.size = v), 10, 26)),
              makeField('Interlinia', makeNumberInput(b.lineHeight ?? (b.type === 'text' ? 1.6 : 1.55), (v) => (b.lineHeight = v), 1, 2.4, 0.05))
            ),
            makeRow(
              makeColorField('Kolor tekstu', b.color, (v) => (b.color = v)),
              makeColorField('Kolor linków', b.linkColor, (v) => (b.linkColor = v))
            ),
            b.type === 'text'
              ? makeField('Grubość czcionki', makeSelect([[400, 'Normalna (400)'], [500, 'Średnia (500)'], [600, 'Półgruba (600)'], [700, 'Pogrubiona (700)']], b.fontWeight || 400, (v) => (b.fontWeight = Number(v))))
              : null
          )
        );
        break;

      case 'image':
        root.append(
          makeSection(
            'Grafika / Logo',
            makeField('URL obrazka (https://...)', makeTextInput(b.url, (v) => (b.url = v), 'https://...')),
            makeField('Tekst alternatywny (alt)', makeTextInput(b.alt, (v) => (b.alt = v))),
            makeField('Link po kliknięciu (opcjonalnie)', makeTextInput(b.linkUrl || '', (v) => (b.linkUrl = v), 'https://...')),
            makeRow(
              makeField('Szerokość (px)', makeNumberInput(b.width || 240, (v) => (b.width = v), 24, 600)),
              makeField('Zaokrąglenie (px)', makeNumberInput(b.radius || 0, (v) => (b.radius = v), 0, 120))
            )
          )
        );
        break;

      case 'heroCard':
        root.append(
          makeSection(
            'Karta Hero',
            makeField('Etykieta górna', makeTextInput(b.label, (v) => (b.label = v))),
            makeRichTextArea('Główny tekst', b.value, (v) => (b.value = v), 2),
            makeRichTextArea('Podpis (opcjonalnie)', b.subtext || '', (v) => (b.subtext = v), 2),
            makeField('Link na karcie (opcjonalnie)', makeTextInput(b.linkUrl || '', (v) => (b.linkUrl = v), 'https://...')),
            makeColorField('Tło karty', b.bg, (v) => (b.bg = v)),
            makeRow(
              makeColorField('Etykieta', b.labelColor, (v) => (b.labelColor = v)),
              makeColorField('Tekst główny', b.valueColor, (v) => (b.valueColor = v))
            ),
            makeRow(
              makeField('Zaokrąglenie (px)', makeNumberInput(b.radius, (v) => (b.radius = v), 0, 32)),
              makeField('Min. wysokość (px)', makeNumberInput(b.minHeight || 0, (v) => (b.minHeight = v), 0, 360))
            )
          )
        );
        break;

      case 'infoCard':
        root.append(
          makeSection(
            'Karta z ramką',
            makeField('Etykieta', makeTextInput(b.label, (v) => (b.label = v))),
            makeRichTextArea('Treść karty', b.text, (v) => (b.text = v), 4),
            makeRow(
              makeColorField('Tło karty', b.bg, (v) => (b.bg = v)),
              makeColorField('Ramka', b.borderColor, (v) => (b.borderColor = v))
            ),
            makeRow(
              makeColorField('Kolor etykiety', b.labelColor, (v) => (b.labelColor = v)),
              makeColorField('Kolor tekstu', b.textColor, (v) => (b.textColor = v))
            ),
            makeColorField('Kolor linków', b.linkColor || '#2563eb', (v) => (b.linkColor = v)),
            makeRow(
              makeField('Zaokrąglenie (px)', makeNumberInput(b.radius, (v) => (b.radius = v), 0, 32)),
              makeField('Min. wysokość (px)', makeNumberInput(b.minHeight || 0, (v) => (b.minHeight = v), 0, 360))
            ),
            makeField('Grubość ramki (px)', makeNumberInput(b.borderWidth ?? 1, (v) => (b.borderWidth = v), 0, 6))
          )
        );
        break;

      case 'scheduleBox': {
        const listSec = makeSection('Pozycje na liście');
        const addBtn = document.createElement('button');
        addBtn.type = 'button';
        addBtn.className = 'btn btn-secondary btn-sm btn-block';
        addBtn.append(makeLucideIcon('plus'), document.createTextNode('Dodaj pozycję'));
        addBtn.addEventListener('click', () => {
          b.items = b.items || [];
          b.items.push({
            dayLabel: 'SOB',
            dayNum: '26',
            badgeColor: '#dc2626',
            category: 'KATEGORIA',
            title: 'Nowa pozycja',
            icon: '✨',
            highlight: false,
          });
          renderInspector(true);
          updatePreviewAndPersist();
        });

        root.append(
          makeSection(
            'Karta z planem',
            makeField('Etykieta górna', makeTextInput(b.eyebrow, (v) => (b.eyebrow = v))),
            makeRichTextArea('Nagłówek bloku', b.title, (v) => (b.title = v), 2),
            makeRow(
              makeColorField('Tło bloku', b.boxBg, (v) => (b.boxBg = v)),
              makeField('Zaokrąglenie (px)', makeNumberInput(b.radius, (v) => (b.radius = v), 0, 32))
            ),
            makeCheckbox('Pokaż górny ciemny pasek', b.showTopBar, (v) => (b.showTopBar = v)),
            makeColorField('Kolor paska', b.topBarColor, (v) => (b.topBarColor = v))
          )
        );

        (b.items || []).forEach((item, idx) => {
          const box = document.createElement('div');
          box.className = 'subcard-editor';

          const head = document.createElement('div');
          head.className = 'subcard-head';
          const hTitle = document.createElement('span');
          hTitle.textContent = `Pozycja #${idx + 1}`;
          const del = document.createElement('button');
          del.type = 'button';
          del.className = 'btn btn-danger btn-sm';
          del.append(makeLucideIcon('trash-2'), document.createTextNode('Usuń'));
          del.addEventListener('click', () => {
            b.items.splice(idx, 1);
            renderInspector(true);
            updatePreviewAndPersist();
          });
          head.append(hTitle, del);

          box.append(
            head,
            makeRow(
              makeField('Dzień (np. CZW)', makeTextInput(item.dayLabel, (v) => (item.dayLabel = v))),
              makeField('Numer (np. 24)', makeTextInput(item.dayNum, (v) => (item.dayNum = v)))
            ),
            makeRow(
              makeColorField('Plakietka', item.badgeColor, (v) => (item.badgeColor = v)),
              makeField('Emoji w mailu', makeTextInput(item.icon, (v) => (item.icon = v)))
            ),
            makeField('Kategoria', makeTextInput(item.category, (v) => (item.category = v))),
            makeRichTextArea('Tytuł / opis', item.title, (v) => (item.title = v), 2),
            makeCheckbox('Wyróżnij kremowym tłem', item.highlight, (v) => (item.highlight = v))
          );
          listSec.appendChild(box);
        });
        listSec.appendChild(addBtn);
        root.appendChild(listSec);
        break;
      }

      case 'button':
        root.append(
          makeSection(
            'Przycisk CTA',
            makeField('Tekst przycisku', makeTextInput(b.label, (v) => (b.label = v))),
            makeField('Adres linku (https:// lub mailto:)', makeTextInput(b.url, (v) => (b.url = v))),
            makeRow(
              makeColorField('Tło', b.bg, (v) => (b.bg = v)),
              makeColorField('Tekst', b.textColor, (v) => (b.textColor = v))
            ),
            makeField('Zaokrąglenie (px)', makeNumberInput(b.radius, (v) => (b.radius = v), 0, 32))
          )
        );
        break;

      case 'divider':
        root.append(
          makeSection(
            'Separator',
            makeRow(
              makeColorField('Kolor linii', b.color, (v) => (b.color = v)),
              makeField('Grubość (px)', makeNumberInput(b.borderWidth || 1, (v) => (b.borderWidth = v), 1, 8))
            )
          )
        );
        break;

      case 'signoff':
        root.append(
          makeSection(
            'Pozdrowienia / Podpis',
            makeRichTextArea('Linia główna', b.lead, (v) => (b.lead = v), 2),
            makeRichTextArea('Podpis poniżej', b.name, (v) => (b.name = v), 2),
            makeRow(
              makeColorField('Kolor 1. linii', b.leadColor, (v) => (b.leadColor = v)),
              makeColorField('Kolor 2. linii', b.nameColor, (v) => (b.nameColor = v))
            )
          )
        );
        break;

      case 'footerBox':
        root.append(
          makeSection(
            'Stopka blokowa',
            makeField('Nagłówek stopki', makeTextInput(b.title, (v) => (b.title = v))),
            makeRichTextArea('Treść stopki', b.lines, (v) => (b.lines = v), 3),
            makeRow(
              makeField('Tekst linku', makeTextInput(b.linkLabel, (v) => (b.linkLabel = v))),
              makeField('URL linku', makeTextInput(b.linkUrl, (v) => (b.linkUrl = v)))
            ),
            makeRow(
              makeColorField('Tło', b.bg, (v) => (b.bg = v)),
              makeColorField('Tekst', b.textColor, (v) => (b.textColor = v))
            ),
            makeCheckbox('Przyklej do dolnej krawędzi karty', b.flush, (v) => (b.flush = v))
          )
        );
        break;

      case 'footerMuted':
        root.append(
          makeSection(
            'Stopka tekstowa',
            makeRichTextArea('Treść', b.text, (v) => (b.text = v), 2),
            makeRow(
              makeColorField('Kolor tekstu', b.color, (v) => (b.color = v)),
              makeColorField('Kolor linków', b.linkColor || '#64748b', (v) => (b.linkColor = v))
            ),
            makeField('Rozmiar (px)', makeNumberInput(b.size || 12, (v) => (b.size = v), 10, 18))
          )
        );
        break;
    }

    // Wspólna sekcja: Układ, wyrównanie poziome/pionowe i odstępy 4-stronne
    const hasValign = ['heroCard', 'infoCard', 'scheduleBox'].includes(b.type);
    const hasHalign = !['divider', 'scheduleBox'].includes(b.type);
    const hasWidth = !['footerBox'].includes(b.type);

    root.append(
      makeSection(
        'Układ i odstępy',
        hasHalign
          ? makeHorizontalAlignField(
              b.type === 'button' ? 'Wyrównanie (4 = pełna szer.)' : 'Wyrównanie poziome',
              b.align,
              (v) => (b.align = v),
              b.type !== 'image',
              b.type === 'button'
            )
          : null,
        hasValign ? makeVerticalAlignField('Wyrównanie pionowe', b.valign || (b.type === 'infoCard' ? 'top' : 'middle'), (v) => (b.valign = v)) : null,
        hasWidth
          ? makeRow(
              makeField('Szerokość (%)', makeNumberInput(b.widthPct ?? 100, (v) => (b.widthPct = v), 20, 100)),
              makeColorField('Tło wiersza', b.blockBg || '', (v) => (b.blockBg = v), true)
            )
          : null,
        makeRow(
          makeField('Góra', makeNumberInput(b.padTop ?? 0, (v) => (b.padTop = v), 0, 100)),
          makeField('Dół', makeNumberInput(b.padBottom ?? 0, (v) => (b.padBottom = v), 0, 100)),
          makeField('Lewo', makeNumberInput(b.padLeft ?? '', (v) => (b.padLeft = v), 0, 100, 1, 'auto')),
          makeField('Prawo', makeNumberInput(b.padRight ?? '', (v) => (b.padRight = v), 0, 100, 1, 'auto'))
        )
      )
    );

    if (preserveScroll) root.scrollTop = prevScroll;
    refreshIcons();
  }

  // Walidacja i normalizacja listy odbiorców (przecinki, średniki i nowe linie, również poza cudzysłowami)
  function splitRecipientList(raw) {
    const input = String(raw || '').trim();
    if (!input) return [];
    const parts = [];
    let current = '';
    let inQuotes = false;
    let escaped = false;
    for (let i = 0; i < input.length; i++) {
      const ch = input[i];
      if (escaped) {
        current += ch;
        escaped = false;
        continue;
      }
      if (ch === '\\') {
        current += ch;
        escaped = true;
        continue;
      }
      if (ch === '"') {
        inQuotes = !inQuotes;
        current += ch;
        continue;
      }
      if ((ch === ',' || ch === ';' || ch === '\n' || ch === '\r') && !inQuotes) {
        const trimmed = current.trim();
        if (trimmed) parts.push(trimmed);
        current = '';
        continue;
      }
      current += ch;
    }
    const tail = current.trim();
    if (tail) parts.push(tail);
    return parts;
  }

  function extractEmailAddress(entry) {
    const m = String(entry || '').match(/<([^<>]+)>$/);
    return (m ? m[1] : entry).trim();
  }

  function parseRecipients(raw) {
    const emailRe = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;
    const items = splitRecipientList(raw);
    const seen = new Set();
    const valid = [];
    const invalid = [];
    let duplicates = 0;

    for (const entry of items) {
      const addr = extractEmailAddress(entry);
      if (!emailRe.test(addr)) {
        invalid.push(entry);
        continue;
      }
      const key = addr.toLowerCase();
      if (seen.has(key)) {
        duplicates++;
        continue;
      }
      seen.add(key);
      valid.push(entry);
    }

    return { valid, invalid, duplicates };
  }

  function validateRecipients(raw, fieldLabel) {
    const parsed = parseRecipients(raw);
    if (parsed.invalid.length > 0) {
      return {
        value: '',
        list: [],
        error: `Niepoprawny adres e-mail w polu „${fieldLabel}”: ${parsed.invalid[0]}`,
      };
    }
    return {
      value: parsed.valid.join(', '),
      list: parsed.valid,
      error: '',
    };
  }

  function getSelectedSendMode() {
    return document.querySelector('input[name="sendMode"]:checked')?.value || 'separate';
  }

  function syncRecipientUI() {
    const parsed = parseRecipients(el.sendToInput.value);
    const isMulti = parsed.valid.length > 1;
    const isSeparate = isMulti && getSelectedSendMode() === 'separate';

    if (el.recipientSummary) {
      if (parsed.valid.length === 0 && parsed.invalid.length === 0) {
        el.recipientSummary.className = 'recipient-summary hidden';
        el.recipientSummary.textContent = '';
      } else {
        const parts = [];
        if (parsed.valid.length > 0) {
          parts.push(`Poprawne adresy: ${parsed.valid.length}`);
        }
        if (parsed.duplicates > 0) {
          parts.push(`pominięto duplikatów: ${parsed.duplicates}`);
        }
        if (parsed.invalid.length > 0) {
          parts.push(`błędne: ${parsed.invalid.join(', ')}`);
        }
        el.recipientSummary.className = 'recipient-summary';
        el.recipientSummary.style.color = parsed.invalid.length > 0 ? '#dc2626' : '';
        el.recipientSummary.textContent = parts.join(' • ');
      }
    }

    el.sendModeWrap?.classList.toggle('hidden', !isMulti);
    el.ccBccRow?.classList.toggle('hidden', isSeparate);
    el.ccBccNotice?.classList.toggle('hidden', !isSeparate);
  }

  // Komunikacja z Vercel serverless proxy (/api/gas)
  async function callGas(payload, pinOverride = null) {
    const pin = pinOverride !== null ? pinOverride : gasConfig.pin;
    if (!pin) {
      throw new Error('Najpierw wpisz hasło dostępu (APP_ACCESS_PIN) w oknie GAS.');
    }
    const res = await fetch('/api/gas', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...payload, pin }),
    });
    const text = await res.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch (_) {
      throw new Error('Endpoint /api/gas nie zwrócił JSON. Sprawdź wdrożenie pliku api/gas.js na Vercelu.');
    }
    if (!res.ok || !data.ok) {
      throw new Error(data.error || `Błąd serwera (${res.status}).`);
    }
    return data;
  }

  // Pomocnik formatu <input type="datetime-local">
  function toLocalDateTimeInput(date) {
    const pad = (n) => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
  }

  function applySchedulePreset(preset) {
    const d = new Date();
    if (preset === '1h') {
      d.setHours(d.getHours() + 1, Math.ceil(d.getMinutes() / 5) * 5, 0, 0);
    } else if (preset === 'tomorrow9') {
      d.setDate(d.getDate() + 1);
      d.setHours(9, 0, 0, 0);
    } else if (preset === 'tomorrow18') {
      d.setDate(d.getDate() + 1);
      d.setHours(18, 0, 0, 0);
    } else if (preset === 'nextmon9') {
      const daysUntilMon = ((8 - d.getDay()) % 7) || 7;
      d.setDate(d.getDate() + daysUntilMon);
      d.setHours(9, 0, 0, 0);
    }
    el.sendScheduleInput.value = toLocalDateTimeInput(d);
  }

  function syncSendActionUI() {
    const action = document.querySelector('input[name="sendAction"]:checked')?.value || 'draft';
    el.scheduleFields.classList.toggle('hidden', action !== 'schedule');
    if (action === 'draft') el.executeSendBtn.textContent = 'Utwórz szkic';
    else if (action === 'send') el.executeSendBtn.textContent = 'Wyślij teraz';
    else el.executeSendBtn.textContent = 'Zaplanuj wysyłkę';
  }

  function switchSendTab(tab) {
    const isQueue = tab === 'queue';
    el.sendTabComposeBtn.classList.toggle('active', !isQueue);
    el.sendTabQueueBtn.classList.toggle('active', isQueue);
    el.sendComposePane.classList.toggle('hidden', isQueue);
    el.sendQueuePane.classList.toggle('hidden', !isQueue);
    el.sendModalFooter.classList.toggle('hidden', isQueue);
    if (isQueue) loadScheduledQueue();
  }

  async function loadScheduledQueue() {
    const reqId = ++queueRequestId;
    el.scheduledList.innerHTML = '';
    if (!gasConfig.pin) {
      setStatus(el.queueStatusBox, 'info', 'Wpisz najpierw APP_ACCESS_PIN w oknie GAS, aby zobaczyć kolejkę.');
      return;
    }

    el.refreshQueueBtn.disabled = true;
    setStatus(el.queueStatusBox, 'info', 'Pobieranie zaplanowanych wiadomości...');
    try {
      const res = await callGas({ action: 'listScheduled' });
      if (reqId !== queueRequestId) return;

      const items = Array.isArray(res.items) ? res.items : [];
      el.scheduledList.innerHTML = '';
      if (items.length === 0) {
        setStatus(el.queueStatusBox, 'ok', 'Kolejka jest pusta — brak zaplanowanych wiadomości.');
        return;
      }

      el.queueStatusBox.className = 'status-box hidden';
      items.forEach((item) => {
        const card = document.createElement('div');
        card.className = 'list-card';

        const meta = document.createElement('div');
        meta.className = 'list-card-meta';

        const title = document.createElement('div');
        title.className = 'list-card-title';
        title.textContent = item.subject || '(bez tematu)';
        const badge = document.createElement('span');
        badge.className = item.status === 'error' ? 'badge-err' : 'badge-ok';
        badge.textContent = item.status === 'error' ? 'Błąd' : 'Oczekuje';
        title.appendChild(badge);

        const sub = document.createElement('div');
        sub.className = 'list-card-sub';
        const d = item.sendAt ? new Date(item.sendAt) : null;
        const dt = d && !Number.isNaN(d.getTime())
          ? d.toLocaleString('pl-PL', { dateStyle: 'medium', timeStyle: 'short' })
          : '—';
        sub.textContent = `Do: ${item.to} • ${dt}${item.lastError ? ' • ' + item.lastError : ''}`;

        meta.append(title, sub);

        const cancelBtn = document.createElement('button');
        cancelBtn.type = 'button';
        cancelBtn.className = 'btn btn-danger btn-sm';
        cancelBtn.textContent = 'Anuluj';
        cancelBtn.addEventListener('click', async () => {
          if (!confirm(`Anulować wysyłkę „${item.subject}” do ${item.to}?`)) return;
          cancelBtn.disabled = true;
          try {
            await callGas({ action: 'cancelScheduled', id: item.id });
            toast('Anulowano zaplanowaną wiadomość.');
            loadScheduledQueue();
          } catch (err) {
            toast('Błąd: ' + err.message);
            cancelBtn.disabled = false;
          }
        });

        card.append(meta, cancelBtn);
        el.scheduledList.appendChild(card);
      });
    } catch (err) {
      if (reqId !== queueRequestId) return;
      setStatus(el.queueStatusBox, 'error', err.message);
    } finally {
      if (reqId === queueRequestId) {
        el.refreshQueueBtn.disabled = false;
      }
    }
  }

  function init() {
    el.previewFrame.addEventListener('load', () => {
      previewFrameReady = true;
      if (pendingPreviewHtml !== null && pendingPreviewHtml !== lastSrcdocHtml) {
        const latest = pendingPreviewHtml;
        pendingPreviewHtml = null;
        applyPreviewHtml(latest);
      } else {
        pendingPreviewHtml = null;
      }
    });

    populateTemplateSelect();
    buildAddBlockPopover();
    syncMetaInputs();

    if (el.metaSubject) {
      el.metaSubject.addEventListener('input', () => {
        docState.subject = el.metaSubject.value;
        updatePreviewAndPersist();
      });
    }
    if (el.metaPreheader) {
      el.metaPreheader.addEventListener('input', () => {
        docState.preheader = el.metaPreheader.value;
        updatePreviewAndPersist();
      });
    }

    el.newFromTemplateBtn.addEventListener('click', () => {
      const val = el.templateSelect.value;
      if (val.startsWith('builtin:')) {
        const key = val.replace('builtin:', '');
        if (window.EMAIL_TEMPLATES[key]) {
          loadTemplateObject(window.EMAIL_TEMPLATES[key], BUILTIN_LABELS[key] || key);
        }
      } else if (val.startsWith('custom:')) {
        const id = val.replace('custom:', '');
        const found = customTemplates.find((t) => t.id === id);
        if (found) loadTemplateObject(found.data, found.name);
      }
    });

    el.openTemplatesBtn.addEventListener('click', () => {
      renderCustomTemplatesList();
      el.newTemplateNameInput.value = docState.subject ? docState.subject.slice(0, 40) : '';
      openModal('templatesModal');
    });

    el.saveNewTemplateBtn.addEventListener('click', () => {
      const name = el.newTemplateNameInput.value.trim();
      if (!name) {
        el.newTemplateNameInput.focus();
        return toast('Wpisz nazwę szablonu.');
      }
      const newTpl = {
        id: uid('tpl'),
        name,
        updatedAt: new Date().toISOString(),
        data: clone(docState),
      };
      customTemplates.unshift(newTpl);
      saveCustomTemplates();
      populateTemplateSelect();
      el.templateSelect.value = `custom:${newTpl.id}`;
      el.newTemplateNameInput.value = '';
      renderCustomTemplatesList();
      toast(`Zapisano szablon „${name}”.`);
    });

    el.exportTemplatesBtn.addEventListener('click', () => {
      downloadBlob(
        JSON.stringify(customTemplates, null, 2),
        'application/json;charset=utf-8',
        `mail-studio-szablony-${Date.now()}.json`
      );
    });

    el.importTemplatesInput.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const parsed = JSON.parse(await file.text());
        if (!Array.isArray(parsed)) throw new Error('Plik musi zawierać listę szablonów.');
        let added = 0;
        parsed.forEach((tpl) => {
          if (tpl && tpl.name && tpl.data && Array.isArray(tpl.data.blocks) && tpl.data.theme) {
            const cleanData = clone(tpl.data);
            cleanData.blocks = ensureUniqueBlockIds(cleanData.blocks);
            customTemplates.push({
              id: uid('tpl'),
              name: String(tpl.name),
              updatedAt: tpl.updatedAt || new Date().toISOString(),
              data: cleanData,
            });
            added++;
          }
        });
        saveCustomTemplates();
        populateTemplateSelect();
        renderCustomTemplatesList();
        toast(`Zaimportowano ${added} szablonów.`);
      } catch (err) {
        toast('Błąd importu szablonów: ' + err.message);
      }
      e.target.value = '';
    });

    // Popover dodawania bloków
    el.addBlockTrigger.addEventListener('click', (e) => {
      e.stopPropagation();
      el.addBlockPopover.classList.toggle('hidden');
    });
    document.addEventListener('click', (e) => {
      if (
        !el.addBlockPopover.classList.contains('hidden') &&
        !el.addBlockPopover.contains(e.target) &&
        !el.addBlockTrigger.contains(e.target)
      ) {
        el.addBlockPopover.classList.add('hidden');
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      if (!el.addBlockPopover.classList.contains('hidden')) {
        el.addBlockPopover.classList.add('hidden');
        return;
      }
      const openModals = [...document.querySelectorAll('.modal-backdrop:not(.hidden)')];
      if (openModals.length > 0) {
        openModals[openModals.length - 1].classList.add('hidden');
      }
    });

    el.tabBlockBtn.addEventListener('click', () => {
      rightTab = 'block';
      renderTabs();
      renderInspector();
    });
    el.tabGlobalBtn.addEventListener('click', () => {
      rightTab = 'global';
      renderTabs();
      renderInspector();
    });

    el.previewDesktopBtn.addEventListener('click', () => {
      el.previewShell.classList.remove('mobile');
      el.previewShell.classList.add('desktop');
      el.previewDesktopBtn.classList.add('active');
      el.previewMobileBtn.classList.remove('active');
    });
    el.previewMobileBtn.addEventListener('click', () => {
      el.previewShell.classList.remove('desktop');
      el.previewShell.classList.add('mobile');
      el.previewMobileBtn.classList.add('active');
      el.previewDesktopBtn.classList.remove('active');
    });

    el.toggleSignaturePreview.addEventListener('change', () => {
      if (el.toggleSignaturePreview.checked && !cachedSignatureHtml) {
        toast('Najpierw pobierz podpis w oknie GAS („Testuj i pobierz podpis”).');
      }
      updatePreviewAndPersist();
    });

    el.copyHtmlBtn.addEventListener('click', async () => {
      const ok = await copyTextSafe(renderEmailHtml(docState));
      toast(ok ? 'Skopiowano kod HTML do schowka!' : 'Nie udało się skopiować HTML — użyj przycisku „Kod”.');
    });

    el.copyVisualBtn.addEventListener('click', async () => {
      try {
        if (typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) {
          throw new Error('Brak wsparcia ClipboardItem');
        }
        await navigator.clipboard.write([
          new ClipboardItem({
            'text/html': new Blob([renderEmailHtml(docState)], { type: 'text/html' }),
            'text/plain': new Blob([renderPlainText(docState)], { type: 'text/plain' }),
          }),
        ]);
        toast('Skopiowano widok! Możesz wkleić bezpośrednio w Gmailu (Cmd/Ctrl+V).');
      } catch (_) {
        toast('Użyj przycisku „Wyślij → Szkic”, aby zachować 100% wyglądu.');
      }
    });

    el.showHtmlBtn.addEventListener('click', () => {
      el.htmlOutputArea.value = renderEmailHtml(docState);
      openModal('htmlModal');
    });
    el.copyModalHtmlBtn.addEventListener('click', async () => {
      const ok = await copyTextSafe(el.htmlOutputArea.value);
      toast(ok ? 'Skopiowano kod HTML!' : 'Zaznacz tekst ręcznie i skopiuj (Cmd/Ctrl+C).');
    });

    el.downloadHtmlBtn.addEventListener('click', () => {
      downloadBlob(renderEmailHtml(docState), 'text/html;charset=utf-8', `mail-${Date.now()}.html`);
    });

    el.exportJsonBtn.addEventListener('click', () => {
      downloadBlob(JSON.stringify(docState, null, 2), 'application/json;charset=utf-8', `mail-studio-projekt-${Date.now()}.json`);
    });

    el.importJsonInput.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const parsed = JSON.parse(await file.text());
        if (!parsed || !Array.isArray(parsed.blocks) || !parsed.theme) throw new Error('Zły format pliku.');
        loadTemplateObject(parsed, 'projekt JSON');
      } catch (err) {
        toast('Nie udało się wczytać JSON: ' + err.message);
      }
      e.target.value = '';
    });

    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
    });
    document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) backdrop.classList.add('hidden');
      });
    });

    el.openSettingsBtn.addEventListener('click', () => {
      el.gasPinInput.value = gasConfig.pin || '';
      el.gasRememberPinInput.checked = Boolean(gasConfig.rememberPin);
      el.gasSenderNameInput.value = gasConfig.senderName || '';
      el.gasFromAliasInput.value = gasConfig.fromAlias || '';
      el.gasTestResult.className = 'status-box hidden';
      openModal('settingsModal');
    });

    el.saveGasBtn.addEventListener('click', () => {
      const nextPin = el.gasPinInput.value.trim();
      const nextAlias = el.gasFromAliasInput.value.trim();
      if (nextPin !== (gasConfig.pin || '')) {
        cachedSenderEmail = '';
      }
      if (nextAlias.toLowerCase() !== (gasConfig.fromAlias || '').toLowerCase() || nextPin !== (gasConfig.pin || '')) {
        cachedSignatureHtml = '';
      }
      gasConfig = {
        pin: nextPin,
        rememberPin: el.gasRememberPinInput.checked,
        senderName: el.gasSenderNameInput.value.trim(),
        fromAlias: nextAlias,
      };
      saveGasConfig();
      updatePreviewAndPersist();
      toast('Zapisano ustawienia w przeglądarce.');
      closeModal('settingsModal');
    });

    el.testGasBtn.addEventListener('click', async () => {
      const candidatePin = el.gasPinInput.value.trim();
      const candidateRemember = el.gasRememberPinInput.checked;
      const candidateSenderName = el.gasSenderNameInput.value.trim();
      const candidateAlias = el.gasFromAliasInput.value.trim();

      el.testGasBtn.disabled = true;
      setStatus(el.gasTestResult, 'info', 'Łączenie z /api/gas...');
      try {
        const res = await callGas({ action: 'getSignature', fromAlias: candidateAlias }, candidatePin);
        gasConfig = {
          pin: candidatePin,
          rememberPin: candidateRemember,
          senderName: candidateSenderName,
          fromAlias: candidateAlias,
        };
        saveGasConfig();
        cachedSignatureHtml = res.signature || '';
        cachedSenderEmail = res.email || '';
        const aliasInfo = res.email ? `Zalogowano jako: ${res.email}. ` : '';
        const sigInfo = cachedSignatureHtml
          ? 'Pobrano Twój podpis HTML z Gmail API!'
          : res.warning || 'Połączono, ale nie znaleziono podpisu dla tego aliasu.';
        setStatus(el.gasTestResult, 'ok', aliasInfo + sigInfo);
        updatePreviewAndPersist();
      } catch (err) {
        setStatus(el.gasTestResult, 'error', err.message);
      } finally {
        el.testGasBtn.disabled = false;
      }
    });

    // Send / Schedule modal
    el.openSendModalBtn.addEventListener('click', () => {
      el.sendSubjectInput.value = docState.subject || '';
      el.sendNameInput.value = gasConfig.senderName || '';
      el.sendStatusBox.className = 'status-box hidden';

      const currentSchedule = el.sendScheduleInput.value;
      const existingDate = currentSchedule ? new Date(currentSchedule) : null;
      if (!existingDate || Number.isNaN(existingDate.getTime()) || existingDate.getTime() < Date.now() + 60 * 1000) {
        applySchedulePreset('1h');
      }

      syncRecipientUI();
      switchSendTab('compose');
      syncSendActionUI();
      openModal('sendModal');
    });

    el.sendToInput.addEventListener('input', syncRecipientUI);
    document.querySelectorAll('input[name="sendMode"]').forEach((radio) => {
      radio.addEventListener('change', syncRecipientUI);
    });

    el.sendTabComposeBtn.addEventListener('click', () => switchSendTab('compose'));
    el.sendTabQueueBtn.addEventListener('click', () => switchSendTab('queue'));
    el.refreshQueueBtn.addEventListener('click', () => loadScheduledQueue());

    document.querySelectorAll('input[name="sendAction"]').forEach((radio) => {
      radio.addEventListener('change', syncSendActionUI);
    });
    document.querySelectorAll('[data-preset]').forEach((btn) => {
      btn.addEventListener('click', () => applySchedulePreset(btn.dataset.preset));
    });

    el.executeSendBtn.addEventListener('click', async () => {
      const toCheck = validateRecipients(el.sendToInput.value, 'Do');
      if (toCheck.error || toCheck.list.length === 0) {
        return setStatus(el.sendStatusBox, 'error', toCheck.error || 'Podaj adres odbiorcy.');
      }

      const isMulti = toCheck.list.length > 1;
      const sendMode = isMulti ? getSelectedSendMode() : 'single';

      let ccValue = '';
      let bccValue = '';
      if (sendMode !== 'separate') {
        const ccCheck = validateRecipients(el.sendCcInput.value, 'DW / CC');
        if (ccCheck.error) return setStatus(el.sendStatusBox, 'error', ccCheck.error);
        const bccCheck = validateRecipients(el.sendBccInput.value, 'UDW / BCC');
        if (bccCheck.error) return setStatus(el.sendStatusBox, 'error', bccCheck.error);
        ccValue = ccCheck.value;
        bccValue = bccCheck.value;
      }

      const replyToCheck = validateRecipients(el.sendReplyToInput.value, 'Reply-To');
      if (replyToCheck.error) return setStatus(el.sendStatusBox, 'error', replyToCheck.error);

      const subject = el.sendSubjectInput.value.trim();
      if (!subject) return setStatus(el.sendStatusBox, 'error', 'Podaj temat wiadomości.');

      const action = document.querySelector('input[name="sendAction"]:checked')?.value || 'draft';
      const browserTz = (() => {
        try {
          return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Warsaw';
        } catch (_) {
          return 'Europe/Warsaw';
        }
      })();

      const basePayload = {
        action,
        replyTo: replyToCheck.value,
        senderName: el.sendNameInput.value.trim(),
        fromAlias: gasConfig.fromAlias || '',
        subject,
        htmlBody: renderEmailHtml(docState),
        plainText: renderPlainText(docState),
        includeSignature: el.sendIncludeSigInput.checked,
        maxWidth: docState.theme?.maxWidth || 600,
        timeZone: browserTz,
      };

      if (action === 'schedule') {
        const localVal = el.sendScheduleInput.value;
        if (!localVal) return setStatus(el.sendStatusBox, 'error', 'Wybierz datę i godzinę wysyłki.');
        const sendDate = new Date(localVal);
        if (Number.isNaN(sendDate.getTime()) || sendDate.getTime() < Date.now() + 60 * 1000) {
          return setStatus(el.sendStatusBox, 'error', 'Wybierz termin przynajmniej za 1 minutę od teraz.');
        }
        basePayload.sendAtIso = sendDate.toISOString();
      }

      el.executeSendBtn.disabled = true;

      try {
        if (sendMode === 'separate') {
          const total = toCheck.list.length;
          let succeeded = 0;
          const failed = [];
          const warnings = new Set();

          for (let i = 0; i < total; i++) {
            const recipient = toCheck.list[i];
            setStatus(
              el.sendStatusBox,
              'info',
              action === 'draft'
                ? `Tworzenie szkiców (${i + 1}/${total})...`
                : action === 'schedule'
                  ? `Planowanie wysyłki (${i + 1}/${total})...`
                  : `Wysyłanie (${i + 1}/${total})...`
            );
            try {
              const res = await callGas({
                ...basePayload,
                to: recipient,
                cc: '',
                bcc: '',
              });
              succeeded++;
              if (res.warning) warnings.add(res.warning);
            } catch (err) {
              failed.push(`${recipient} (${err.message})`);
            }
          }

          const warnSuffix = warnings.size ? ` (${[...warnings].join(' ')})` : '';
          if (failed.length === 0) {
            const verb = action === 'draft' ? 'Utworzono szkice' : action === 'schedule' ? 'Zaplanowano wiadomości' : 'Wysłano wiadomości';
            setStatus(el.sendStatusBox, 'ok', `${verb}: ${succeeded}/${total}.${warnSuffix}`);
          } else {
            setStatus(el.sendStatusBox, 'error', `Powodzenie: ${succeeded}/${total}. Błędy: ${failed.join('; ')}${warnSuffix}`);
          }
          return;
        }

        let targetTo = toCheck.value;
        let targetBcc = bccValue;

        if (sendMode === 'bcc') {
          let selfEmail = gasConfig.fromAlias || cachedSenderEmail;
          if (!selfEmail) {
            setStatus(el.sendStatusBox, 'info', 'Sprawdzanie adresu nadawcy...');
            const sigRes = await callGas({ action: 'getSignature', fromAlias: gasConfig.fromAlias || '' });
            cachedSenderEmail = sigRes.email || '';
            if (!cachedSignatureHtml && sigRes.signature) cachedSignatureHtml = sigRes.signature;
            selfEmail = cachedSenderEmail;
          }
          if (!selfEmail) {
            return setStatus(el.sendStatusBox, 'error', 'Nie udało się ustalić Twojego adresu nadawcy dla trybu UDW. Uruchom najpierw „Testuj i pobierz podpis” w oknie GAS.');
          }
          const combinedBcc = parseRecipients([...toCheck.list, ...splitRecipientList(bccValue)].join(', '));
          targetTo = selfEmail;
          targetBcc = combinedBcc.valid.join(', ');
        }

        setStatus(
          el.sendStatusBox,
          'info',
          action === 'draft'
            ? 'Tworzenie szkicu w Gmailu...'
            : action === 'schedule'
              ? 'Planowanie wiadomości w kolejce GAS...'
              : 'Wysyłanie wiadomości...'
        );

        const res = await callGas({
          ...basePayload,
          to: targetTo,
          cc: ccValue,
          bcc: targetBcc,
        });
        setStatus(el.sendStatusBox, 'ok', res.message + (res.warning ? ` (${res.warning})` : ''));
      } catch (err) {
        setStatus(el.sendStatusBox, 'error', err.message);
      } finally {
        el.executeSendBtn.disabled = false;
      }
    });

    updateGasIndicator();
    renderBlockList();
    renderInspector();
    updatePreviewAndPersist();
    refreshIcons();
  }

  init();
})();
