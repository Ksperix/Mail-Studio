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

    // 1. Najpierw linki, aby podkreślniki/gwiazdki w URL nie psuły formatowania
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

  // Nazwy ikon odpowiadają bibliotece Lucide Icons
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
        align: 'left',
        padTop: 0,
        padBottom: 8,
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
        color: '#334155',
        linkColor: '#2563eb',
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
        alt: 'Grafika',
        width: 240,
        align: 'center',
        radius: 12,
        linkUrl: '',
        padTop: 0,
        padBottom: 18,
      }),
      snippet: (b) => b.alt || b.url,
    },
    heroCard: {
      label: 'Karta Hero',
      icon: 'credit-card',
      group: 'Karty',
      create: () => ({
        id: uid('hero'),
        type: 'heroCard',
        label: 'WYRÓŻNIONE',
        value: 'Jan',
        subtext: '',
        bg: '#1c263b',
        labelColor: '#f0c451',
        valueColor: '#ffffff',
        radius: 14,
        align: 'center',
        valign: 'middle',
        minHeight: 0,
        linkUrl: '',
        padTop: 0,
        padBottom: 16,
      }),
      snippet: (b) => `${b.label}: ${b.value}`,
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
        labelColor: '#64748b',
        textColor: '#0f172a',
        linkColor: '#2563eb',
        radius: 14,
        align: 'left',
        valign: 'top',
        minHeight: 0,
        padTop: 0,
        padBottom: 18,
      }),
      snippet: (b) => `${b.label}: ${stripMarkdown(b.text)}`,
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
        eyebrow: 'HARMONOGRAM',
        title: 'Najważniejsze punkty',
        boxBg: '#2563eb',
        radius: 18,
        valign: 'middle',
        padTop: 0,
        padBottom: 22,
        items: [
          {
            dayLabel: 'PON',
            dayNum: '12',
            badgeColor: '#dc2626',
            category: 'ETAP 1',
            title: 'Przykładowe wydarzenie lub zadanie',
            icon: '🚀',
            highlight: false,
          },
        ],
      }),
      snippet: (b) => `${b.title} (${(b.items || []).length} poz.)`,
    },
    button: {
      label: 'Przycisk CTA',
      icon: 'mouse-pointer-click',
      group: 'Układ',
      create: () => ({
        id: uid('btn'),
        type: 'button',
        label: 'Zobacz więcej',
        url: 'https://www.ksperix.dev',
        bg: '#2563eb',
        textColor: '#ffffff',
        align: 'center',
        radius: 10,
        padTop: 4,
        padBottom: 18,
      }),
      snippet: (b) => b.label,
    },
    divider: {
      label: 'Linia dzieląca',
      icon: 'minus',
      group: 'Układ',
      create: () => ({
        id: uid('div'),
        type: 'divider',
        color: '#e2e8f0',
        padTop: 4,
        padBottom: 16,
      }),
      snippet: () => 'Separator poziomy',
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
        lineHeight: 1.55,
        color: '#64748b',
        linkColor: '#0f172a',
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
        leadColor: '#0f172a',
        nameColor: '#475569',
        align: 'left',
        padTop: 4,
        padBottom: 22,
      }),
      snippet: (b) => `${b.lead} ${b.name}`,
    },
    footerBox: {
      label: 'Stopka blokowa',
      icon: 'panel-bottom',
      group: 'Stopka',
      create: () => ({
        id: uid('fbox'),
        type: 'footerBox',
        title: 'Nazwa Projektu',
        lines: 'Kraków, Polska\nWiadomość wysłana do członków społeczności.',
        linkLabel: 'Wypisz się',
        linkUrl: 'https://www.ksperix.dev',
        bg: '#4f73d9',
        textColor: '#ffffff',
        align: 'left',
        flush: true,
        padTop: 22,
        padBottom: 24,
      }),
      snippet: (b) => b.title,
    },
    footerMuted: {
      label: 'Stopka tekstowa',
      icon: 'text',
      group: 'Stopka',
      create: () => ({
        id: uid('fmut'),
        type: 'footerMuted',
        text: 'Wiadomość wysłana automatycznie.',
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
    const widthPct = b.widthPct ? Math.max(20, Math.min(100, Number(b.widthPct))) : 100;
    const outerAlign = b.align === 'justify' ? 'left' : escapeHtml(b.align || 'left');

    const wrap = (innerHtml) => {
      const sizedInner =
        widthPct < 100
          ? `<table role="presentation" width="${widthPct}%" align="${outerAlign}" cellpadding="0" cellspacing="0" border="0" style="width:${widthPct}%;"><tr><td valign="${valign}" style="vertical-align:${valign};font-family:${font};">${innerHtml}</td></tr></table>`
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
        const content = `<div style="font-size:${Number(b.size || 11)}px;font-weight:${fw};letter-spacing:${ls}px;text-transform:uppercase;color:${escapeHtml(b.color)};text-align:${escapeHtml(b.align || 'left')};line-height:${lh};">${formatInlineMarkdown(b.text, b.color)}</div>`;
        return wrap(wrapOptionalLink(content, b.linkUrl));
      }

      case 'heading': {
        const fw = Number(b.fontWeight || (b.level === 'h1' ? 800 : 700));
        const size = Number(b.size || (b.level === 'h1' ? 26 : 20));
        const ls = b.letterSpacing !== undefined ? Number(b.letterSpacing) : -0.3;
        const lh = Number(b.lineHeight || 1.25);
        const content = `<div style="font-size:${size}px;font-weight:${fw};color:${escapeHtml(b.color)};text-align:${escapeHtml(b.align || 'left')};line-height:${lh};letter-spacing:${ls}px;">${formatInlineMarkdown(b.text, b.color)}</div>`;
        return wrap(wrapOptionalLink(content, b.linkUrl));
      }

      case 'text': {
        const fw = Number(b.fontWeight || 400);
        const lh = Number(b.lineHeight || 1.6);
        const ls = b.letterSpacing !== undefined ? `letter-spacing:${Number(b.letterSpacing)}px;` : '';
        return wrap(`
          <div style="font-size:${Number(b.size || 15)}px;font-weight:${fw};color:${escapeHtml(b.color)};text-align:${escapeHtml(b.align || 'left')};line-height:${lh};${ls}">
            ${formatInlineMarkdown(b.text, b.linkColor || '#2563eb')}
          </div>`);
      }

      case 'image': {
        const imgW = Math.max(24, Number(b.width || 240));
        const radius = Number(b.radius || 0);
        const imgHtml = `<img src="${escapeHtml(sanitizeUrl(b.url))}" alt="${escapeHtml(b.alt || '')}" width="${imgW}" style="display:block;max-width:100%;height:auto;border:0;outline:none;text-decoration:none;border-radius:${radius}px;${b.align === 'center' ? 'margin:0 auto;' : b.align === 'right' ? 'margin-left:auto;' : ''}" />`;
        return wrap(wrapOptionalLink(imgHtml, b.linkUrl));
      }

      case 'heroCard': {
        const vAlignCard = escapeHtml(b.valign || 'middle');
        const hAlignCard = escapeHtml(b.align || 'center');
        const minH = Number(b.minHeight || 0);
        const heightStyle = minH > 0 ? `height:${minH}px;` : '';
        const heightAttr = minH > 0 ? ` height="${minH}"` : '';
        const cardHtml = `
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;background-color:${escapeHtml(b.bg)};border-radius:${Number(b.radius || 14)}px;">
            <tr>
              <td valign="${vAlignCard}" align="${hAlignCard}"${heightAttr} style="padding:24px 20px;vertical-align:${vAlignCard};text-align:${hAlignCard};font-family:${font};${heightStyle}">
                ${b.label ? `<div style="font-size:11px;font-weight:700;letter-spacing:1.6px;text-transform:uppercase;color:${escapeHtml(b.labelColor)};margin-bottom:8px;">${escapeHtml(b.label)}</div>` : ''}
                <div style="font-size:28px;font-weight:800;color:${escapeHtml(b.valueColor)};line-height:1.2;">${formatInlineMarkdown(b.value, b.valueColor)}</div>
                ${b.subtext ? `<div style="font-size:13px;color:${escapeHtml(b.labelColor)};margin-top:8px;opacity:0.9;">${formatInlineMarkdown(b.subtext, b.valueColor)}</div>` : ''}
              </td>
            </tr>
          </table>`;
        return wrap(wrapOptionalLink(cardHtml, b.linkUrl));
      }

      case 'infoCard': {
        const vAlignCard = escapeHtml(b.valign || 'top');
        const hAlignCard = escapeHtml(b.align || 'left');
        const borderW = b.borderWidth !== undefined ? Number(b.borderWidth) : 1;
        const minH = Number(b.minHeight || 0);
        const heightStyle = minH > 0 ? `height:${minH}px;` : '';
        const heightAttr = minH > 0 ? ` height="${minH}"` : '';
        return wrap(`
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;background-color:${escapeHtml(b.bg)};border:${borderW}px solid ${escapeHtml(b.borderColor)};border-radius:${Number(b.radius || 14)}px;">
            <tr>
              <td valign="${vAlignCard}" align="${hAlignCard === 'justify' ? 'left' : hAlignCard}"${heightAttr} style="padding:20px 22px;vertical-align:${vAlignCard};text-align:${hAlignCard};font-family:${font};${heightStyle}">
                ${b.label ? `<div style="font-size:11px;font-weight:700;letter-spacing:1.3px;text-transform:uppercase;color:${escapeHtml(b.labelColor)};margin-bottom:8px;">${escapeHtml(b.label)}</div>` : ''}
                <div style="font-size:15px;color:${escapeHtml(b.textColor)};line-height:1.55;">${formatInlineMarkdown(b.text, b.linkColor || '#2563eb')}</div>
              </td>
            </tr>
          </table>`);
      }

      case 'scheduleBox': {
        const itemValign = escapeHtml(b.valign || 'middle');
        const itemsHtml = (b.items || [])
          .map((item, idx) => {
            const bg = item.highlight ? '#fff5cf' : '#ffffff';
            const mb = idx === b.items.length - 1 ? 0 : 10;
            return `
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;background-color:${bg};border-radius:14px;margin-bottom:${mb}px;">
                <tr>
                  <td width="56" valign="${itemValign}" align="center" style="padding:12px 0 12px 14px;vertical-align:${itemValign};font-family:${font};">
                    <div style="display:inline-block;background-color:${escapeHtml(item.badgeColor || '#dc2626')};color:#ffffff;font-size:10px;font-weight:800;letter-spacing:0.6px;line-height:1;padding:4px 7px;border-radius:6px;text-transform:uppercase;">${escapeHtml(item.dayLabel)}</div>
                    <div style="font-size:22px;font-weight:800;color:#0f172a;line-height:1.25;margin-top:4px;">${escapeHtml(item.dayNum)}</div>
                  </td>
                  <td valign="${itemValign}" align="left" style="padding:12px 10px 12px 14px;vertical-align:${itemValign};font-family:${font};text-align:left;">
                    ${item.category ? `<div style="font-size:10px;font-weight:700;letter-spacing:0.9px;text-transform:uppercase;color:${escapeHtml(b.boxBg || '#2563eb')};margin-bottom:3px;">${escapeHtml(item.category)}</div>` : ''}
                    <div style="font-size:14px;font-weight:700;color:#0f172a;line-height:1.35;">${formatInlineMarkdown(item.title, '#0f172a')}</div>
                  </td>
                  <td width="44" valign="${itemValign}" align="center" style="padding:12px 14px 12px 4px;vertical-align:${itemValign};font-size:24px;line-height:1;">
                    ${escapeHtml(item.icon || '')}
                  </td>
                </tr>
              </table>`;
          })
          .join('');

        return wrap(`
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;background-color:${escapeHtml(b.boxBg)};border-radius:${Number(b.radius || 18)}px;">
            <tr>
              <td style="padding:20px 20px 22px 20px;font-family:${font};text-align:left;">
                ${b.showTopBar ? `
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-bottom:14px;">
                  <tr>
                    <td style="height:8px;background-color:${escapeHtml(b.topBarColor || '#0f172a')};border-radius:4px;font-size:0;line-height:0;">&nbsp;</td>
                  </tr>
                </table>` : ''}
                ${b.eyebrow ? `<div style="font-size:11px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;color:#dbeafe;margin-bottom:4px;">${escapeHtml(b.eyebrow)}</div>` : ''}
                ${b.title ? `<div style="font-size:21px;font-weight:800;color:#ffffff;line-height:1.25;margin-bottom:16px;">${formatInlineMarkdown(b.title, '#ffffff')}</div>` : ''}
                ${itemsHtml}
              </td>
            </tr>
          </table>`);
      }

      case 'button': {
        const align = b.align === 'justify' ? 'center' : escapeHtml(b.align || 'center');
        const btnWidth = b.align === 'justify' ? ' width="100%" style="border-collapse:separate;width:100%;"' : ' style="border-collapse:separate;"';
        return wrap(`
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
            <tr>
              <td align="${align}">
                <table role="presentation" cellpadding="0" cellspacing="0" border="0"${btnWidth}>
                  <tr>
                    <td align="center" bgcolor="${escapeHtml(b.bg)}" style="background-color:${escapeHtml(b.bg)};border-radius:${Number(b.radius || 10)}px;">
                      <a href="${escapeHtml(sanitizeUrl(b.url))}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:13px 26px;font-family:${font};font-size:14px;font-weight:700;color:${escapeHtml(b.textColor)};text-decoration:none;border-radius:${Number(b.radius || 10)}px;">
                        ${escapeHtml(b.label)}
                      </a>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>`);
      }

      case 'divider':
        return wrap(`
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
            <tr>
              <td style="border-top:${Number(b.borderWidth || 1)}px solid ${escapeHtml(b.color)};font-size:0;line-height:0;">&nbsp;</td>
            </tr>
          </table>`);

      case 'note':
        return wrap(`
          <div style="font-size:${Number(b.size || 13)}px;color:${escapeHtml(b.color)};text-align:${escapeHtml(b.align || 'center')};line-height:${Number(b.lineHeight || 1.55)};">
            ${formatInlineMarkdown(b.text, b.linkColor || '#0f172a')}
          </div>`);

      case 'signoff':
        return wrap(`
          <div style="text-align:${escapeHtml(b.align || 'left')};font-size:15px;line-height:1.55;">
            <div style="font-weight:800;color:${escapeHtml(b.leadColor)};margin-bottom:2px;">${formatInlineMarkdown(b.lead, b.leadColor)}</div>
            <div style="color:${escapeHtml(b.nameColor)};">${formatInlineMarkdown(b.name, b.nameColor)}</div>
          </div>`);

      case 'footerBox': {
        const radius = Number(theme.cardRadius ?? 18);
        const br = b.flush ? `0 0 ${Math.max(0, radius - 1)}px ${Math.max(0, radius - 1)}px` : `${radius}px`;
        const outerPad = b.flush ? '0' : `0 ${padRight}px 24px ${padLeft}px`;
        const fAlign = escapeHtml(b.align || 'left');
        return `
          <tr>
            <td style="padding:${outerPad};font-family:${font};">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;background-color:${escapeHtml(b.bg)};border-radius:${br};">
                <tr>
                  <td align="${fAlign}" style="padding:${Number(b.padTop || 22)}px ${padRight}px ${Number(b.padBottom || 24)}px ${padLeft}px;text-align:${fAlign};font-family:${font};color:${escapeHtml(b.textColor)};font-size:13px;line-height:1.55;">
                    ${b.title ? `<div style="font-weight:700;font-size:13px;margin-bottom:4px;">${escapeHtml(b.title)}</div>` : ''}
                    ${b.lines ? `<div style="opacity:0.95;margin-bottom:${b.linkLabel ? '10px' : '0'};">${formatInlineMarkdown(b.lines, b.textColor)}</div>` : ''}
                    ${b.linkLabel ? `<a href="${escapeHtml(sanitizeUrl(b.linkUrl))}" target="_blank" rel="noopener noreferrer" style="color:${escapeHtml(b.textColor)};text-decoration:underline;font-weight:500;">${escapeHtml(b.linkLabel)}</a>` : ''}
                  </td>
                </tr>
              </table>
            </td>
          </tr>`;
      }

      case 'footerMuted':
        return wrap(`
          <div style="font-size:${Number(b.size || 12)}px;color:${escapeHtml(b.color)};text-align:${escapeHtml(b.align || 'center')};line-height:1.5;">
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
    const cardBg = escapeHtml(theme.cardBg || '#ffffff');
    const cardBorder = escapeHtml(theme.cardBorder || 'transparent');
    const preheader = escapeHtml(docState.preheader || '');
    const signatureHtml = options.signatureHtml ? String(options.signatureHtml) : '';

    const rowsHtml = blocks
      .map((b, i) => renderBlockRow(b, theme, i === 0, i === blocks.length - 1))
      .join('\n');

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
  <title>${escapeHtml(docState.subject || '')}</title>
</head>
<body style="margin:0;padding:0;background-color:${outerBg};-webkit-font-smoothing:antialiased;">
  ${preheader ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;font-size:1px;line-height:1px;">${preheader}&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;</div>` : ''}
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${outerBg}" style="background-color:${outerBg};width:100%;">
    <tr>
      <td align="center" style="padding:28px 14px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:${maxWidth}px;width:100%;border-collapse:separate;background-color:${cardBg};border:1px solid ${cardBorder};border-radius:${radius}px;">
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
          out.push(stripMarkdown(b.text));
          break;
        case 'image':
          out.push(`[Obrazek: ${b.alt || ''}] ${b.linkUrl || b.url || ''}`.trim());
          break;
        case 'heroCard':
          out.push(`[${b.label}] ${b.value}${b.subtext ? ' — ' + b.subtext : ''}`);
          break;
        case 'infoCard':
          out.push(`${b.label}:\n${stripMarkdown(b.text)}`);
          break;
        case 'scheduleBox':
          out.push(`${b.eyebrow ? b.eyebrow + ' — ' : ''}${b.title}`);
          for (const item of b.items || []) {
            out.push(`• ${item.dayLabel} ${item.dayNum} | ${item.category}: ${item.title}`);
          }
          break;
        case 'button':
          out.push(`${b.label}: ${b.url}`);
          break;
        case 'divider':
          out.push('---');
          break;
        case 'signoff':
          out.push(`${b.lead}\n${b.name}`);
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
