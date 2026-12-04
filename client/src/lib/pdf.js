// Generador de PDF propio, sin librerías: texto, rectángulos, líneas y el logo en vector.
// Usa las fuentes Helvetica que traen todos los lectores de PDF, así el archivo pesa muy poco.

// Ancho de cada letra (código 32 a 255, en milésimas del tamaño de la letra)
const REGULAR = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584,761,556,0,222,556,333,1000,556,556,333,1000,667,333,1000,0,611,0,0,222,222,333,333,350,556,1000,333,1000,500,333,944,0,500,667,278,333,556,556,556,556,260,556,333,737,370,556,584,333,737,333,400,584,333,333,333,556,537,278,333,333,365,556,834,834,834,611,667,667,667,667,667,667,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,500,556,556,556,556,278,278,278,278,556,556,556,556,556,556,556,584,611,556,556,556,556,500,556,500];
const BOLD = [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584,761,556,0,278,556,500,1000,556,556,333,1000,667,333,1000,0,611,0,0,278,278,500,500,350,556,1000,333,1000,556,333,944,0,500,667,278,333,556,556,556,556,280,556,333,737,370,556,584,333,737,333,400,584,333,333,333,611,556,278,333,333,365,556,834,834,834,611,722,722,722,722,722,722,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,556,556,556,556,556,278,278,278,278,611,611,611,611,611,611,611,584,611,611,611,611,611,556,611,556];

// Letras fuera de Latin-1 que sí existen en la codificación de Windows (WinAnsi)
const WIN_ANSI_EXTRA = { '€': 0x80, '…': 0x85, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '•': 0x95, '–': 0x96, '—': 0x97 };

function toWinAnsi(text) {
  const codes = [];
  for (const char of String(text ?? '').normalize('NFC')) {
    const point = char.codePointAt(0);
    if (point >= 32 && point <= 126) codes.push(point);
    else if (point >= 160 && point <= 255) codes.push(point);
    else if (WIN_ANSI_EXTRA[char]) codes.push(WIN_ANSI_EXTRA[char]);
    else if (char === '\n' || char === '\t') codes.push(32);
    else codes.push(63); // "?"
  }
  return codes;
}

function escapeCodes(codes) {
  let out = '';
  for (const code of codes) {
    if (code === 40 || code === 41 || code === 92) out += `\\${String.fromCharCode(code)}`;
    else if (code < 32 || code > 126) out += `\\${code.toString(8).padStart(3, '0')}`;
    else out += String.fromCharCode(code);
  }
  return out;
}

const n = (value) => (Math.round(value * 100) / 100).toString();

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  const value = parseInt(clean.length === 3 ? clean.replace(/./g, '$&$&') : clean, 16);
  return [((value >> 16) & 255) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255].map(n).join(' ');
}

// El logo de Tribu (la T con el arco), con las mismas medidas que Logo.jsx
const LOGO_W = 435;
const LOGO_H = 280;
const LOGO_PATHS = [
  [['M', 158, 5], ['L', 422, 5], ['L', 414, 21], ['L', 166, 21], ['Z']],
  [['M', 270, 21], ['L', 315, 21], ['L', 315, 236], ['L', 305, 275], ['L', 281, 240], ['Z']],
  [['M', 10, 125], ['C', 150, 52, 350, 18, 425, 250], ['C', 350, 95, 190, 78, 10, 125], ['Z']],
];

export const PAGE = { width: 612, height: 792 }; // carta (8.5 × 11 in)

export class PdfDoc {
  constructor() {
    this.pages = [];
    this.page();
  }

  /** Página nueva; las coordenadas van desde arriba a la izquierda, en puntos */
  page() {
    this.current = [];
    this.pages.push(this.current);
    return this;
  }

  get pageCount() {
    return this.pages.length;
  }

  /** Dibuja algo en cada página ya creada (pie de página con "Página 1 de 3") */
  forEachPage(draw) {
    const current = this.current;
    this.pages.forEach((ops, index) => {
      this.current = ops;
      draw(index + 1, this.pages.length);
    });
    this.current = current;
  }

  textWidth(text, size = 11, bold = false) {
    const table = bold ? BOLD : REGULAR;
    return toWinAnsi(text).reduce((sum, code) => sum + (table[code - 32] ?? 556), 0) * (size / 1000);
  }

