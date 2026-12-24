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

  function formatInlineMarkdown(raw, linkColor = '#2d55d4') {
    const input = String(raw ?? '');
    const tokens = [];
    const withPlaceholders = input.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, url) => {
      const safeUrl = sanitizeUrl(url);
      const idx = tokens.length;
      tokens.push(
        `<a href="${escapeHtml(safeUrl)}" style="color:${escapeHtml(linkColor)};text-decoration:underline;font-weight:600;" target="_blank" rel="noopener noreferrer">${escapeHtml(label)}</a>`
      );
      return `\u0000LINK${idx}\u0000`;
    });

    let out = escapeHtml(withPlaceholders);
    out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    out = out.replace(/\*([^*\n]+)\*/g, '<em>$1</em>');
    out = out.replace(/\r?\n/g, '<br />');
    out = out.replace(/\u0000LINK(\d+)\u0000/g, (_, idx) => tokens[Number(idx)] || '');
    return out;
  }

  function stripMarkdown(raw) {
    return String(raw ?? '')
      .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '$1 ($2)')
      .replace(/\*\*([^*]+)\*\*/g, '$1')
      .replace(/\*([^*\n]+)\*/g, '$1');
  }

  function uid(prefix = 'blk') {
    return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  }

  const BLOCK_TYPES = {
    eyebrow: {
      label: 'Etykieta (Eyebrow)',
      icon: '🏷️',
      create: () => ({
        id: uid('eye'),
        type: 'eyebrow',
        text: 'NOWOŚĆ',
        color: '#2d55d4',
        size: 11,
        align: 'left',
        padTop: 0,
        padBottom: 8,
      }),
      snippet: (b) => b.text,
    },
    heading: {
      label: 'Nagłówek',
      icon: '𝐇',
      create: () => ({
        id: uid('hd'),
        type: 'heading',
        text: 'Nowy nagłówek',
        level: 'h1',
        size: 26,
        color: '#111827',
        align: 'left',
        padTop: 4,
        padBottom: 12,
      }),
      snippet: (b) => b.text,
    },
    text: {
      label: 'Akapit tekstu',
      icon: '¶',
      create: () => ({
        id: uid('txt'),
        type: 'text',
        text: 'Treść akapitu z **pogrubieniem** i [linkiem](https://www.ksperix.dev).',
        size: 15,
        color: '#334155',
        linkColor: '#2d55d4',
        align: 'left',
        padTop: 0,
        padBottom: 16,
      }),
      snippet: (b) => stripMarkdown(b.text),
    },
    heroCard: {
      label: 'Ciemna karta (Hero)',
      icon: '⬛',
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
        padTop: 0,
        padBottom: 16,
      }),
      snippet: (b) => `${b.label}: ${b.value}`,
    },
    infoCard: {
      label: 'Jasna karta z ramką',
      icon: '▢',
      create: () => ({
        id: uid('info'),
        type: 'infoCard',
        label: 'SZCZEGÓŁY',
        text: 'Treść wewnątrz karty z obramowaniem.',
        bg: '#ffffff',
        borderColor: '#e5e7eb',
        labelColor: '#64748b',
        textColor: '#111827',
        linkColor: '#2d55d4',
        radius: 14,
        padTop: 0,
        padBottom: 18,
      }),
      snippet: (b) => `${b.label}: ${b.text}`,
    },
    scheduleBox: {
      label: 'Karta z planem (lista)',
      icon: '📅',
      create: () => ({
        id: uid('sch'),
        type: 'scheduleBox',
        showTopBar: true,
        topBarColor: '#0f172a',
        topBarAccent: '#60a5fa',
        eyebrow: 'HARMONOGRAM',
        title: 'Najważniejsze punkty',
        boxBg: '#2d55d4',
        radius: 18,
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
      icon: '🔘',
      create: () => ({
        id: uid('btn'),
        type: 'button',
        label: 'Zobacz więcej',
        url: 'https://www.ksperix.dev',
        bg: '#2d55d4',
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
      icon: '—',
      create: () => ({
        id: uid('div'),
        type: 'divider',
        color: '#e2e8f0',
        padTop: 4,
        padBottom: 16,
      }),
      snippet: () => 'Separator',
    },
    note: {
      label: 'Notka pomocnicza',
      icon: 'ℹ️',
      create: () => ({
        id: uid('note'),
        type: 'note',
        text: 'W razie pytań napisz na [hello@ksperix.dev](mailto:hello@ksperix.dev).',
        size: 13,
        color: '#64748b',
        linkColor: '#111827',
        align: 'center',
        padTop: 0,
        padBottom: 16,
      }),
      snippet: (b) => stripMarkdown(b.text),
    },
    signoff: {
      label: 'Pozdrowienia / Podpis',
      icon: '✍️',
      create: () => ({
        id: uid('sig'),
        type: 'signoff',
        lead: 'Pozdrawiam serdecznie!',
        name: 'Kacper',
        leadColor: '#111827',
        nameColor: '#475569',
        align: 'left',
        padTop: 4,
        padBottom: 22,
      }),
      snippet: (b) => `${b.lead} ${b.name}`,
    },
    footerBox: {
      label: 'Stopka blokowa (kolorowa)',
      icon: '🟦',
      create: () => ({
        id: uid('fbox'),
        type: 'footerBox',
        title: 'Nazwa Projektu',
        lines: 'Kraków, Polska\nWiadomość wysłana do członków społeczności.',
        linkLabel: 'Wypisz się',
        linkUrl: 'https://www.ksperix.dev',
        bg: '#4f73d9',
        textColor: '#ffffff',
        flush: true,
        padTop: 22,
        padBottom: 24,
      }),
      snippet: (b) => b.title,
    },
    footerMuted: {
      label: 'Stopka systemowa (tekst)',
      icon: '🧾',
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
    const side = Number(theme.sidePad ?? 32);
    const padTop = Number(b.padTop ?? 0) + (isFirst ? Number(theme.cardPadTop ?? 28) : 0);
    const padBottom = Number(b.padBottom ?? 0) + (isLast && b.type !== 'footerBox' ? Number(theme.cardPadBottom ?? 24) : 0);
    const font = theme.fontFamily || 'Arial, sans-serif';

    const wrap = (innerHtml) => `
      <tr>
        <td style="padding:${padTop}px ${side}px ${padBottom}px ${side}px;font-family:${font};">
          ${innerHtml}
        </td>
      </tr>`;

    switch (b.type) {
      case 'eyebrow':
        return wrap(`
          <div style="font-size:${Number(b.size || 11)}px;font-weight:700;letter-spacing:1.3px;text-transform:uppercase;color:${escapeHtml(b.color)};text-align:${escapeHtml(b.align || 'left')};line-height:1.4;">
            ${formatInlineMarkdown(b.text, b.color)}
          </div>`);

      case 'heading': {
        const weight = b.level === 'h1' ? 800 : 700;
        const size = Number(b.size || (b.level === 'h1' ? 26 : 20));
        return wrap(`
          <div style="font-size:${size}px;font-weight:${weight};color:${escapeHtml(b.color)};text-align:${escapeHtml(b.align || 'left')};line-height:1.25;letter-spacing:-0.3px;">
            ${formatInlineMarkdown(b.text, b.color)}
          </div>`);
      }

      case 'text':
        return wrap(`
          <div style="font-size:${Number(b.size || 15)}px;color:${escapeHtml(b.color)};text-align:${escapeHtml(b.align || 'left')};line-height:1.6;">
            ${formatInlineMarkdown(b.text, b.linkColor || '#2d55d4')}
          </div>`);

      case 'heroCard':
        return wrap(`
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;background-color:${escapeHtml(b.bg)};border-radius:${Number(b.radius || 14)}px;">
            <tr>
              <td style="padding:24px 20px;text-align:center;font-family:${font};">
                ${b.label ? `<div style="font-size:11px;font-weight:700;letter-spacing:1.6px;text-transform:uppercase;color:${escapeHtml(b.labelColor)};margin-bottom:8px;">${escapeHtml(b.label)}</div>` : ''}
                <div style="font-size:28px;font-weight:800;color:${escapeHtml(b.valueColor)};line-height:1.2;">${formatInlineMarkdown(b.value, b.valueColor)}</div>
                ${b.subtext ? `<div style="font-size:13px;color:${escapeHtml(b.labelColor)};margin-top:8px;opacity:0.9;">${formatInlineMarkdown(b.subtext, b.valueColor)}</div>` : ''}
              </td>
            </tr>
          </table>`);

      case 'infoCard':
        return wrap(`
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;background-color:${escapeHtml(b.bg)};border:1px solid ${escapeHtml(b.borderColor)};border-radius:${Number(b.radius || 14)}px;">
            <tr>
              <td style="padding:20px 22px;text-align:left;font-family:${font};">
                ${b.label ? `<div style="font-size:11px;font-weight:700;letter-spacing:1.3px;text-transform:uppercase;color:${escapeHtml(b.labelColor)};margin-bottom:8px;">${escapeHtml(b.label)}</div>` : ''}
                <div style="font-size:15px;color:${escapeHtml(b.textColor)};line-height:1.55;">${formatInlineMarkdown(b.text, b.linkColor || '#2d55d4')}</div>
              </td>
            </tr>
          </table>`);

      case 'scheduleBox': {
        const itemsHtml = (b.items || [])
          .map((item, idx) => {
            const bg = item.highlight ? '#fff5cf' : '#ffffff';
            const mb = idx === b.items.length - 1 ? 0 : 10;
            return `
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;background-color:${bg};border-radius:14px;margin-bottom:${mb}px;">
                <tr>
                  <td width="56" valign="middle" align="center" style="padding:12px 0 12px 14px;font-family:${font};">
                    <div style="display:inline-block;background-color:${escapeHtml(item.badgeColor || '#dc2626')};color:#ffffff;font-size:10px;font-weight:800;letter-spacing:0.6px;line-height:1;padding:4px 7px;border-radius:6px;text-transform:uppercase;">${escapeHtml(item.dayLabel)}</div>
                    <div style="font-size:22px;font-weight:800;color:#111827;line-height:1.25;margin-top:4px;">${escapeHtml(item.dayNum)}</div>
                  </td>
                  <td valign="middle" style="padding:12px 10px 12px 14px;font-family:${font};">
                    ${item.category ? `<div style="font-size:10px;font-weight:700;letter-spacing:0.9px;text-transform:uppercase;color:${escapeHtml(b.boxBg || '#2d55d4')};margin-bottom:3px;">${escapeHtml(item.category)}</div>` : ''}
                    <div style="font-size:14px;font-weight:700;color:#111827;line-height:1.35;">${formatInlineMarkdown(item.title, '#111827')}</div>
                  </td>
                  <td width="44" valign="middle" align="center" style="padding:12px 14px 12px 4px;font-size:24px;line-height:1;">
                    ${escapeHtml(item.icon || '')}
                  </td>
                </tr>
              </table>`;
          })
          .join('');

        return wrap(`
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;background-color:${escapeHtml(b.boxBg)};border-radius:${Number(b.radius || 18)}px;">
            <tr>
              <td style="padding:20px 20px 22px 20px;font-family:${font};">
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
        const align = escapeHtml(b.align || 'center');
        return wrap(`
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
            <tr>
              <td align="${align}">
                <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;">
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
              <td style="border-top:1px solid ${escapeHtml(b.color)};font-size:0;line-height:0;">&nbsp;</td>
            </tr>
          </table>`);

      case 'note':
        return wrap(`
          <div style="font-size:${Number(b.size || 13)}px;color:${escapeHtml(b.color)};text-align:${escapeHtml(b.align || 'center')};line-height:1.55;">
            ${formatInlineMarkdown(b.text, b.linkColor || '#111827')}
          </div>`);

      case 'signoff':
        return wrap(`
          <div style="text-align:${escapeHtml(b.align || 'left')};font-size:15px;line-height:1.55;">
            <div style="font-weight:800;color:${escapeHtml(b.leadColor)};margin-bottom:2px;">${formatInlineMarkdown(b.lead, b.leadColor)}</div>
            <div style="color:${escapeHtml(b.nameColor)};">${formatInlineMarkdown(b.name, b.nameColor)}</div>
          </div>`);

      case 'footerBox': {
        const radius = Number(theme.cardRadius ?? 18);
        const br = b.flush ? `0 0 ${radius - 1}px ${radius - 1}px` : `${radius}px`;
        const outerPad = b.flush ? '0' : `0 ${side}px 24px ${side}px`;
        return `
          <tr>
            <td style="padding:${outerPad};font-family:${font};">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;background-color:${escapeHtml(b.bg)};border-radius:${br};">
                <tr>
                  <td style="padding:${Number(b.padTop || 22)}px ${side}px ${Number(b.padBottom || 24)}px ${side}px;font-family:${font};color:${escapeHtml(b.textColor)};font-size:13px;line-height:1.55;">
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
          <div style="font-size:12px;color:${escapeHtml(b.color)};text-align:${escapeHtml(b.align || 'center')};line-height:1.5;">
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
          out.push(`${b.title}\n${b.lines}${b.linkLabel ? `\n${b.linkLabel}: ${b.linkUrl}` : ''}`);
          break;
      }
    }
    return out.filter(Boolean).join('\n\n');
  }

  return { BLOCK_TYPES, clone, uid, renderEmailHtml, renderPlainText };
})();
