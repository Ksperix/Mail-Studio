window.EmailBlocks = (() => {
  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function sanitizeUrl(url) {
    const trimmed = String(url || '').trim();
    if (/^(https?:\/\/|mailto:|tel:|#)/i.test(trimmed)) return trimmed;
    return '#';
  }

  function formatInlineMarkdown(raw, linkColor = '#2563eb') {
    const input = String(raw ?? '');
    const tokens = [];

    const withLinks = input.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, url) => {
      const safeUrl = sanitizeUrl(url);
      const idx = tokens.length;
      tokens.push(
        `<a href="${escapeHtml(safeUrl)}" style="color:${escapeHtml(linkColor)};text-decoration:underline;font-weight:600;" target="_blank" rel="noopener noreferrer">${escapeHtml(label)}</a>`
      );
      return `\u0000LINK${idx}\u0000`;
    });

    let out = escapeHtml(withLinks);
    out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    out = out.replace(/__([^_]+)__/g, '<u>$1</u>');
    out = out.replace(/\*([^*\n]+)\*/g, '<em>$1</em>');
    out = out.replace(/\r?\n/g, '<br />');
    out = out.replace(/\u0000LINK(\d+)\u0000/g, (_, idx) => tokens[Number(idx)] || '');
    return out;
  }

  function stripMarkdown(raw) {
    return String(raw ?? '')
      .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '$1 ($2)')
      .replace(/\*\*([^*]+)\*\*/g, '$1')
      .replace(/__([^_]+)__/g, '$1')
      .replace(/\*([^*\n]+)\*/g, '$1');
  }

  function uid(prefix = 'blk') {
    return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  }

  function wrapOptionalLink(html, url) {
    if (!url || !String(url).trim()) return html;
    return `<a href="${escapeHtml(sanitizeUrl(url))}" target="_blank" rel="noopener noreferrer" style="text-decoration:none;color:inherit;display:block;">${html}</a>`;
  }

  function borderCss(width, style, color) {
    const w = Number(width || 0);
    if (w <= 0 || !color) return '';
    return `border:${w}px ${escapeHtml(style || 'solid')} ${escapeHtml(color)};`;
  }

  const BLOCK_TYPES = {
    eyebrow: {
      label: 'Etykieta',
      icon: 'tag',
      group: 'Treść',
      create: () => ({
        id: uid('eye'),
        type: 'eyebrow',
        text: 'NOWOŚĆ',
        color: '#2563eb',
        size: 11,
        fontWeight: 700,
        letterSpacing: 1.3,
        lineHeight: 1.4,
        uppercase: true,
        pillBg: '',
        pillBorderColor: '',
        pillBorderWidth: 0,
        pillRadius: 999,
        pillPadY: 4,
        pillPadX: 10,
        align: 'left',
        linkUrl: '',
        padTop: 0,
        padBottom: 8,
      }),
      snippet: (b) => stripMarkdown(b.text),
    },
    pillBadge: {
      label: 'Okrągły bloczek',
      icon: 'rectangle-horizontal',
      group: 'Treść',
      create: () => ({
        id: uid('pill'),
        type: 'pillBadge',
        text: 'Ważna informacja',
        linkUrl: '',
        bg: '#eff6ff',
        textColor: '#1d4ed8',
        borderColor: '#bfdbfe',
        borderWidth: 1,
        size: 12,
        fontWeight: 700,
        letterSpacing: 0.4,
        uppercase: false,
        radius: 999,
        padY: 7,
        padX: 16,
        align: 'center',
        padTop: 4,
        padBottom: 14,
      }),
      snippet: (b) => b.text,
    },
    heading: {
      label: 'Nagłówek',
      icon: 'heading',
      group: 'Treść',
      create: () => ({
        id: uid('hd'),
        type: 'heading',
        text: 'Nowy nagłówek',
        level: 'h1',
        size: 26,
        fontWeight: 800,
        lineHeight: 1.25,
        letterSpacing: -0.3,
        color: '#0f172a',
        linkColor: '#0f172a',
        boxBg: '',
        borderWidth: 0,
        borderColor: '',
        radius: 10,
        innerPadY: 0,
        innerPadX: 0,
        align: 'left',
        linkUrl: '',
        padTop: 4,
        padBottom: 12,
      }),
      snippet: (b) => stripMarkdown(b.text),
    },
    text: {
      label: 'Akapit',
      icon: 'align-left',
      group: 'Treść',
      create: () => ({
        id: uid('txt'),
        type: 'text',
        text: 'Treść akapitu — zaznacz słowo i użyj paska powyżej, aby dodać pogrubienie lub link.',
        size: 15,
        fontWeight: 400,
        lineHeight: 1.6,
        letterSpacing: 0,
        color: '#334155',
        linkColor: '#2563eb',
        boxBg: '',
        borderWidth: 0,
        borderColor: '',
        radius: 10,
        innerPadY: 0,
        innerPadX: 0,
        align: 'left',
        padTop: 0,
        padBottom: 16,
      }),
      snippet: (b) => stripMarkdown(b.text),
    },
    image: {
      label: 'Obrazek / Logo',
      icon: 'image',
      group: 'Treść',
      create: () => ({
        id: uid('img'),
        type: 'image',
        url: 'https://placehold.co/480x160/2563eb/ffffff?text=Twoje+Logo',
        alt: 'Logo',
        width: 220,
        fullWidth: false,
        align: 'center',
        radius: 12,
        borderWidth: 0,
        borderColor: '#e2e8f0',
        boxBg: '',
        boxRadius: 12,
        boxPadY: 0,
        boxPadX: 0,
        linkUrl: '',
        padTop: 0,
        padBottom: 18,
      }),
      snippet: (b) => b.alt || b.url,
    },
    button: {
      label: 'Przycisk CTA',
      icon: 'mouse-pointer-click',
      group: 'Przyciski',
      create: () => ({
        id: uid('btn'),
        type: 'button',
        label: 'Zobacz więcej',
        url: 'https://www.ksperix.dev',
        bg: '#2563eb',
        textColor: '#ffffff',
        borderWidth: 0,
        borderColor: '#2563eb',
        fontSize: 14,
        fontWeight: 700,
        letterSpacing: 0.2,
        padY: 13,
        padX: 28,
        radius: 12,
        fullWidth: false,
        align: 'center',
        padTop: 4,
        padBottom: 18,
      }),
      snippet: (b) => b.label,
    },
    roundButton: {
      label: 'Okrągły przycisk',
      icon: 'circle',
      group: 'Przyciski',
      create: () => ({
        id: uid('rbtn'),
        type: 'roundButton',
        label: '→',
        url: 'https://www.ksperix.dev',
        diameter: 56,
        fontSize: 22,
        fontWeight: 700,
        shape: 'circle',
        radius: 14,
        bg: '#2563eb',
        textColor: '#ffffff',
        borderWidth: 0,
        borderColor: '#1d4ed8',
        caption: '',
        captionSize: 12,
        captionColor: '#64748b',
        align: 'center',
        padTop: 6,
        padBottom: 16,
      }),
      snippet: (b) => `${b.label}${b.caption ? ' — ' + b.caption : ''}`,
    },
    buttonGroup: {
      label: 'Grupa przycisków',
      icon: 'layout-grid',
      group: 'Przyciski',
      create: () => ({
        id: uid('bgrp'),
        type: 'buttonGroup',
        layout: 'row',
        gap: 10,
        align: 'center',
        padTop: 4,
        padBottom: 18,
        buttons: [
          {
            label: 'Główny przycisk',
            url: 'https://www.ksperix.dev',
            bg: '#2563eb',
            textColor: '#ffffff',
            borderWidth: 0,
            borderColor: '#2563eb',
            radius: 999,
            fontSize: 13,
            fontWeight: 700,
            padY: 11,
            padX: 22,
          },
          {
            label: 'Drugi przycisk',
            url: 'https://www.ksperix.dev',
            bg: '#ffffff',
            textColor: '#0f172a',
            borderWidth: 1,
            borderColor: '#cbd5e1',
            radius: 999,
            fontSize: 13,
            fontWeight: 700,
            padY: 10,
            padX: 22,
          },
        ],
      }),
      snippet: (b) => `${(b.buttons || []).length} przyciski (${b.layout === 'stack' ? 'pion' : 'poziom'})`,
    },
    socialLinks: {
      label: 'Linki / Social',
      icon: 'share-2',
      group: 'Przyciski',
      create: () => ({
        id: uid('soc'),
        type: 'socialLinks',
        style: 'pill',
        gap: 8,
        size: 12,
        fontWeight: 600,
        radius: 999,
        bg: '#f1f5f9',
        textColor: '#0f172a',
        borderColor: '#cbd5e1',
        borderWidth: 0,
        align: 'center',
        padTop: 4,
        padBottom: 16,
        items: [
          { label: 'Strona WWW', url: 'https://www.ksperix.dev' },
          { label: 'Napisz maila', url: 'mailto:hello@ksperix.dev' },
        ],
      }),
      snippet: (b) => (b.items || []).map((i) => i.label).join(' · '),
    },
    heroCard: {
      label: 'Karta Hero',
      icon: 'credit-card',
      group: 'Karty',
      create: () => ({
        id: uid('hero'),
        type: 'heroCard',
        label: 'WYRÓŻNIONE',
        value: 'Tytuł główny',
        subtext: '',
        bg: '#1c263b',
        borderWidth: 0,
        borderColor: '#334155',
        labelColor: '#f0c451',
        valueColor: '#ffffff',
        subtextColor: '#cbd5e1',
        linkColor: '#ffffff',
        labelSize: 11,
        valueSize: 28,
        subtextSize: 13,
        innerPadY: 24,
        innerPadX: 20,
        radius: 14,
        align: 'center',
        valign: 'middle',
        minHeight: 0,
        linkUrl: '',
        padTop: 0,
        padBottom: 16,
      }),
      snippet: (b) => `${b.label}: ${stripMarkdown(b.value)}`,
    },
    infoCard: {
      label: 'Karta z ramką',
      icon: 'file-text',
      group: 'Karty',
      create: () => ({
        id: uid('info'),
        type: 'infoCard',
        label: 'SZCZEGÓŁY',
        text: 'Treść wewnątrz karty z obramowaniem.',
        bg: '#ffffff',
        borderColor: '#e5e7eb',
        borderWidth: 1,
        borderStyle: 'solid',
        labelColor: '#64748b',
        textColor: '#0f172a',
        linkColor: '#2563eb',
        labelSize: 11,
        textSize: 15,
        lineHeight: 1.55,
        innerPadY: 20,
        innerPadX: 22,
        radius: 14,
        align: 'left',
        valign: 'top',
        minHeight: 0,
        padTop: 0,
        padBottom: 18,
      }),
      snippet: (b) => `${b.label}: ${stripMarkdown(b.text)}`,
    },
    callout: {
      label: 'Blok z paskiem',
      icon: 'quote',
      group: 'Karty',
      create: () => ({
        id: uid('call'),
        type: 'callout',
        eyebrow: 'WSKAZÓWKA',
        text: 'Ten blok świetnie sprawdza się do krótkiego wyróżnienia ważnego ogłoszenia lub cytatu.',
        accentColor: '#2563eb',
        accentWidth: 4,
        bg: '#eff6ff',
        eyebrowColor: '#1d4ed8',
        textColor: '#1e293b',
        linkColor: '#2563eb',
        eyebrowSize: 11,
        textSize: 14,
        lineHeight: 1.55,
        radius: 12,
        innerPadY: 16,
        innerPadX: 18,
        align: 'left',
        padTop: 0,
        padBottom: 16,
      }),
      snippet: (b) => stripMarkdown(b.text),
    },
    scheduleBox: {
      label: 'Plan / Lista',
      icon: 'calendar-days',
      group: 'Karty',
      create: () => ({
        id: uid('sch'),
        type: 'scheduleBox',
        showTopBar: true,
        topBarColor: '#0f172a',
        topBarHeight: 8,
        eyebrow: 'HARMONOGRAM',
        eyebrowColor: '#dbeafe',
        eyebrowSize: 11,
        title: 'Najważniejsze punkty',
        titleColor: '#ffffff',
        titleSize: 21,
        boxBg: '#2563eb',
        borderWidth: 0,
        borderColor: '#1d4ed8',
        itemBg: '#ffffff',
        itemHighlightColor: '#fff5cf',
        itemRadius: 14,
        itemGap: 10,
        itemTitleSize: 14,
        itemCategorySize: 10,
        radius: 18,
        valign: 'middle',
        padTop: 0,
        padBottom: 22,
        items: [
          {
            dayLabel: 'PON',
            dayNum: '12',
            badgeColor: '#dc2626',
            badgeTextColor: '#ffffff',
            category: 'ETAP 1',
            title: 'Przykładowe wydarzenie lub zadanie',
            icon: '🚀',
            linkUrl: '',
            highlight: false,
          },
        ],
      }),
      snippet: (b) => `${stripMarkdown(b.title)} (${(b.items || []).length} poz.)`,
    },
    spacer: {
      label: 'Puste pole',
      icon: 'move-vertical',
      group: 'Układ',
      create: () => ({
        id: uid('spc'),
        type: 'spacer',
        height: 28,
        showBox: false,
        boxBg: '#f8fafc',
        borderColor: '#cbd5e1',
        borderWidth: 1,
        borderStyle: 'dashed',
        radius: 12,
        padTop: 0,
        padBottom: 0,
      }),
      snippet: (b) => `Wysokość: ${b.height || 24}px${b.showBox ? ' (z ramką)' : ''}`,
    },
    emptyCard: {
      label: 'Pusta karta',
      icon: 'square',
      group: 'Układ',
      create: () => ({
        id: uid('ecard'),
        type: 'emptyCard',
        height: 90,
        bg: '#f8fafc',
        borderColor: '#cbd5e1',
        borderWidth: 1,
        borderStyle: 'dashed',
        radius: 16,
        text: '',
        textColor: '#94a3b8',
        textSize: 13,
        align: 'center',
        valign: 'middle',
        padTop: 4,
        padBottom: 16,
      }),
      snippet: (b) => b.text ? stripMarkdown(b.text) : `Puste pole ${b.height || 90}px`,
    },
    twoColumns: {
      label: 'Dwie kolumny',
      icon: 'columns-2',
      group: 'Układ',
      create: () => ({
        id: uid('cols'),
        type: 'twoColumns',
        gap: 12,
        valign: 'top',
        padTop: 0,
        padBottom: 18,
        left: {
          title: 'Kolumna lewa',
          text: 'Krótki opis pierwszej informacji lub oferty.',
          btnLabel: '',
          btnUrl: '',
          bg: '#f8fafc',
          borderColor: '#e2e8f0',
          borderWidth: 1,
          radius: 12,
          titleColor: '#0f172a',
          titleSize: 15,
          textColor: '#475569',
          textSize: 13,
          linkColor: '#2563eb',
          btnBg: '#2563eb',
          btnTextColor: '#ffffff',
          btnRadius: 999,
          align: 'left',
          padY: 16,
          padX: 16,
        },
        right: {
          title: 'Kolumna prawa',
          text: 'Krótki opis drugiej informacji lub terminu.',
          btnLabel: '',
          btnUrl: '',
          bg: '#f8fafc',
          borderColor: '#e2e8f0',
          borderWidth: 1,
          radius: 12,
          titleColor: '#0f172a',
          titleSize: 15,
          textColor: '#475569',
          textSize: 13,
          linkColor: '#2563eb',
          btnBg: '#2563eb',
          btnTextColor: '#ffffff',
          btnRadius: 999,
          align: 'left',
          padY: 16,
          padX: 16,
        },
      }),
      snippet: (b) => `${b.left?.title || 'Lewa'} | ${b.right?.title || 'Prawa'}`,
    },
    divider: {
      label: 'Linia dzieląca',
      icon: 'minus',
      group: 'Układ',
      create: () => ({
        id: uid('div'),
        type: 'divider',
        color: '#e2e8f0',
        borderWidth: 1,
        borderStyle: 'solid',
        widthPct: 100,
        align: 'center',
        padTop: 6,
        padBottom: 16,
      }),
      snippet: (b) => `${b.borderStyle || 'solid'} • ${b.borderWidth || 1}px`,
    },
    note: {
      label: 'Notka',
      icon: 'info',
      group: 'Układ',
      create: () => ({
        id: uid('note'),
        type: 'note',
        text: 'W razie pytań napisz na [hello@ksperix.dev](mailto:hello@ksperix.dev).',
        size: 13,
        fontWeight: 400,
        lineHeight: 1.55,
        letterSpacing: 0,
        color: '#64748b',
        linkColor: '#0f172a',
        boxBg: '',
        borderWidth: 0,
        borderColor: '',
        radius: 10,
        innerPadY: 0,
        innerPadX: 0,
        align: 'center',
        padTop: 0,
        padBottom: 16,
      }),
      snippet: (b) => stripMarkdown(b.text),
    },
    signoff: {
      label: 'Pozdrowienia',
      icon: 'pen-line',
      group: 'Stopka',
      create: () => ({
        id: uid('sig'),
        type: 'signoff',
        lead: 'Pozdrawiam serdecznie!',
        name: 'Kacper',
        leadSize: 15,
        nameSize: 15,
        leadWeight: 800,
        nameWeight: 400,
        lineHeight: 1.55,
        leadColor: '#0f172a',
        nameColor: '#475569',
        showTopLine: false,
        topLineColor: '#e2e8f0',
        align: 'left',
        padTop: 4,
        padBottom: 22,
      }),
      snippet: (b) => `${stripMarkdown(b.lead)} ${stripMarkdown(b.name)}`,
    },
    footerBox: {
      label: 'Stopka blokowa',
      icon: 'panel-bottom',
      group: 'Stopka',
      create: () => ({
        id: uid('fbox'),
        type: 'footerBox',
        title: 'Nazwa Projektu',
        titleSize: 13,
        titleWeight: 700,
        titleColor: '',
        lines: 'Kraków, Polska\nWiadomość wysłana do członków społeczności.',
        bodySize: 12,
        bodyLineHeight: 1.55,
        linkLabel: 'Wypisz się',
        linkUrl: 'https://www.ksperix.dev',
        linkSize: 12,
        linkWeight: 600,
        linkColor: '',
        linkUnderline: true,
        bg: '#4f73d9',
        borderWidth: 0,
        borderColor: '#3b82f6',
        textColor: '#ffffff',
        radius: 0,
        align: 'left',
        flush: true,
        padTop: 22,
        padBottom: 24,
      }),
      snippet: (b) => b.title,
    },
    footerMuted: {
      label: 'Stopka tekstowa',
      icon: 'type',
      group: 'Stopka',
      create: () => ({
        id: uid('fmut'),
        type: 'footerMuted',
        text: 'Wiadomość wysłana automatycznie.',
        size: 12,
        fontWeight: 400,
        lineHeight: 1.5,
        letterSpacing: 0,
        color: '#94a3b8',
        linkColor: '#64748b',
        align: 'center',
        padTop: 0,
        padBottom: 6,
      }),
      snippet: (b) => stripMarkdown(b.text),
    },
  };

  function renderBlockRow(b, theme, isFirst, isLast) {
    const globalSide = Number(theme.sidePad ?? 32);
    const padLeft = b.padLeft !== undefined && b.padLeft !== '' && b.padLeft !== null ? Number(b.padLeft) : globalSide;
    const padRight = b.padRight !== undefined && b.padRight !== '' && b.padRight !== null ? Number(b.padRight) : globalSide;
    const padTop = Number(b.padTop ?? 0) + (isFirst ? Number(theme.cardPadTop ?? 28) : 0);
    const padBottom = Number(b.padBottom ?? 0) + (isLast && b.type !== 'footerBox' ? Number(theme.cardPadBottom ?? 24) : 0);
    const font = theme.fontFamily || 'Arial, sans-serif';
    const valign = escapeHtml(b.valign || 'top');
    const rowBgStyle = b.blockBg ? `background-color:${escapeHtml(b.blockBg)};` : '';
    const widthPct = b.widthPct ? Math.max(15, Math.min(100, Number(b.widthPct))) : 100;
    const outerAlign = b.align === 'justify' ? 'left' : escapeHtml(b.align || 'left');

    const wrap = (innerHtml) => {
      const sizedInner =
        widthPct < 100
          ? `<table role="presentation" width="${widthPct}%" align="${outerAlign}" cellpadding="0" cellspacing="0" border="0" style="width:${widthPct}%;"><tr><td valign="${valign}" align="${outerAlign}" style="vertical-align:${valign};font-family:${font};">${innerHtml}</td></tr></table>`
          : innerHtml;
      return `
        <tr>
          <td valign="${valign}" align="${outerAlign}" style="padding:${padTop}px ${padRight}px ${padBottom}px ${padLeft}px;vertical-align:${valign};font-family:${font};${rowBgStyle}">
            ${sizedInner}
          </td>
        </tr>`;
    };

    switch (b.type) {
      case 'eyebrow': {
        const fw = Number(b.fontWeight || 700);
        const ls = b.letterSpacing !== undefined ? Number(b.letterSpacing) : 1.3;
        const lh = Number(b.lineHeight || 1.4);
        const upper = b.uppercase === false ? 'none' : 'uppercase';
        const hasPill = Boolean(b.pillBg) || Number(b.pillBorderWidth || 0) > 0;
        const pillStyle = hasPill
          ? `display:inline-block;background-color:${escapeHtml(b.pillBg || 'transparent')};${borderCss(b.pillBorderWidth, 'solid', b.pillBorderColor)}border-radius:${Number(b.pillRadius ?? 999)}px;padding:${Number(b.pillPadY ?? 4)}px ${Number(b.pillPadX ?? 10)}px;`
          : '';
        const textHtml = `<span style="font-size:${Number(b.size || 11)}px;font-weight:${fw};letter-spacing:${ls}px;text-transform:${upper};color:${escapeHtml(b.color)};line-height:${lh};${pillStyle}">${formatInlineMarkdown(b.text, b.color)}</span>`;
        const aligned = `<div style="text-align:${escapeHtml(b.align || 'left')};">${b.linkUrl ? `<a href="${escapeHtml(sanitizeUrl(b.linkUrl))}" target="_blank" rel="noopener noreferrer" style="text-decoration:none;color:inherit;">${textHtml}</a>` : textHtml}</div>`;
        return wrap(aligned);
      }

      case 'pillBadge': {
        const upper = b.uppercase ? 'uppercase' : 'none';
        const badgeStyle = `display:inline-block;background-color:${escapeHtml(b.bg || '#eff6ff')};color:${escapeHtml(b.textColor || '#1d4ed8')};${borderCss(b.borderWidth, 'solid', b.borderColor)}border-radius:${Number(b.radius ?? 999)}px;padding:${Number(b.padY ?? 7)}px ${Number(b.padX ?? 16)}px;font-size:${Number(b.size || 12)}px;font-weight:${Number(b.fontWeight || 700)};letter-spacing:${Number(b.letterSpacing ?? 0.4)}px;text-transform:${upper};line-height:1.25;`;
        const inner = b.linkUrl
          ? `<a href="${escapeHtml(sanitizeUrl(b.linkUrl))}" target="_blank" rel="noopener noreferrer" style="${badgeStyle}text-decoration:none;">${escapeHtml(b.text)}</a>`
          : `<span style="${badgeStyle}">${escapeHtml(b.text)}</span>`;
        return wrap(`<div style="text-align:${escapeHtml(b.align || 'center')};">${inner}</div>`);
      }

      case 'heading': {
        const fw = Number(b.fontWeight || (b.level === 'h1' ? 800 : 700));
        const size = Number(b.size || (b.level === 'h1' ? 26 : 20));
        const ls = b.letterSpacing !== undefined ? Number(b.letterSpacing) : -0.3;
        const lh = Number(b.lineHeight || 1.25);
        const boxExtra = (b.boxBg || Number(b.borderWidth || 0) > 0)
          ? `background-color:${escapeHtml(b.boxBg || 'transparent')};${borderCss(b.borderWidth, 'solid', b.borderColor)}border-radius:${Number(b.radius ?? 10)}px;padding:${Number(b.innerPadY || 0)}px ${Number(b.innerPadX || 0)}px;`
          : '';
        const content = `<div style="font-size:${size}px;font-weight:${fw};color:${escapeHtml(b.color)};text-align:${escapeHtml(b.align || 'left')};line-height:${lh};letter-spacing:${ls}px;${boxExtra}">${formatInlineMarkdown(b.text, b.linkColor || b.color)}</div>`;
        return wrap(wrapOptionalLink(content, b.linkUrl));
      }

      case 'text':
      case 'note': {
        const isNote = b.type === 'note';
        const fw = Number(b.fontWeight || 400);
        const lh = Number(b.lineHeight || (isNote ? 1.55 : 1.6));
        const ls = b.letterSpacing !== undefined ? Number(b.letterSpacing) : 0;
        const boxExtra = (b.boxBg || Number(b.borderWidth || 0) > 0)
          ? `background-color:${escapeHtml(b.boxBg || 'transparent')};${borderCss(b.borderWidth, 'solid', b.borderColor)}border-radius:${Number(b.radius ?? 10)}px;padding:${Number(b.innerPadY || 0)}px ${Number(b.innerPadX || 0)}px;`
          : '';
        return wrap(`
          <div style="font-size:${Number(b.size || (isNote ? 13 : 15))}px;font-weight:${fw};color:${escapeHtml(b.color)};text-align:${escapeHtml(b.align || (isNote ? 'center' : 'left'))};line-height:${lh};letter-spacing:${ls}px;${boxExtra}">
            ${formatInlineMarkdown(b.text, b.linkColor || (isNote ? '#0f172a' : '#2563eb'))}
          </div>`);
      }

      case 'image': {
        const align = b.align === 'justify' ? 'center' : (b.align || 'center');
        const marginCss = align === 'center' ? 'margin:0 auto;' : align === 'right' ? 'margin:0 0 0 auto;' : 'margin:0 auto 0 0;';
        const fullW = Boolean(b.fullWidth);
        const imgWAttr = fullW ? '100%' : String(Math.max(24, Number(b.width || 220)));
        const imgWidthCss = fullW ? 'width:100%;max-width:100%;' : `width:${Math.max(24, Number(b.width || 220))}px;max-width:100%;`;
        const radius = Number(b.radius || 0);
        const imgBorder = borderCss(b.borderWidth, 'solid', b.borderColor);
        const imgHtml = `<img src="${escapeHtml(sanitizeUrl(b.url))}" alt="${escapeHtml(b.alt || '')}" width="${imgWAttr}" style="display:block;${imgWidthCss}height:auto;outline:none;text-decoration:none;border-radius:${radius}px;${imgBorder || 'border:0;'}${marginCss}" />`;
        const linked = b.linkUrl
          ? `<a href="${escapeHtml(sanitizeUrl(b.linkUrl))}" target="_blank" rel="noopener noreferrer" style="text-decoration:none;display:inline-block;${fullW ? 'width:100%;' : ''}">${imgHtml}</a>`
          : imgHtml;

        if (b.boxBg || Number(b.boxPadY || 0) > 0 || Number(b.boxPadX || 0) > 0) {
          return wrap(`
            <table role="presentation" width="${fullW ? '100%' : ''}" align="${escapeHtml(align)}" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;background-color:${escapeHtml(b.boxBg || 'transparent')};border-radius:${Number(b.boxRadius ?? 12)}px;${align === 'center' ? 'margin:0 auto;' : align === 'right' ? 'margin-left:auto;' : ''}">
              <tr>
                <td align="${escapeHtml(align)}" style="padding:${Number(b.boxPadY || 0)}px ${Number(b.boxPadX || 0)}px;">
                  ${linked}
                </td>
              </tr>
            </table>`);
        }

        return wrap(`<div style="text-align:${escapeHtml(align)};">${linked}</div>`);
      }

      case 'heroCard': {
        const vAlignCard = escapeHtml(b.valign || 'middle');
        const hAlignCard = b.align === 'justify' ? 'left' : escapeHtml(b.align || 'center');
        const minH = Number(b.minHeight || 0);
        const heightStyle = minH > 0 ? `height:${minH}px;` : '';
        const heightAttr = minH > 0 ? ` height="${minH}"` : '';
        const cardHtml = `
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;background-color:${escapeHtml(b.bg)};${borderCss(b.borderWidth, 'solid', b.borderColor)}border-radius:${Number(b.radius ?? 14)}px;">
            <tr>
              <td valign="${vAlignCard}" align="${hAlignCard}"${heightAttr} style="padding:${Number(b.innerPadY ?? 24)}px ${Number(b.innerPadX ?? 20)}px;vertical-align:${vAlignCard};text-align:${escapeHtml(b.align || 'center')};font-family:${font};${heightStyle}">
                ${b.label ? `<div style="font-size:${Number(b.labelSize || 11)}px;font-weight:700;letter-spacing:1.6px;text-transform:uppercase;color:${escapeHtml(b.labelColor)};margin-bottom:8px;">${escapeHtml(b.label)}</div>` : ''}
                <div style="font-size:${Number(b.valueSize || 28)}px;font-weight:800;color:${escapeHtml(b.valueColor)};line-height:1.2;">${formatInlineMarkdown(b.value, b.linkColor || b.valueColor)}</div>
                ${b.subtext ? `<div style="font-size:${Number(b.subtextSize || 13)}px;color:${escapeHtml(b.subtextColor || b.labelColor)};margin-top:8px;opacity:0.92;line-height:1.45;">${formatInlineMarkdown(b.subtext, b.linkColor || b.valueColor)}</div>` : ''}
              </td>
            </tr>
          </table>`;
        return wrap(wrapOptionalLink(cardHtml, b.linkUrl));
      }

      case 'infoCard': {
        const vAlignCard = escapeHtml(b.valign || 'top');
        const hAlignCard = b.align === 'justify' ? 'left' : escapeHtml(b.align || 'left');
        const borderW = b.borderWidth !== undefined ? Number(b.borderWidth) : 1;
        const minH = Number(b.minHeight || 0);
        const heightStyle = minH > 0 ? `height:${minH}px;` : '';
        const heightAttr = minH > 0 ? ` height="${minH}"` : '';
        return wrap(`
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;background-color:${escapeHtml(b.bg)};${borderCss(borderW, b.borderStyle || 'solid', b.borderColor)}border-radius:${Number(b.radius ?? 14)}px;">
            <tr>
              <td valign="${vAlignCard}" align="${hAlignCard}"${heightAttr} style="padding:${Number(b.innerPadY ?? 20)}px ${Number(b.innerPadX ?? 22)}px;vertical-align:${vAlignCard};text-align:${escapeHtml(b.align || 'left')};font-family:${font};${heightStyle}">
                ${b.label ? `<div style="font-size:${Number(b.labelSize || 11)}px;font-weight:700;letter-spacing:1.3px;text-transform:uppercase;color:${escapeHtml(b.labelColor)};margin-bottom:8px;">${escapeHtml(b.label)}</div>` : ''}
                <div style="font-size:${Number(b.textSize || 15)}px;color:${escapeHtml(b.textColor)};line-height:${Number(b.lineHeight || 1.55)};">${formatInlineMarkdown(b.text, b.linkColor || '#2563eb')}</div>
              </td>
            </tr>
          </table>`);
      }

      case 'callout': {
        const accentW = Math.max(2, Number(b.accentWidth ?? 4));
        const r = Number(b.radius ?? 12);
        return wrap(`
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;background-color:${escapeHtml(b.bg || '#eff6ff')};border-radius:${r}px;border-left:${accentW}px solid ${escapeHtml(b.accentColor || '#2563eb')};">
            <tr>
              <td align="${b.align === 'justify' ? 'left' : escapeHtml(b.align || 'left')}" style="padding:${Number(b.innerPadY ?? 16)}px ${Number(b.innerPadX ?? 18)}px;font-family:${font};text-align:${escapeHtml(b.align || 'left')};">
                ${b.eyebrow ? `<div style="font-size:${Number(b.eyebrowSize || 11)}px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:${escapeHtml(b.eyebrowColor || b.accentColor || '#1d4ed8')};margin-bottom:5px;">${escapeHtml(b.eyebrow)}</div>` : ''}
                <div style="font-size:${Number(b.textSize || 14)}px;color:${escapeHtml(b.textColor || '#1e293b')};line-height:${Number(b.lineHeight || 1.55)};">${formatInlineMarkdown(b.text, b.linkColor || b.accentColor || '#2563eb')}</div>
              </td>
            </tr>
          </table>`);
      }

      case 'scheduleBox': {
        const itemValign = escapeHtml(b.valign || 'middle');
        const gap = Number(b.itemGap ?? 10);
        const itemsHtml = (b.items || [])
          .map((item, idx) => {
            const bg = item.highlight ? (b.itemHighlightColor || '#fff5cf') : (b.itemBg || '#ffffff');
            const mb = idx === b.items.length - 1 ? 0 : gap;
            const innerCard = `
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;background-color:${escapeHtml(bg)};border-radius:${Number(b.itemRadius ?? 14)}px;margin-bottom:${mb}px;">
                <tr>
                  <td width="56" valign="${itemValign}" align="center" style="padding:12px 0 12px 14px;vertical-align:${itemValign};font-family:${font};">
                    <div style="display:inline-block;background-color:${escapeHtml(item.badgeColor || '#dc2626')};color:${escapeHtml(item.badgeTextColor || '#ffffff')};font-size:10px;font-weight:800;letter-spacing:0.6px;line-height:1;padding:4px 7px;border-radius:6px;text-transform:uppercase;">${escapeHtml(item.dayLabel)}</div>
                    <div style="font-size:22px;font-weight:800;color:#0f172a;line-height:1.25;margin-top:4px;">${escapeHtml(item.dayNum)}</div>
                  </td>
                  <td valign="${itemValign}" align="left" style="padding:12px 10px 12px 14px;vertical-align:${itemValign};font-family:${font};text-align:left;">
                    ${item.category ? `<div style="font-size:${Number(b.itemCategorySize || 10)}px;font-weight:700;letter-spacing:0.9px;text-transform:uppercase;color:${escapeHtml(b.boxBg || '#2563eb')};margin-bottom:3px;">${escapeHtml(item.category)}</div>` : ''}
                    <div style="font-size:${Number(b.itemTitleSize || 14)}px;font-weight:700;color:#0f172a;line-height:1.35;">${formatInlineMarkdown(item.title, '#0f172a')}</div>
                  </td>
                  <td width="44" valign="${itemValign}" align="center" style="padding:12px 14px 12px 4px;vertical-align:${itemValign};font-size:24px;line-height:1;">
                    ${escapeHtml(item.icon || '')}
                  </td>
                </tr>
              </table>`;
            return wrapOptionalLink(innerCard, item.linkUrl);
          })
          .join('');

        return wrap(`
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;background-color:${escapeHtml(b.boxBg)};${borderCss(b.borderWidth, 'solid', b.borderColor)}border-radius:${Number(b.radius ?? 18)}px;">
            <tr>
              <td style="padding:20px 20px 22px 20px;font-family:${font};text-align:left;">
                ${b.showTopBar ? `
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-bottom:14px;">
                  <tr>
                    <td style="height:${Number(b.topBarHeight || 8)}px;background-color:${escapeHtml(b.topBarColor || '#0f172a')};border-radius:4px;font-size:0;line-height:0;">&nbsp;</td>
                  </tr>
                </table>` : ''}
                ${b.eyebrow ? `<div style="font-size:${Number(b.eyebrowSize || 11)}px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;color:${escapeHtml(b.eyebrowColor || '#dbeafe')};margin-bottom:4px;">${escapeHtml(b.eyebrow)}</div>` : ''}
                ${b.title ? `<div style="font-size:${Number(b.titleSize || 21)}px;font-weight:800;color:${escapeHtml(b.titleColor || '#ffffff')};line-height:1.25;margin-bottom:16px;">${formatInlineMarkdown(b.title, b.titleColor || '#ffffff')}</div>` : ''}
                ${itemsHtml}
              </td>
            </tr>
          </table>`);
      }

      case 'button': {
        const align = b.align === 'justify' ? 'center' : escapeHtml(b.align || 'center');
        const fullW = Boolean(b.fullWidth) || b.align === 'justify';
        const r = Number(b.radius ?? 10);
        const bw = Number(b.borderWidth || 0);
        const bStyle = borderCss(bw, 'solid', b.borderColor || b.textColor);
        const bgVal = b.bg || 'transparent';
        const bgAttr = b.bg ? ` bgcolor="${escapeHtml(b.bg)}"` : '';
        return wrap(`
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
            <tr>
              <td align="${align}">
                <table role="presentation" cellpadding="0" cellspacing="0" border="0"${fullW ? ' width="100%"' : ''} style="border-collapse:separate;${fullW ? 'width:100%;' : ''}">
                  <tr>
                    <td align="center"${bgAttr} style="background-color:${escapeHtml(bgVal)};${bStyle}border-radius:${r}px;">
                      <a href="${escapeHtml(sanitizeUrl(b.url))}" target="_blank" rel="noopener noreferrer" style="display:${fullW ? 'block' : 'inline-block'};padding:${Number(b.padY ?? 13)}px ${Number(b.padX ?? 26)}px;font-family:${font};font-size:${Number(b.fontSize || 14)}px;font-weight:${Number(b.fontWeight || 700)};letter-spacing:${Number(b.letterSpacing ?? 0.2)}px;color:${escapeHtml(b.textColor)};text-decoration:none;border-radius:${r}px;line-height:1.2;">
                        ${escapeHtml(b.label)}
                      </a>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>`);
      }

      case 'roundButton': {
        const align = b.align === 'justify' ? 'center' : escapeHtml(b.align || 'center');
        const d = Math.max(36, Math.min(180, Number(b.diameter || 56)));
        const bw = Number(b.borderWidth || 0);
        const inner = Math.max(20, d - bw * 2);
        const rad = b.shape === 'circle' ? '50%' : b.shape === 'squircle' ? `${Math.round(d * 0.28)}px` : `${Number(b.radius ?? 14)}px`;
        return wrap(`
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
            <tr>
              <td align="${align}">
                <table role="presentation" width="${d}" height="${d}" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;width:${d}px;height:${d}px;background-color:${escapeHtml(b.bg || '#2563eb')};${borderCss(bw, 'solid', b.borderColor || b.textColor)}border-radius:${rad};">
                  <tr>
                    <td align="center" valign="middle" width="${inner}" height="${inner}" style="width:${inner}px;height:${inner}px;text-align:center;vertical-align:middle;">
                      <a href="${escapeHtml(sanitizeUrl(b.url))}" target="_blank" rel="noopener noreferrer" style="display:block;width:${inner}px;height:${inner}px;line-height:${inner}px;font-family:${font};font-size:${Number(b.fontSize || 22)}px;font-weight:${Number(b.fontWeight || 700)};color:${escapeHtml(b.textColor || '#ffffff')};text-decoration:none;border-radius:${rad};">
                        ${escapeHtml(b.label || '→')}
                      </a>
                    </td>
                  </tr>
                </table>
                ${b.caption ? `<div style="font-size:${Number(b.captionSize || 12)}px;color:${escapeHtml(b.captionColor || '#64748b')};margin-top:6px;line-height:1.3;text-align:${align};">${formatInlineMarkdown(b.caption, b.captionColor || '#64748b')}</div>` : ''}
              </td>
            </tr>
          </table>`);
      }

      case 'buttonGroup': {
        const align = b.align === 'justify' ? 'center' : escapeHtml(b.align || 'center');
        const gap = Number(b.gap ?? 10);
        const btns = b.buttons || [];
        if (b.layout === 'stack') {
          const rows = btns
            .map((btn, i) => {
              const r = Number(btn.radius ?? 999);
              return `
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;margin-bottom:${i === btns.length - 1 ? 0 : gap}px;">
                  <tr>
                    <td align="center" style="background-color:${escapeHtml(btn.bg || 'transparent')};${borderCss(btn.borderWidth, 'solid', btn.borderColor || btn.textColor)}border-radius:${r}px;">
                      <a href="${escapeHtml(sanitizeUrl(btn.url))}" target="_blank" rel="noopener noreferrer" style="display:block;padding:${Number(btn.padY ?? 11)}px ${Number(btn.padX ?? 20)}px;font-family:${font};font-size:${Number(btn.fontSize || 13)}px;font-weight:${Number(btn.fontWeight || 700)};color:${escapeHtml(btn.textColor || '#fff')};text-decoration:none;border-radius:${r}px;">
                        ${escapeHtml(btn.label)}
                      </a>
                    </td>
                  </tr>
                </table>`;
            })
            .join('');
          return wrap(rows);
        }
        const halfGap = Math.round(gap / 2);
        const inlineBtns = btns
          .map((btn) => {
            const r = Number(btn.radius ?? 999);
            return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="display:inline-table;vertical-align:middle;margin:0 ${halfGap}px ${gap}px ${halfGap}px;border-collapse:separate;">
              <tr>
                <td align="center" style="background-color:${escapeHtml(btn.bg || 'transparent')};${borderCss(btn.borderWidth, 'solid', btn.borderColor || btn.textColor)}border-radius:${r}px;">
                  <a href="${escapeHtml(sanitizeUrl(btn.url))}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:${Number(btn.padY ?? 11)}px ${Number(btn.padX ?? 22)}px;font-family:${font};font-size:${Number(btn.fontSize || 13)}px;font-weight:${Number(btn.fontWeight || 700)};color:${escapeHtml(btn.textColor || '#fff')};text-decoration:none;border-radius:${r}px;line-height:1.2;">
                    ${escapeHtml(btn.label)}
                  </a>
                </td>
              </tr>
            </table>`;
          })
          .join('');
        return wrap(`<div style="text-align:${align};font-size:0;margin-bottom:-${gap}px;">${inlineBtns}</div>`);
      }

      case 'socialLinks': {
        const align = b.align === 'justify' ? 'center' : escapeHtml(b.align || 'center');
        const gap = Math.round(Number(b.gap ?? 8) / 2);
        const itemsHtml = (b.items || [])
          .map((it) => {
            let linkStyle = `display:inline-block;margin:0 ${gap}px 6px ${gap}px;font-family:${font};font-size:${Number(b.size || 12)}px;font-weight:${Number(b.fontWeight || 600)};color:${escapeHtml(b.textColor || '#0f172a')};text-decoration:none;line-height:1.2;`;
            if (b.style === 'pill') {
              linkStyle += `background-color:${escapeHtml(b.bg || '#f1f5f9')};${borderCss(b.borderWidth, 'solid', b.borderColor)}border-radius:${Number(b.radius ?? 999)}px;padding:7px 14px;`;
            } else if (b.style === 'outline') {
              linkStyle += `background-color:transparent;border:${Math.max(1, Number(b.borderWidth || 1))}px solid ${escapeHtml(b.borderColor || '#cbd5e1')};border-radius:${Number(b.radius ?? 999)}px;padding:6px 13px;`;
            } else if (b.style === 'circle') {
              linkStyle += `background-color:${escapeHtml(b.bg || '#0f172a')};color:${escapeHtml(b.textColor || '#fff')};border-radius:50%;width:36px;height:36px;line-height:36px;text-align:center;padding:0;`;
            } else {
              linkStyle += 'text-decoration:underline;padding:4px 6px;';
            }
            return `<a href="${escapeHtml(sanitizeUrl(it.url))}" target="_blank" rel="noopener noreferrer" style="${linkStyle}">${escapeHtml(it.label)}</a>`;
          })
          .join('');
        return wrap(`<div style="text-align:${align};">${itemsHtml}</div>`);
      }

      case 'spacer': {
        const h = Math.max(4, Number(b.height || 24));
        if (b.showBox) {
          return wrap(`
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;background-color:${escapeHtml(b.boxBg || '#f8fafc')};${borderCss(b.borderWidth ?? 1, b.borderStyle || 'dashed', b.borderColor || '#cbd5e1')}border-radius:${Number(b.radius ?? 12)}px;">
              <tr>
                <td height="${h}" style="height:${h}px;line-height:${h}px;font-size:0;">&nbsp;</td>
              </tr>
            </table>`);
        }
        return wrap(`
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
            <tr>
              <td height="${h}" style="height:${h}px;line-height:${h}px;font-size:0;">&nbsp;</td>
            </tr>
          </table>`);
      }

      case 'emptyCard': {
        const h = Math.max(24, Number(b.height || 90));
        const va = escapeHtml(b.valign || 'middle');
        const ha = b.align === 'justify' ? 'center' : escapeHtml(b.align || 'center');
        return wrap(`
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;background-color:${escapeHtml(b.bg || '#f8fafc')};${borderCss(b.borderWidth ?? 1, b.borderStyle || 'dashed', b.borderColor || '#cbd5e1')}border-radius:${Number(b.radius ?? 16)}px;">
            <tr>
              <td height="${h}" valign="${va}" align="${ha}" style="height:${h}px;padding:12px 16px;vertical-align:${va};text-align:${ha};font-family:${font};font-size:${Number(b.textSize || 13)}px;color:${escapeHtml(b.textColor || '#94a3b8')};">
                ${b.text ? formatInlineMarkdown(b.text, b.textColor || '#64748b') : '&nbsp;'}
              </td>
            </tr>
          </table>`);
      }

      case 'twoColumns': {
        const halfGap = Math.round(Number(b.gap ?? 12) / 2);
        const colValign = escapeHtml(b.valign || 'top');
        const renderCol = (c, side) => {
          const col = c || {};
          const padDir = side === 'left' ? `padding-right:${halfGap}px;` : `padding-left:${halfGap}px;`;
          const colAlign = col.align === 'justify' ? 'left' : escapeHtml(col.align || 'left');
          const btnHtml = col.btnLabel
            ? `<div style="margin-top:12px;"><a href="${escapeHtml(sanitizeUrl(col.btnUrl))}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background-color:${escapeHtml(col.btnBg || '#2563eb')};color:${escapeHtml(col.btnTextColor || '#ffffff')};border-radius:${Number(col.btnRadius ?? 999)}px;padding:8px 14px;font-size:12px;font-weight:700;text-decoration:none;">${escapeHtml(col.btnLabel)}</a></div>`
            : '';
          return `
            <td width="50%" valign="${colValign}" style="width:50%;vertical-align:${colValign};${padDir}">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;background-color:${escapeHtml(col.bg || '#f8fafc')};${borderCss(col.borderWidth, 'solid', col.borderColor)}border-radius:${Number(col.radius ?? 12)}px;">
                <tr>
                  <td align="${colAlign}" style="padding:${Number(col.padY ?? 16)}px ${Number(col.padX ?? 16)}px;font-family:${font};text-align:${escapeHtml(col.align || 'left')};">
                    ${col.title ? `<div style="font-size:${Number(col.titleSize || 15)}px;font-weight:700;color:${escapeHtml(col.titleColor || '#0f172a')};margin-bottom:6px;line-height:1.3;">${formatInlineMarkdown(col.title, col.linkColor || '#2563eb')}</div>` : ''}
                    ${col.text ? `<div style="font-size:${Number(col.textSize || 13)}px;color:${escapeHtml(col.textColor || '#475569')};line-height:1.5;">${formatInlineMarkdown(col.text, col.linkColor || '#2563eb')}</div>` : ''}
                    ${btnHtml}
                  </td>
                </tr>
              </table>
            </td>`;
        };
        return wrap(`
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
            <tr>
              ${renderCol(b.left, 'left')}
              ${renderCol(b.right, 'right')}
            </tr>
          </table>`);
      }

      case 'divider': {
        const wPct = Math.max(10, Math.min(100, Number(b.widthPct || 100)));
        const dAlign = b.align === 'justify' ? 'center' : escapeHtml(b.align || 'center');
        return wrap(`
          <table role="presentation" width="${wPct}%" align="${dAlign}" cellpadding="0" cellspacing="0" border="0" style="width:${wPct}%;">
            <tr>
              <td style="border-top:${Number(b.borderWidth || 1)}px ${escapeHtml(b.borderStyle || 'solid')} ${escapeHtml(b.color)};font-size:0;line-height:0;">&nbsp;</td>
            </tr>
          </table>`);
      }

      case 'signoff':
        return wrap(`
          ${b.showTopLine ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-bottom:14px;"><tr><td style="border-top:1px solid ${escapeHtml(b.topLineColor || '#e2e8f0')};font-size:0;line-height:0;">&nbsp;</td></tr></table>` : ''}
          <div style="text-align:${escapeHtml(b.align || 'left')};line-height:${Number(b.lineHeight || 1.55)};">
            <div style="font-size:${Number(b.leadSize || 15)}px;font-weight:${Number(b.leadWeight || 800)};color:${escapeHtml(b.leadColor)};margin-bottom:2px;">${formatInlineMarkdown(b.lead, b.leadColor)}</div>
            <div style="font-size:${Number(b.nameSize || 15)}px;font-weight:${Number(b.nameWeight || 400)};color:${escapeHtml(b.nameColor)};">${formatInlineMarkdown(b.name, b.nameColor)}</div>
          </div>`);

      case 'footerBox': {
        const cardRad = Number(theme.cardRadius ?? 18);
        const br = b.flush
          ? `0 0 ${Math.max(0, b.radius ? Number(b.radius) : cardRad - 1)}px ${Math.max(0, b.radius ? Number(b.radius) : cardRad - 1)}px`
          : `${Number(b.radius ?? cardRad)}px`;
        const outerPad = b.flush ? '0' : `0 ${padRight}px 24px ${padLeft}px`;
        const fAlign = escapeHtml(b.align || 'left');
        const bodyColor = b.textColor || '#ffffff';
        const titleColor = b.titleColor || bodyColor;
        const linkColor = b.linkColor || bodyColor;
        const linkDec = b.linkUnderline === false ? 'none' : 'underline';
        return `
          <tr>
            <td style="padding:${outerPad};font-family:${font};">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;background-color:${escapeHtml(b.bg)};${borderCss(b.borderWidth, 'solid', b.borderColor)}border-radius:${br};">
                <tr>
                  <td align="${b.align === 'justify' ? 'left' : fAlign}" style="padding:${Number(b.padTop ?? 22)}px ${padRight}px ${Number(b.padBottom ?? 24)}px ${padLeft}px;text-align:${fAlign};font-family:${font};color:${escapeHtml(bodyColor)};">
                    ${b.title ? `<div style="font-weight:${Number(b.titleWeight || 700)};font-size:${Number(b.titleSize || 13)}px;color:${escapeHtml(titleColor)};margin-bottom:5px;line-height:1.35;">${escapeHtml(b.title)}</div>` : ''}
                    ${b.lines ? `<div style="font-size:${Number(b.bodySize || 12)}px;line-height:${Number(b.bodyLineHeight || 1.55)};opacity:0.95;margin-bottom:${b.linkLabel ? '10px' : '0'};">${formatInlineMarkdown(b.lines, linkColor)}</div>` : ''}
                    ${b.linkLabel ? `<a href="${escapeHtml(sanitizeUrl(b.linkUrl))}" target="_blank" rel="noopener noreferrer" style="color:${escapeHtml(linkColor)};font-size:${Number(b.linkSize || 12)}px;font-weight:${Number(b.linkWeight || 600)};text-decoration:${linkDec};">${escapeHtml(b.linkLabel)}</a>` : ''}
                  </td>
                </tr>
              </table>
            </td>
          </tr>`;
      }

      case 'footerMuted':
        return wrap(`
          <div style="font-size:${Number(b.size || 12)}px;font-weight:${Number(b.fontWeight || 400)};letter-spacing:${Number(b.letterSpacing ?? 0)}px;color:${escapeHtml(b.color)};text-align:${escapeHtml(b.align || 'center')};line-height:${Number(b.lineHeight || 1.5)};">
            ${formatInlineMarkdown(b.text, b.linkColor || '#64748b')}
          </div>`);

      default:
        return '';
    }
  }

  function renderEmailHtml(docState, options = {}) {
    const theme = docState.theme || {};
    const blocks = docState.blocks || [];
    const maxWidth = Number(theme.maxWidth || 580);
    const radius = Number(theme.cardRadius ?? 18);
    const outerBg = escapeHtml(theme.outerBg || '#f4f6fb');
    const outerPadY = Number(theme.outerPadY ?? 28);
    const cardBg = escapeHtml(theme.cardBg || '#ffffff');
    const cardBorderW = theme.cardBorderWidth !== undefined ? Number(theme.cardBorderWidth) : 1;
    const cardBorder = escapeHtml(theme.cardBorder || 'transparent');
    const preheader = escapeHtml(docState.preheader || '');
    const signatureHtml = options.signatureHtml ? String(options.signatureHtml) : '';

    let rowsHtml = blocks
      .map((b, i) => renderBlockRow(b, theme, i === 0, i === blocks.length - 1))
      .join('\n');

    if (blocks.length === 0 && options.previewEmpty) {
      rowsHtml = `
        <tr>
          <td align="center" style="padding:56px 32px;font-family:${theme.fontFamily || 'Arial, sans-serif'};">
            <div style="border:2px dashed #cbd5e1;border-radius:14px;padding:34px 20px;color:#64748b;font-size:14px;line-height:1.5;">
              <strong style="display:block;color:#334155;font-size:16px;margin-bottom:6px;">Pusty szablon</strong>
              Kliknij <strong>„Dodaj blok”</strong> po lewej stronie, aby zbudować wiadomość od zera.
            </div>
          </td>
        </tr>`;
    }

    const signatureBlock = signatureHtml
      ? `
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:${maxWidth}px;margin:16px auto 0 auto;">
          <tr>
            <td style="padding:8px 4px;font-family:${theme.fontFamily || 'Arial, sans-serif'};">
              ${signatureHtml}
            </td>
          </tr>
        </table>`
      : '';

    return `<!DOCTYPE html>
<html lang="pl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta http-equiv="X-UA-Compatible" content="IE=edge" />
  <title>${escapeHtml(docState.subject || 'Mail Studio')}</title>
</head>
<body style="margin:0;padding:0;background-color:${outerBg};-webkit-font-smoothing:antialiased;">
  ${preheader ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;font-size:1px;line-height:1px;">${preheader}&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;</div>` : ''}
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${outerBg}" style="background-color:${outerBg};width:100%;">
    <tr>
      <td align="center" style="padding:${outerPadY}px 14px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:${maxWidth}px;width:100%;border-collapse:separate;background-color:${cardBg};border:${cardBorderW}px solid ${cardBorder};border-radius:${radius}px;">
          ${rowsHtml}
        </table>
        ${signatureBlock}
      </td>
    </tr>
  </table>
</body>
</html>`;
  }

  function renderPlainText(docState) {
    const out = [];
    for (const b of docState.blocks || []) {
      switch (b.type) {
        case 'eyebrow':
        case 'heading':
        case 'text':
        case 'note':
        case 'footerMuted':
        case 'pillBadge':
          out.push(stripMarkdown(b.text));
          break;
        case 'callout':
          out.push(`${b.eyebrow ? b.eyebrow + ':\n' : ''}${stripMarkdown(b.text)}`);
          break;
        case 'image':
          out.push(`[Obrazek: ${b.alt || ''}] ${b.linkUrl || b.url || ''}`.trim());
          break;
        case 'heroCard':
          out.push(`[${b.label}] ${stripMarkdown(b.value)}${b.subtext ? ' — ' + stripMarkdown(b.subtext) : ''}`);
          break;
        case 'infoCard':
          out.push(`${b.label}:\n${stripMarkdown(b.text)}`);
          break;
        case 'scheduleBox':
          out.push(`${b.eyebrow ? b.eyebrow + ' — ' : ''}${stripMarkdown(b.title)}`);
          for (const item of b.items || []) {
            out.push(`• ${item.dayLabel} ${item.dayNum} | ${item.category}: ${stripMarkdown(item.title)}`);
          }
          break;
        case 'button':
        case 'roundButton':
          out.push(`${b.caption || b.label}: ${b.url}`);
          break;
        case 'buttonGroup':
          for (const btn of b.buttons || []) out.push(`${btn.label}: ${btn.url}`);
          break;
        case 'socialLinks':
          out.push((b.items || []).map((i) => `${i.label}: ${i.url}`).join(' | '));
          break;
        case 'twoColumns':
          if (b.left) out.push(`${b.left.title || ''}\n${stripMarkdown(b.left.text || '')}${b.left.btnLabel ? `\n${b.left.btnLabel}: ${b.left.btnUrl}` : ''}`);
          if (b.right) out.push(`${b.right.title || ''}\n${stripMarkdown(b.right.text || '')}${b.right.btnLabel ? `\n${b.right.btnLabel}: ${b.right.btnUrl}` : ''}`);
          break;
        case 'emptyCard':
          if (b.text) out.push(stripMarkdown(b.text));
          break;
        case 'divider':
          out.push('---');
          break;
        case 'signoff':
          out.push(`${stripMarkdown(b.lead)}\n${stripMarkdown(b.name)}`);
          break;
        case 'footerBox':
          out.push(`${b.title}\n${stripMarkdown(b.lines)}${b.linkLabel ? `\n${b.linkLabel}: ${b.linkUrl}` : ''}`);
          break;
      }
    }
    return out.filter(Boolean).join('\n\n');
  }

  return { BLOCK_TYPES, clone, uid, renderEmailHtml, renderPlainText };
})();