  /** Corta el texto con "…" si no cabe */
  fit(text, maxWidth, size = 11, bold = false) {
    const value = String(text ?? '');
    if (this.textWidth(value, size, bold) <= maxWidth) return value;
    let cut = value;
    while (cut.length && this.textWidth(`${cut}…`, size, bold) > maxWidth) cut = cut.slice(0, -1);
    return `${cut.trimEnd()}…`;
  }

  /** Parte el texto en renglones que caben en maxWidth */
  wrap(text, maxWidth, size = 11, bold = false) {
    const lines = [];
    let line = '';
    for (const word of String(text ?? '').split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (this.textWidth(next, size, bold) <= maxWidth || !line) line = next;
      else {
        lines.push(line);
        line = word;
      }
    }
    if (line) lines.push(line);
    return lines;
  }

  text(value, x, y, { size = 11, bold = false, color = '#222222', align = 'left', maxWidth } = {}) {
    const content = maxWidth ? this.fit(value, maxWidth, size, bold) : String(value ?? '');
    const width = this.textWidth(content, size, bold);
    const left = align === 'right' ? x - width : align === 'center' ? x - width / 2 : x;
    this.current.push(
      `BT /${bold ? 'F2' : 'F1'} ${n(size)} Tf ${hexToRgb(color)} rg ${n(left)} ${n(PAGE.height - y)} Td (${escapeCodes(toWinAnsi(content))}) Tj ET`,
    );
    return width;
  }

  rect(x, y, width, height, { fill, stroke, lineWidth = 1, radius = 0 } = {}) {
    const ops = [];
    if (fill) ops.push(`${hexToRgb(fill)} rg`);
    if (stroke) ops.push(`${hexToRgb(stroke)} RG ${n(lineWidth)} w`);
    const bottom = PAGE.height - y - height;
    if (radius > 0) {
      // Esquinas redondeadas con curvas Bézier
      const r = Math.min(radius, width / 2, height / 2);
      const k = r * 0.5523;
      const x2 = x + width;
      const y2 = bottom + height;
      ops.push(
        `${n(x + r)} ${n(bottom)} m ${n(x2 - r)} ${n(bottom)} l ${n(x2 - r + k)} ${n(bottom)} ${n(x2)} ${n(bottom + r - k)} ${n(x2)} ${n(bottom + r)} c`,
        `${n(x2)} ${n(y2 - r)} l ${n(x2)} ${n(y2 - r + k)} ${n(x2 - r + k)} ${n(y2)} ${n(x2 - r)} ${n(y2)} c`,
        `${n(x + r)} ${n(y2)} l ${n(x + r - k)} ${n(y2)} ${n(x)} ${n(y2 - r + k)} ${n(x)} ${n(y2 - r)} c`,
        `${n(x)} ${n(bottom + r)} l ${n(x)} ${n(bottom + r - k)} ${n(x + r - k)} ${n(bottom)} ${n(x + r)} ${n(bottom)} c h`,
      );
    } else {
      ops.push(`${n(x)} ${n(bottom)} ${n(width)} ${n(height)} re`);
    }
    ops.push(fill && stroke ? 'B' : fill ? 'f' : 'S');
    this.current.push(ops.join(' '));
  }

  line(x1, y1, x2, y2, { color = '#ece3d8', width = 0.75 } = {}) {
    this.current.push(
      `${hexToRgb(color)} RG ${n(width)} w ${n(x1)} ${n(PAGE.height - y1)} m ${n(x2)} ${n(PAGE.height - y2)} l S`,
    );
  }

  /** Palomita (para "llegó") */
  check(x, y, size, color = '#0d8a62') {
    const bottom = PAGE.height - y;
    this.current.push(
      `${hexToRgb(color)} RG 1.6 w 1 J 1 j ${n(x + size * 0.18)} ${n(bottom - size * 0.52)} m ${n(x + size * 0.42)} ${n(bottom - size * 0.76)} l ${n(x + size * 0.84)} ${n(bottom - size * 0.24)} l S 0 J 0 j`,
    );
  }

