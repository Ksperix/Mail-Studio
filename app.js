<!DOCTYPE html>
<html lang="pl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Mail Studio — Wizualny Edytor HTML</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Lexend:wght@600;700;800&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="styles.css" />
</head>
<body>
  <header class="topbar">
    <div class="brand">
      <div class="brand-badge">M</div>
      <div>
        <h1>Mail Studio</h1>
        <span class="subtitle">Wizualny edytor HTML + Gmail API</span>
      </div>
    </div>

    <div class="topbar-group">
      <select id="templateSelect" class="select-sm" title="Wybierz szablon">
        <option value="angel_update">Wzór: Aktualizacja / Karta</option>
        <option value="holiday_plan">Wzór: Plan / Newsletter</option>
        <option value="minimal">Wzór: Minimalistyczny</option>
      </select>
      <button id="newFromTemplateBtn" class="btn btn-ghost">Załaduj wzór</button>
    </div>

    <div class="topbar-group actions">
      <button id="showHtmlBtn" class="btn btn-ghost">Podgląd kodu</button>
      <button id="copyVisualBtn" class="btn btn-ghost" title="Kopiuj do bezpośredniego wklejenia w Gmailu">Kopiuj wizualnie</button>
      <button id="copyHtmlBtn" class="btn btn-secondary">Kopiuj HTML</button>
      <button id="downloadHtmlBtn" class="btn btn-ghost">.html</button>
      <button id="openSettingsBtn" class="btn btn-ghost">
        <span id="gasStatusDot" class="status-dot"></span>GAS
      </button>
      <button id="openSendModalBtn" class="btn btn-primary">Wyślij / Szkic</button>
    </div>
  </header>

  <main class="workspace">
    <!-- Lewy panel: lista bloków -->
    <aside class="panel panel-left">
      <div class="panel-header">
        <h2>Bloki wiadomości</h2>
        <span id="blockCount" class="pill-count">0</span>
      </div>

      <div id="blockList" class="block-list"></div>

      <div class="add-block-bar">
        <select id="addBlockSelect" class="select-sm"></select>
        <button id="addBlockBtn" class="btn btn-secondary">+ Dodaj</button>
      </div>

      <div class="panel-footer-actions">
        <button id="exportJsonBtn" class="btn btn-ghost btn-sm">Eksport JSON</button>
        <label class="btn btn-ghost btn-sm file-label">
          Import JSON
          <input type="file" id="importJsonInput" accept=".json,application/json" hidden />
        </label>
      </div>
    </aside>

    <!-- Środkowy panel: podgląd na żywo -->
    <section class="preview-area">
      <div class="preview-toolbar">
        <div class="preview-meta">
          <input id="metaSubject" type="text" placeholder="Temat wiadomości..." />
          <input id="metaPreheader" type="text" placeholder="Preheader (podgląd tekstu na liście w Gmailu)..." />
        </div>
        <div class="preview-controls">
          <label class="inline-check" title="Wymaga pobrania podpisu w ustawieniach GAS">
            <input type="checkbox" id="toggleSignaturePreview" />
            <span>Pokaż z podpisem Gmail</span>
          </label>
          <div class="segmented">
            <button id="previewDesktopBtn" class="seg-btn active">Desktop</button>
            <button id="previewMobileBtn" class="seg-btn">Mobile</button>
          </div>
        </div>
      </div>

      <div class="preview-stage">
        <div id="previewShell" class="preview-shell desktop">
          <iframe id="previewFrame" title="Podgląd wiadomości e-mail" sandbox="allow-same-origin"></iframe>
        </div>
      </div>
    </section>

    <!-- Prawy panel: inspektor bloku i stylu globalnego -->
    <aside class="panel panel-right">
      <div class="tabs">
        <button id="tabBlockBtn" class="tab active">Wybrany blok</button>
        <button id="tabGlobalBtn" class="tab">Styl globalny</button>
      </div>
      <div id="inspectorBody" class="inspector-body"></div>
    </aside>
  </main>

  <!-- Modal: Konfiguracja GAS (proxy Vercel) -->
  <div id="settingsModal" class="modal-backdrop hidden">
    <div class="modal">
      <div class="modal-header">
        <h3>Połączenie z Google Apps Script</h3>
        <button class="icon-btn" data-close-modal="settingsModal">✕</button>
      </div>
      <div class="modal-body">
        <p class="hint">
          URL i token GAS są ukryte w zmiennych środowiskowych Vercela (<code>/api/gas</code>). Tutaj wpisujesz wyłącznie swoje hasło dostępu (<code>APP_ACCESS_PIN</code>).
        </p>
        <label class="field">
          <span>Hasło dostępu (APP_ACCESS_PIN)</span>
          <input id="gasPinInput" type="password" placeholder="Wpisz hasło ustawione na Vercelu" autocomplete="current-password" />
        </label>
        <label class="inline-check">
          <input type="checkbox" id="gasRememberPinInput" />
          <span>Zapamiętaj hasło w tej przeglądarce (localStorage)</span>
        </label>
        <label class="field">
          <span>Domyślna nazwa nadawcy</span>
          <input id="gasSenderNameInput" type="text" placeholder="np. Kacper Chlanda" />
        </label>
        <label class="field">
          <span>Alias nadawcy (opcjonalnie, musi być zweryfikowany w Gmailu)</span>
          <input id="gasFromAliasInput" type="email" placeholder="np. hello@ksperix.dev (puste = domyślny)" />
        </label>
        <div id="gasTestResult" class="status-box hidden"></div>
      </div>
      <div class="modal-footer">
        <button id="testGasBtn" class="btn btn-secondary">Testuj połączenie i pobierz podpis</button>
        <button id="saveGasBtn" class="btn btn-primary">Zapisz ustawienia</button>
      </div>
    </div>
  </div>

  <!-- Modal: Wysyłka / Szkic -->
  <div id="sendModal" class="modal-backdrop hidden">
    <div class="modal">
      <div class="modal-header">
        <h3>Wyślij lub zapisz jako szkic</h3>
        <button class="icon-btn" data-close-modal="sendModal">✕</button>
      </div>
      <div class="modal-body">
        <label class="field">
          <span>Odbiorca (Do) — możesz podać kilka po przecinku</span>
          <input id="sendToInput" type="text" placeholder="odbiorca@example.com" />
        </label>
        <div class="field-row">
          <label class="field">
            <span>DW / CC (opcjonalnie)</span>
            <input id="sendCcInput" type="text" placeholder="" />
          </label>
          <label class="field">
            <span>UDW / BCC (opcjonalnie)</span>
            <input id="sendBccInput" type="text" placeholder="" />
          </label>
        </div>
        <div class="field-row">
          <label class="field">
            <span>Nazwa nadawcy</span>
            <input id="sendNameInput" type="text" placeholder="np. Kacper Chlanda" />
          </label>
          <label class="field">
            <span>Odpowiedz do (Reply-To, opcjonalnie)</span>
            <input id="sendReplyToInput" type="email" placeholder="hello@ksperix.dev" />
          </label>
        </div>
        <label class="field">
          <span>Temat wiadomości</span>
          <input id="sendSubjectInput" type="text" />
        </label>
        <label class="inline-check">
          <input type="checkbox" id="sendIncludeSigInput" checked />
          <span>Dołącz mój podpis HTML z Gmaila (przez Gmail API SendAs)</span>
        </label>
        <div class="radio-group">
          <label class="radio-card">
            <input type="radio" name="sendAction" id="sendActionDraft" value="draft" checked />
            <div>
              <strong>Utwórz Szkic (Draft)</strong>
              <span>Najbezpieczniejsze — sprawdzisz go jeszcze w Gmailu</span>
            </div>
          </label>
          <label class="radio-card">
            <input type="radio" name="sendAction" id="sendActionNow" value="send" />
            <div>
              <strong>Wyślij natychmiast</strong>
              <span>Wiadomość wyjdzie od razu na podany adres</span>
            </div>
          </label>
        </div>
        <div id="sendStatusBox" class="status-box hidden"></div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-ghost" data-close-modal="sendModal">Anuluj</button>
        <button id="executeSendBtn" class="btn btn-primary">Wykonaj</button>
      </div>
    </div>
  </div>

  <!-- Modal: Podgląd surowego kodu HTML -->
  <div id="htmlModal" class="modal-backdrop hidden">
    <div class="modal modal-wide">
      <div class="modal-header">
        <h3>Wygenerowany kod HTML (inline CSS / tabele)</h3>
        <button class="icon-btn" data-close-modal="htmlModal">✕</button>
      </div>
      <div class="modal-body">
        <textarea id="htmlOutputArea" class="code-area" readonly></textarea>
      </div>
      <div class="modal-footer">
        <button class="btn btn-ghost" data-close-modal="htmlModal">Zamknij</button>
        <button id="copyModalHtmlBtn" class="btn btn-primary">Kopiuj cały HTML</button>
      </div>
    </div>
  </div>

  <div id="toastContainer" class="toast-container"></div>

  <script src="templates.js"></script>
  <script src="blocks.js"></script>
  <script src="app.js"></script>
</body>
</html>
