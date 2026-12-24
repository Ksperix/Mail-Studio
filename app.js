(() => {
  const STATE_KEY = 'mailStudioState_v1';
  const GAS_KEY = 'mailStudioGas_v2';
  const PIN_SESSION_KEY = 'mailStudioPin_v1';

  const { BLOCK_TYPES, clone, uid, renderEmailHtml, renderPlainText } = window.EmailBlocks;

  let docState = loadState();
  let gasConfig = loadGasConfig();
  let selectedBlockId = docState.blocks[0]?.id || null;
  let rightTab = 'block';
  let cachedSignatureHtml = '';

  const el = {
    templateSelect: document.getElementById('templateSelect'),
    newFromTemplateBtn: document.getElementById('newFromTemplateBtn'),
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
    addBlockSelect: document.getElementById('addBlockSelect'),
    addBlockBtn: document.getElementById('addBlockBtn'),
    exportJsonBtn: document.getElementById('exportJsonBtn'),
    importJsonInput: document.getElementById('importJsonInput'),
    metaSubject: document.getElementById('metaSubject'),
    metaPreheader: document.getElementById('metaPreheader'),
    previewShell: document.getElementById('previewShell'),
    previewFrame: document.getElementById('previewFrame'),
    tabBlockBtn: document.getElementById('tabBlockBtn'),
    tabGlobalBtn: document.getElementById('tabGlobalBtn'),
    inspectorBody: document.getElementById('inspectorBody'),
    gasPinInput: document.getElementById('gasPinInput'),
    gasRememberPinInput: document.getElementById('gasRememberPinInput'),
    gasSenderNameInput: document.getElementById('gasSenderNameInput'),
    gasFromAliasInput: document.getElementById('gasFromAliasInput'),
    testGasBtn: document.getElementById('testGasBtn'),
    saveGasBtn: document.getElementById('saveGasBtn'),
    gasTestResult: document.getElementById('gasTestResult'),
    sendToInput: document.getElementById('sendToInput'),
    sendCcInput: document.getElementById('sendCcInput'),
    sendBccInput: document.getElementById('sendBccInput'),
    sendReplyToInput: document.getElementById('sendReplyToInput'),
    sendNameInput: document.getElementById('sendNameInput'),
    sendSubjectInput: document.getElementById('sendSubjectInput'),
    sendIncludeSigInput: document.getElementById('sendIncludeSigInput'),
    executeSendBtn: document.getElementById('executeSendBtn'),
    sendStatusBox: document.getElementById('sendStatusBox'),
    htmlOutputArea: document.getElementById('htmlOutputArea'),
    copyModalHtmlBtn: document.getElementById('copyModalHtmlBtn'),
    toastContainer: document.getElementById('toastContainer'),
  };

  function loadState() {
    try {
      const raw = localStorage.getItem(STATE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.blocks) && parsed.theme) return parsed;
      }
    } catch (_) {}
    return clone(window.EMAIL_TEMPLATES.angel_update);
  }

  function saveState() {
    try {
      localStorage.setItem(STATE_KEY, JSON.stringify(docState));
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
    localStorage.setItem(GAS_KEY, JSON.stringify(toStore));
    updateGasIndicator();
  }

  function updateGasIndicator() {
    el.gasStatusDot.classList.toggle('ok', Boolean(gasConfig.pin));
  }

  function toast(message) {
    const node = document.createElement('div');
    node.className = 'toast';
    node.textContent = message;
    el.toastContainer.appendChild(node);
    setTimeout(() => node.remove(), 3000);
  }

  function setStatus(box, type, text) {
    box.className = `status-box ${type}`;
    box.textContent = text;
  }

  function openModal(id) {
    document.getElementById(id).classList.remove('hidden');
  }

  function closeModal(id) {
    document.getElementById(id).classList.add('hidden');
  }

  function getSelectedBlock() {
    return docState.blocks.find((b) => b.id === selectedBlockId) || null;
  }

  function updatePreviewAndPersist() {
    saveState();
    const sigHtml = el.toggleSignaturePreview.checked ? cachedSignatureHtml : '';
    const html = renderEmailHtml(docState, { signatureHtml: sigHtml });

    const frame = el.previewFrame;
    const prevDoc = frame.contentDocument;
    if (prevDoc && prevDoc.body && frame.dataset.initialized === '1') {
      const scrollY = frame.contentWindow?.scrollY || 0;
      const bodyMatch = html.match(/<body[^>]*>([\s\S]*)<\/body>/i);
      const outerBg = docState.theme.outerBg || '#f4f6fb';
      prevDoc.body.style.backgroundColor = outerBg;
      if (bodyMatch) prevDoc.body.innerHTML = bodyMatch[1];
      frame.contentWindow?.scrollTo(0, scrollY);
    } else {
      frame.dataset.initialized = '1';
      frame.srcdoc = html;
    }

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

      const info = document.createElement('div');
      info.className = 'block-item-info';

      const typeLabel = document.createElement('div');
      typeLabel.className = 'block-type';
      typeLabel.textContent = `${meta.icon} ${meta.label}`;

      const snippet = document.createElement('div');
      snippet.className = 'block-snippet';
      snippet.textContent = meta.snippet(b) || '—';

      info.append(typeLabel, snippet);

      const actions = document.createElement('div');
      actions.className = 'block-actions';

      const mkBtn = (txt, title, cls, handler) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `mini-btn ${cls || ''}`;
        btn.title = title;
        btn.textContent = txt;
        btn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          handler();
        });
        return btn;
      };

      actions.append(
        mkBtn('↑', 'Przesuń wyżej', '', () => moveBlock(idx, -1)),
        mkBtn('↓', 'Przesuń niżej', '', () => moveBlock(idx, 1)),
        mkBtn('⧉', 'Duplikuj', '', () => duplicateBlock(idx)),
        mkBtn('✕', 'Usuń', 'danger', () => deleteBlock(idx))
      );

      card.addEventListener('click', () => {
        selectedBlockId = b.id;
        rightTab = 'block';
        renderTabs();
        renderBlockList();
        renderInspector();
      });

      card.append(info, actions);
      el.blockList.appendChild(card);
    });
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

  function makeTextArea(value, onInput, rows = 3) {
    const ta = document.createElement('textarea');
    ta.rows = rows;
    ta.value = value ?? '';
    ta.addEventListener('input', () => {
      onInput(ta.value);
      updatePreviewAndPersist();
    });
    return ta;
  }

  function makeNumberInput(value, onInput, min = 0, max = 999) {
    const inp = document.createElement('input');
    inp.type = 'number';
    inp.min = String(min);
    inp.max = String(max);
    inp.value = String(value ?? 0);
    inp.addEventListener('input', () => {
      onInput(Number(inp.value) || 0);
      updatePreviewAndPersist();
    });
    return inp;
  }

  function makeColorField(labelText, value, onInput) {
    const wrap = document.createElement('div');
    wrap.className = 'field';
    const span = document.createElement('span');
    span.textContent = labelText;

    const row = document.createElement('div');
    row.className = 'color-field';

    const picker = document.createElement('input');
    picker.type = 'color';
    picker.value = /^#[0-9a-fA-F]{6}$/.test(value || '') ? value : '#2d55d4';

    const hex = document.createElement('input');
    hex.type = 'text';
    hex.value = value || '';

    picker.addEventListener('input', () => {
      hex.value = picker.value;
      onInput(picker.value);
      updatePreviewAndPersist();
    });
    hex.addEventListener('input', () => {
      if (/^#[0-9a-fA-F]{6}$/.test(hex.value)) picker.value = hex.value;
      onInput(hex.value);
      updatePreviewAndPersist();
    });

    row.append(picker, hex);
    wrap.append(span, row);
    return wrap;
  }

  function makeSelect(options, value, onChange) {
    const sel = document.createElement('select');
    for (const [val, lbl] of options) {
      const opt = document.createElement('option');
      opt.value = val;
      opt.textContent = lbl;
      if (val === value) opt.selected = true;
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

  function makeRow(a, b) {
    const r = document.createElement('div');
    r.className = 'field-row';
    r.append(a, b);
    return r;
  }

  function renderTabs() {
    el.tabBlockBtn.classList.toggle('active', rightTab === 'block');
    el.tabGlobalBtn.classList.toggle('active', rightTab === 'global');
  }

  function renderInspector() {
    const root = el.inspectorBody;
    root.innerHTML = '';

    if (rightTab === 'global') {
      const t = docState.theme;
      root.append(
        makeColorField('Tło zewnętrzne maila', t.outerBg, (v) => (t.outerBg = v)),
        makeColorField('Tło głównej karty', t.cardBg, (v) => (t.cardBg = v)),
        makeColorField('Kolor ramki karty', t.cardBorder, (v) => (t.cardBorder = v)),
        makeRow(
          makeField('Szerokość (px)', makeNumberInput(t.maxWidth, (v) => (t.maxWidth = v), 360, 760)),
          makeField('Zaokrąglenie (px)', makeNumberInput(t.cardRadius, (v) => (t.cardRadius = v), 0, 40))
        ),
        makeRow(
          makeField('Odstęp boczny (px)', makeNumberInput(t.sidePad, (v) => (t.sidePad = v), 10, 64)),
          makeField('Góra karty (px)', makeNumberInput(t.cardPadTop, (v) => (t.cardPadTop = v), 0, 80))
        ),
        makeField('Dół karty (px, gdy brak stopki blokowej)', makeNumberInput(t.cardPadBottom, (v) => (t.cardPadBottom = v), 0, 80)),
        makeField(
          'Czcionka bezpieczna dla maila',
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
      );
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

    const hint = (txt) => {
      const p = document.createElement('p');
      p.className = 'hint';
      p.textContent = txt;
      return p;
    };

    const alignOpts = [['left', 'Lewo'], ['center', 'Środek'], ['right', 'Prawo']];

    switch (b.type) {
      case 'eyebrow':
        root.append(
          makeField('Tekst etykiety', makeTextInput(b.text, (v) => (b.text = v))),
          makeRow(
            makeColorField('Kolor', b.color, (v) => (b.color = v)),
            makeField('Wyrównanie', makeSelect(alignOpts, b.align, (v) => (b.align = v)))
          ),
          makeField('Rozmiar (px)', makeNumberInput(b.size, (v) => (b.size = v), 9, 20))
        );
        break;

      case 'heading':
        root.append(
          makeField('Treść nagłówka', makeTextInput(b.text, (v) => (b.text = v))),
          makeRow(
            makeField('Poziom', makeSelect([['h1', 'H1 (bardzo gruby)'], ['h2', 'H2 (sekcja)']], b.level, (v) => (b.level = v))),
            makeField('Wyrównanie', makeSelect(alignOpts, b.align, (v) => (b.align = v)))
          ),
          makeRow(
            makeField('Rozmiar (px)', makeNumberInput(b.size, (v) => (b.size = v), 14, 48)),
            makeColorField('Kolor', b.color, (v) => (b.color = v))
          )
        );
        break;

      case 'text':
      case 'note':
        root.append(
          makeField('Treść', makeTextArea(b.text, (v) => (b.text = v), 5)),
          hint('Formatowanie: **pogrubienie**, *kursywa*, [tekst linku](https://... lub mailto:...)'),
          makeRow(
            makeField('Rozmiar (px)', makeNumberInput(b.size, (v) => (b.size = v), 10, 24)),
            makeField('Wyrównanie', makeSelect(alignOpts, b.align, (v) => (b.align = v)))
          ),
          makeRow(
            makeColorField('Kolor tekstu', b.color, (v) => (b.color = v)),
            makeColorField('Kolor linku', b.linkColor, (v) => (b.linkColor = v))
          )
        );
        break;

      case 'heroCard':
        root.append(
          makeField('Mała etykieta nad wartością', makeTextInput(b.label, (v) => (b.label = v))),
          makeField('Główny tekst (duży)', makeTextInput(b.value, (v) => (b.value = v))),
          makeField('Podpis pod tekstem (opcjonalnie)', makeTextInput(b.subtext, (v) => (b.subtext = v))),
          makeColorField('Tło karty', b.bg, (v) => (b.bg = v)),
          makeRow(
            makeColorField('Kolor etykiety', b.labelColor, (v) => (b.labelColor = v)),
            makeColorField('Kolor tekstu', b.valueColor, (v) => (b.valueColor = v))
          ),
          makeField('Zaokrąglenie (px)', makeNumberInput(b.radius, (v) => (b.radius = v), 0, 32))
        );
        break;

      case 'infoCard':
        root.append(
          makeField('Etykieta', makeTextInput(b.label, (v) => (b.label = v))),
          makeField('Treść karty', makeTextArea(b.text, (v) => (b.text = v), 4)),
          makeRow(
            makeColorField('Tło karty', b.bg, (v) => (b.bg = v)),
            makeColorField('Ramka', b.borderColor, (v) => (b.borderColor = v))
          ),
          makeRow(
            makeColorField('Kolor etykiety', b.labelColor, (v) => (b.labelColor = v)),
            makeColorField('Kolor tekstu', b.textColor, (v) => (b.textColor = v))
          ),
          makeField('Zaokrąglenie (px)', makeNumberInput(b.radius, (v) => (b.radius = v), 0, 32))
        );
        break;

      case 'scheduleBox': {
        root.append(
          makeField('Etykieta górna', makeTextInput(b.eyebrow, (v) => (b.eyebrow = v))),
          makeField('Nagłówek bloku', makeTextInput(b.title, (v) => (b.title = v))),
          makeRow(
            makeColorField('Tło całego bloku', b.boxBg, (v) => (b.boxBg = v)),
            makeField('Zaokrąglenie (px)', makeNumberInput(b.radius, (v) => (b.radius = v), 0, 32))
          ),
          makeCheckbox('Pokaż górny ciemny pasek', b.showTopBar, (v) => (b.showTopBar = v)),
          makeColorField('Kolor paska', b.topBarColor, (v) => (b.topBarColor = v))
        );

        const listHeader = document.createElement('div');
        listHeader.className = 'subcard-head';
        const lbl = document.createElement('span');
        lbl.textContent = `POZYCJE (${(b.items || []).length})`;
        const addBtn = document.createElement('button');
        addBtn.type = 'button';
        addBtn.className = 'btn btn-secondary btn-sm';
        addBtn.textContent = '+ Dodaj kartę';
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
          renderInspector();
          updatePreviewAndPersist();
        });
        listHeader.append(lbl, addBtn);
        root.appendChild(listHeader);

        (b.items || []).forEach((item, idx) => {
          const box = document.createElement('div');
          box.className = 'subcard-editor';

          const head = document.createElement('div');
          head.className = 'subcard-head';
          const hTitle = document.createElement('span');
          hTitle.textContent = `Karta #${idx + 1}`;
          const hActions = document.createElement('div');
          hActions.style.display = 'flex';
          hActions.style.gap = '4px';

          const del = document.createElement('button');
          del.type = 'button';
          del.className = 'btn btn-danger btn-sm';
          del.textContent = 'Usuń';
          del.addEventListener('click', () => {
            b.items.splice(idx, 1);
            renderInspector();
            updatePreviewAndPersist();
          });
          hActions.appendChild(del);
          head.append(hTitle, hActions);

          box.append(
            head,
            makeRow(
              makeField('Dzień (np. CZW)', makeTextInput(item.dayLabel, (v) => (item.dayLabel = v))),
              makeField('Numer (np. 24)', makeTextInput(item.dayNum, (v) => (item.dayNum = v)))
            ),
            makeRow(
              makeColorField('Kolor plakietki', item.badgeColor, (v) => (item.badgeColor = v)),
              makeField('Emoji / ikona', makeTextInput(item.icon, (v) => (item.icon = v)))
            ),
            makeField('Kategoria', makeTextInput(item.category, (v) => (item.category = v))),
            makeField('Opis / tytuł', makeTextArea(item.title, (v) => (item.title = v), 2)),
            makeCheckbox('Wyróżnij kremowym tłem', item.highlight, (v) => (item.highlight = v))
          );
          root.appendChild(box);
        });
        break;
      }

      case 'button':
        root.append(
          makeField('Tekst przycisku', makeTextInput(b.label, (v) => (b.label = v))),
          makeField('Link (https:// lub mailto:)', makeTextInput(b.url, (v) => (b.url = v))),
          makeRow(
            makeColorField('Tło', b.bg, (v) => (b.bg = v)),
            makeColorField('Tekst', b.textColor, (v) => (b.textColor = v))
          ),
          makeRow(
            makeField('Wyrównanie', makeSelect(alignOpts, b.align, (v) => (b.align = v))),
            makeField('Zaokrąglenie (px)', makeNumberInput(b.radius, (v) => (b.radius = v), 0, 32))
          )
        );
        break;

      case 'divider':
        root.append(makeColorField('Kolor linii', b.color, (v) => (b.color = v)));
        break;

      case 'signoff':
        root.append(
          makeField('Linia pogrubiona', makeTextInput(b.lead, (v) => (b.lead = v))),
          makeField('Podpis poniżej', makeTextInput(b.name, (v) => (b.name = v))),
          makeRow(
            makeColorField('Kolor 1. linii', b.leadColor, (v) => (b.leadColor = v)),
            makeColorField('Kolor 2. linii', b.nameColor, (v) => (b.nameColor = v))
          ),
          makeField('Wyrównanie', makeSelect(alignOpts, b.align, (v) => (b.align = v)))
        );
        break;

      case 'footerBox':
        root.append(
          makeField('Nazwa / Nagłówek stopki', makeTextInput(b.title, (v) => (b.title = v))),
          makeField('Treść (nowa linia = Enter)', makeTextArea(b.lines, (v) => (b.lines = v), 3)),
          makeField('Tekst linku (opcjonalnie)', makeTextInput(b.linkLabel, (v) => (b.linkLabel = v))),
          makeField('URL linku', makeTextInput(b.linkUrl, (v) => (b.linkUrl = v))),
          makeRow(
            makeColorField('Tło stopki', b.bg, (v) => (b.bg = v)),
            makeColorField('Kolor tekstu', b.textColor, (v) => (b.textColor = v))
          ),
          makeCheckbox('Przyklej do dolnej krawędzi karty', b.flush, (v) => (b.flush = v))
        );
        break;

      case 'footerMuted':
        root.append(
          makeField('Tekst stopki', makeTextArea(b.text, (v) => (b.text = v), 2)),
          makeRow(
            makeColorField('Kolor tekstu', b.color, (v) => (b.color = v)),
            makeField('Wyrównanie', makeSelect(alignOpts, b.align, (v) => (b.align = v)))
          )
        );
        break;
    }

    root.append(
      makeRow(
        makeField('Odstęp góra (px)', makeNumberInput(b.padTop, (v) => (b.padTop = v), 0, 80)),
        makeField('Odstęp dół (px)', makeNumberInput(b.padBottom, (v) => (b.padBottom = v), 0, 80))
      )
    );
  }

  async function callGas(payload) {
    if (!gasConfig.pin) {
      throw new Error('Najpierw wpisz hasło dostępu (APP_ACCESS_PIN) w oknie GAS.');
    }
    const res = await fetch('/api/gas', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...payload, pin: gasConfig.pin }),
    });
    const text = await res.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch (_) {
      throw new Error('Endpoint /api/gas nie zwrócił JSON. Upewnij się, że plik api/gas.js jest na Vercelu.');
    }
    if (!res.ok || !data.ok) {
      throw new Error(data.error || `Błąd serwera (${res.status}).`);
    }
    return data;
  }

  function init() {
    for (const [key, meta] of Object.entries(BLOCK_TYPES)) {
      const opt = document.createElement('option');
      opt.value = key;
      opt.textContent = `${meta.icon} ${meta.label}`;
      el.addBlockSelect.appendChild(opt);
    }

    el.metaSubject.value = docState.subject || '';
    el.metaPreheader.value = docState.preheader || '';

    el.metaSubject.addEventListener('input', () => {
      docState.subject = el.metaSubject.value;
      updatePreviewAndPersist();
    });
    el.metaPreheader.addEventListener('input', () => {
      docState.preheader = el.metaPreheader.value;
      updatePreviewAndPersist();
    });

    el.newFromTemplateBtn.addEventListener('click', () => {
      const tpl = window.EMAIL_TEMPLATES[el.templateSelect.value];
      if (!tpl) return;
      docState = clone(tpl);
      selectedBlockId = docState.blocks[0]?.id || null;
      el.metaSubject.value = docState.subject || '';
      el.metaPreheader.value = docState.preheader || '';
      el.previewFrame.dataset.initialized = '0';
      renderBlockList();
      renderInspector();
      updatePreviewAndPersist();
      toast('Załadowano szablon.');
    });

    el.addBlockBtn.addEventListener('click', () => {
      const type = el.addBlockSelect.value;
      const meta = BLOCK_TYPES[type];
      if (!meta) return;
      const block = meta.create();
      docState.blocks.push(block);
      selectedBlockId = block.id;
      rightTab = 'block';
      renderTabs();
      renderBlockList();
      renderInspector();
      updatePreviewAndPersist();
      toast(`Dodano: ${meta.label}`);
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
        toast('Najpierw pobierz podpis w oknie GAS ("Testuj połączenie i pobierz podpis").');
      }
      updatePreviewAndPersist();
    });

    el.copyHtmlBtn.addEventListener('click', async () => {
      const html = renderEmailHtml(docState);
      await navigator.clipboard.writeText(html);
      toast('Skopiowano kod HTML do schowka!');
    });

    el.copyVisualBtn.addEventListener('click', async () => {
      const html = renderEmailHtml(docState);
      const plain = renderPlainText(docState);
      try {
        await navigator.clipboard.write([
          new ClipboardItem({
            'text/html': new Blob([html], { type: 'text/html' }),
            'text/plain': new Blob([plain], { type: 'text/plain' }),
          }),
        ]);
        toast('Skopiowano wizualnie! Możesz wkleić bezpośrednio w Gmailu (Cmd/Ctrl+V).');
      } catch (_) {
        toast('Przeglądarka zablokowała kopiowanie wizualne — użyj przycisku "Wyślij / Szkic" przez GAS.');
      }
    });

    el.showHtmlBtn.addEventListener('click', () => {
      el.htmlOutputArea.value = renderEmailHtml(docState);
      openModal('htmlModal');
    });
    el.copyModalHtmlBtn.addEventListener('click', async () => {
      await navigator.clipboard.writeText(el.htmlOutputArea.value);
      toast('Skopiowano kod HTML!');
    });

    el.downloadHtmlBtn.addEventListener('click', () => {
      const blob = new Blob([renderEmailHtml(docState)], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `mail-${Date.now()}.html`;
      a.click();
      URL.revokeObjectURL(url);
    });

    el.exportJsonBtn.addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(docState, null, 2)], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `mail-studio-projekt-${Date.now()}.json`;
      a.click();
      URL.revokeObjectURL(url);
    });

    el.importJsonInput.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const parsed = JSON.parse(await file.text());
        if (!Array.isArray(parsed.blocks) || !parsed.theme) throw new Error('Zły format pliku.');
        docState = parsed;
        selectedBlockId = docState.blocks[0]?.id || null;
        el.metaSubject.value = docState.subject || '';
        el.metaPreheader.value = docState.preheader || '';
        el.previewFrame.dataset.initialized = '0';
        renderBlockList();
        renderInspector();
        updatePreviewAndPersist();
        toast('Zaimportowano projekt JSON.');
      } catch (err) {
        toast('Nie udało się wczytać pliku JSON: ' + err.message);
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
      gasConfig = {
        pin: el.gasPinInput.value.trim(),
        rememberPin: el.gasRememberPinInput.checked,
        senderName: el.gasSenderNameInput.value.trim(),
        fromAlias: el.gasFromAliasInput.value.trim(),
      };
      saveGasConfig();
      toast('Zapisano ustawienia w przeglądarce.');
      closeModal('settingsModal');
    });

    el.testGasBtn.addEventListener('click', async () => {
      gasConfig = {
        pin: el.gasPinInput.value.trim(),
        rememberPin: el.gasRememberPinInput.checked,
        senderName: el.gasSenderNameInput.value.trim(),
        fromAlias: el.gasFromAliasInput.value.trim(),
      };
      saveGasConfig();
      setStatus(el.gasTestResult, 'info', 'Łączenie z /api/gas...');
      try {
        const res = await callGas({ action: 'getSignature', fromAlias: gasConfig.fromAlias });
        cachedSignatureHtml = res.signature || '';
        const aliasInfo = res.email ? `Zalogowano jako: ${res.email}. ` : '';
        const sigInfo = cachedSignatureHtml
          ? 'Pobrano Twój podpis HTML z Gmail API!'
          : res.warning || 'Połączono, ale nie znaleziono podpisu dla tego aliasu.';
        setStatus(el.gasTestResult, 'ok', aliasInfo + sigInfo);
        updatePreviewAndPersist();
      } catch (err) {
        setStatus(el.gasTestResult, 'error', err.message);
      }
    });

    el.openSendModalBtn.addEventListener('click', () => {
      el.sendSubjectInput.value = docState.subject || '';
      el.sendNameInput.value = gasConfig.senderName || '';
      el.sendStatusBox.className = 'status-box hidden';
      openModal('sendModal');
    });

    el.executeSendBtn.addEventListener('click', async () => {
      const to = el.sendToInput.value.trim();
      const subject = el.sendSubjectInput.value.trim();
      if (!to) return setStatus(el.sendStatusBox, 'error', 'Podaj adres odbiorcy.');
      if (!subject) return setStatus(el.sendStatusBox, 'error', 'Podaj temat wiadomości.');

      const action = document.querySelector('input[name="sendAction"]:checked').value;
      el.executeSendBtn.disabled = true;
      setStatus(el.sendStatusBox, 'info', action === 'draft' ? 'Tworzenie szkicu w Gmailu...' : 'Wysyłanie wiadomości...');

      try {
        const res = await callGas({
          action,
          to,
          cc: el.sendCcInput.value.trim(),
          bcc: el.sendBccInput.value.trim(),
          replyTo: el.sendReplyToInput.value.trim(),
          senderName: el.sendNameInput.value.trim(),
          fromAlias: gasConfig.fromAlias || '',
          subject,
          htmlBody: renderEmailHtml(docState),
          plainText: renderPlainText(docState),
          includeSignature: el.sendIncludeSigInput.checked,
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
  }

  init();
})();