  /** Logo de Tribu con su ancho en puntos; la esquina de arriba a la izquierda en (x, y) */
  logo(x, y, width, color = '#c2470a') {
    const scale = width / LOGO_W;
    const px = (value) => n(x + value * scale);
    const py = (value) => n(PAGE.height - y - value * scale);
    const ops = [`${hexToRgb(color)} rg`];
    for (const path of LOGO_PATHS) {
      for (const [command, ...values] of path) {
        if (command === 'M') ops.push(`${px(values[0])} ${py(values[1])} m`);
        else if (command === 'L') ops.push(`${px(values[0])} ${py(values[1])} l`);
        else if (command === 'C') {
          ops.push(`${px(values[0])} ${py(values[1])} ${px(values[2])} ${py(values[3])} ${px(values[4])} ${py(values[5])} c`);
        } else if (command === 'Z') ops.push('h');
      }
      ops.push('f');
    }
    this.current.push(ops.join(' '));
    return (LOGO_H / LOGO_W) * width;
  }

  /** Arma el archivo PDF y lo devuelve como bytes */
  bytes({ title = 'Tribu Fit Club', author = 'Tribu Fit Club' } = {}) {
    const objects = [];
    const add = (body) => {
      objects.push(body);
      return objects.length;
    };
    const catalog = add(null);
    const pagesRef = add(null);
    const regular = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
    const bold = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
    const kids = [];
    for (const ops of this.pages) {
      const stream = ops.join('\n');
      const content = add(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
      kids.push(
        add(
          `<< /Type /Page /Parent ${pagesRef} 0 R /MediaBox [0 0 ${PAGE.width} ${PAGE.height}] ` +
            `/Resources << /Font << /F1 ${regular} 0 R /F2 ${bold} 0 R >> >> /Contents ${content} 0 R >>`,
        ),
      );
    }
    objects[catalog - 1] = `<< /Type /Catalog /Pages ${pagesRef} 0 R >>`;
    objects[pagesRef - 1] = `<< /Type /Pages /Kids [${kids.map((id) => `${id} 0 R`).join(' ')}] /Count ${kids.length} >>`;
    const info = add(
      `<< /Title (${escapeCodes(toWinAnsi(title))}) /Author (${escapeCodes(toWinAnsi(author))}) /Producer (Tribu Fit Club) >>`,
    );

    let out = '%PDF-1.4\n%âãÏÓ\n';
    const offsets = [];
    objects.forEach((body, index) => {
      offsets.push(out.length);
      out += `${index + 1} 0 obj\n${body}\nendobj\n`;
    });
    const xref = out.length;
    out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
    out += offsets.map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`).join('');
    out += `trailer\n<< /Size ${objects.length + 1} /Root ${catalog} 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;

    // Todo es texto de un byte por letra: se copia directo a bytes
    const bytes = new Uint8Array(out.length);
    for (let i = 0; i < out.length; i += 1) bytes[i] = out.charCodeAt(i) & 255;
    return bytes;
  }
}

// En la vista previa dentro de Claude las descargas pasan por el visor; en la página real, por el navegador.
let viewerDownloads;
function viewerSaver() {
  if (viewerDownloads === undefined) {
    const claude = typeof window !== 'undefined' ? window.claude : undefined;
    viewerDownloads =
      claude && typeof claude.use === 'function'
        ? Promise.resolve(claude.use('downloads')).catch(() => null)
        : Promise.resolve(null);
  }
  return viewerDownloads;
}
viewerSaver();

/**
 * Descarga el PDF (en el celular se abre o se guarda en Archivos).
 * Devuelve true si se entregó, false si la persona lo canceló o no se pudo.
 */
export async function downloadPdf(doc, filename, meta) {
  return downloadFile(new Blob([doc.bytes(meta)], { type: 'application/pdf' }), filename);
}

/** Descarga cualquier archivo generado en el navegador (PDF, CSV para Excel…) */
export async function downloadFile(blob, filename) {
  const saver = await viewerSaver();
  if (saver) {
    try {
      await saver.save({ filename, data: blob });
      return true;
    } catch (error) {
      if (error?.code === 'declined' || error?.code === 'rate_limited') return false;
      // Cualquier otro problema: intenta la descarga normal del navegador
    }
  }
  return linkDownload(blob, filename);
}

function linkDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return true;
}
