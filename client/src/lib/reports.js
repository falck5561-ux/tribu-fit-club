// Los dos PDF del panel: lista de asistencia de una clase y reporte de ventas.
import { formatDateLong, formatTime } from './dates.js';
import { PAGE, PdfDoc } from './pdf.js';
import { shortDate } from './stats.js';

const INK = '#2a2622';
const SOFT = '#6f665c';
const LINE = '#e3dbcf';
const CREAM = '#f6efe4';
const BRASS = '#8d6630';
const BAR = '#a86f1f'; // ámbar validado para gráficas sobre fondo claro
const TRACK = '#efe8dd';
const GOOD = '#2d6a4f';
const LEFT = 48;
const RIGHT = PAGE.width - 48;
const BOTTOM = PAGE.height - 64;

const STATUS_LABEL = { pagada: 'Pagado', reportada: 'Por revisar', pendiente: 'Sin pago', cancelada: 'Cancelada' };
const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);
const money = (value) => `$${Math.round(value).toLocaleString('en-US')}`;

function generatedAt() {
  return new Intl.DateTimeFormat('es-MX', { dateStyle: 'long', timeStyle: 'short' }).format(new Date());
}

function header(doc, label) {
  const logoHeight = doc.logo(LEFT, 40, 44, BRASS);
  doc.text('Tribu Fit Club', LEFT + 54, 40 + logoHeight / 2 + 5, { size: 15, bold: true, color: INK });
  doc.text(label, RIGHT, 40 + logoHeight / 2 + 5, { size: 10, color: SOFT, align: 'right' });
  doc.line(LEFT, 84, RIGHT, 84, { color: LINE, width: 1 });
}

function footer(doc, address) {
  const stamp = `Generado el ${generatedAt()}`;
  doc.forEachPage((page, total) => {
    doc.line(LEFT, PAGE.height - 44, RIGHT, PAGE.height - 44, { color: LINE });
    doc.text(address ? `Tribu Fit Club, ${address}` : 'Tribu Fit Club', LEFT, PAGE.height - 30, { size: 8, color: SOFT });
    doc.text(`${stamp}   |   Página ${page} de ${total}`, RIGHT, PAGE.height - 30, { size: 8, color: SOFT, align: 'right' });
  });
}

function chip(doc, x, y, label, value, color) {
  const text = `${label}: ${value}`;
  const width = doc.textWidth(text, 9, true) + 22;
  doc.rect(x, y, width, 20, { fill: CREAM, radius: 10 });
  doc.rect(x + 9, y + 7.5, 5, 5, { fill: color, radius: 2.5 });
  doc.text(text, x + 18, y + 13.5, { size: 9, bold: true, color: INK });
  return width;
}

/* ---------- Lista de asistencia ---------- */

/**
 * classInfo: { discipline, date, time, coach, capacity }
 * rows: reservas de esa clase (las canceladas se omiten)
 */
export function attendancePdf(classInfo, rows, { address } = {}) {
  const doc = new PdfDoc();
  const people = rows.filter((row) => row.status !== 'cancelada').sort((a, b) => a.fullName.localeCompare(b.fullName, 'es'));
  const showPhone = people.some((row) => row.phone);

  header(doc, 'Lista de asistencia');
  doc.text(classInfo.discipline, LEFT, 124, { size: 26, bold: true, color: INK });
  doc.text(`${capitalize(formatDateLong(classInfo.date))}, ${formatTime(classInfo.time)}`, LEFT, 146, { size: 12, color: INK });
  if (classInfo.coach) doc.text(`Coach: ${classInfo.coach}`, LEFT, 164, { size: 10, color: SOFT });
  doc.text(`${people.length} de ${classInfo.capacity} lugares`, RIGHT, 124, { size: 12, bold: true, color: INK, align: 'right' });

  const counts = { pagada: 0, reportada: 0, pendiente: 0 };
  for (const row of people) counts[row.status] = (counts[row.status] || 0) + 1;
  let chipX = LEFT;
  chipX += chip(doc, chipX, 178, 'Pagadas', counts.pagada, GOOD) + 8;
  chipX += chip(doc, chipX, 178, 'Por revisar', counts.reportada, '#b8801f') + 8;
  chip(doc, chipX, 178, 'Sin pago', counts.pendiente, '#b4443a');

  // Columnas
  const columns = [
    { key: 'n', title: '#', width: 24 },
    { key: 'name', title: 'Nombre', width: showPhone ? 150 : 214 },
    ...(showPhone ? [{ key: 'phone', title: 'WhatsApp', width: 100 }] : []),
    { key: 'tea', title: 'Té', width: 52 },
    { key: 'flavor', title: 'Batido', width: 98 },
    { key: 'pay', title: 'Pago', width: 60 },
    { key: 'in', title: 'Llegó', width: 32 },
  ];
  const ROW = 24;

  const tableHeader = (top) => {
    doc.rect(LEFT, top, RIGHT - LEFT, 22, { fill: CREAM, radius: 4 });
    let x = LEFT + 8;
    for (const column of columns) {
      doc.text(column.title, x, top + 14.5, { size: 8.5, bold: true, color: SOFT });
      x += column.width;
    }
    return top + 22;
  };

  let y = tableHeader(214);
  if (!people.length) {
    doc.text('Todavía no hay reservas para esta clase.', LEFT + 8, y + 28, { size: 11, color: SOFT });
  }
  people.forEach((row, index) => {
    if (y + ROW > BOTTOM) {
      doc.page();
      header(doc, 'Lista de asistencia');
      doc.text(`${classInfo.discipline}, ${formatDateLong(classInfo.date)} (continuación)`, LEFT, 112, { size: 12, bold: true, color: INK });
      y = tableHeader(124);
    }
    if (index % 2 === 1) doc.rect(LEFT, y, RIGHT - LEFT, ROW, { fill: '#fbf8f3' });
    const values = {
      n: String(index + 1),
      name: row.fullName,
      phone: row.phone ? row.phone.replace(/^\+1(\d{3})(\d{3})(\d{4})$/, '($1) $2-$3') : '',
      tea: row.tea === 'frio' ? 'Frío' : 'Caliente',
      flavor: row.flavor,
      pay: STATUS_LABEL[row.status] ?? row.status,
    };
    let x = LEFT + 8;
    for (const column of columns) {
      if (column.key === 'in') {
        doc.rect(x + 2, y + 6.5, 11, 11, { stroke: '#b9ae9e', lineWidth: 0.9, radius: 2 });
        if (row.checkedInAt) doc.check(x + 2, y + 6.5, 11);
      } else {
        const isPay = column.key === 'pay';
        doc.text(values[column.key], x, y + 15.5, {
          size: 9.5,
          bold: column.key === 'name' || (isPay && row.status === 'pagada'),
          color: isPay && row.status !== 'pagada' ? '#9a5a1a' : INK,
          maxWidth: column.width - 8,
        });
      }
      x += column.width;
    }
    doc.line(LEFT, y + ROW, RIGHT, y + ROW, { color: '#efe9df', width: 0.5 });
    y += ROW;
  });

  footer(doc, address);
  return doc;
}

/* ---------- Reporte de ventas ---------- */

function sectionTitle(doc, title, y, note) {
  doc.text(title, LEFT, y, { size: 13, bold: true, color: INK });
  if (note) doc.text(note, RIGHT, y, { size: 8.5, color: SOFT, align: 'right' });
  return y + 14;
}

/** Barras horizontales: etiqueta a la izquierda, valor al final de la barra */
function hBars(doc, items, top, { label, value, max, format, labelWidth = 170, rowHeight = 20 }) {
  const barLeft = LEFT + labelWidth;
  const barMax = RIGHT - barLeft - 44;
  const top100 = max ?? Math.max(1, ...items.map(value));
  items.forEach((item, index) => {
    const y = top + index * rowHeight;
    doc.text(label(item), LEFT, y + 12, { size: 9.5, color: INK, maxWidth: labelWidth - 10 });
    doc.rect(barLeft, y + 4, barMax, 10, { fill: TRACK, radius: 3 });
    const width = Math.max(3, (value(item) / top100) * barMax);
    doc.rect(barLeft, y + 4, width, 10, { fill: BAR, radius: 3 });
    doc.text(format(item), barLeft + width + 6, y + 12.5, { size: 9, bold: true, color: INK });
  });
  return top + items.length * rowHeight;
}

/** Columnas por semana con el número arriba de cada una */
function columnsChart(doc, weeks, top, height) {
  const count = weeks.length || 1;
  const slot = (RIGHT - LEFT) / count;
  const barWidth = Math.min(24, slot * 0.6);
  const max = Math.max(1, ...weeks.map((week) => week.count));
  const baseline = top + height;
  // Líneas guía discretas
  for (const fraction of [0.5, 1]) {
    const y = baseline - fraction * (height - 14);
    doc.line(LEFT, y, RIGHT, y, { color: '#f0ebe3', width: 0.5 });
    doc.text(String(Math.round(max * fraction)), LEFT, y - 3, { size: 7.5, color: SOFT });
  }
  weeks.forEach((week, index) => {
    const x = LEFT + slot * index + (slot - barWidth) / 2;
    const barHeight = Math.max(2, (week.count / max) * (height - 14));
    doc.rect(x, baseline - barHeight, barWidth, barHeight, { fill: week.partial ? '#d9c3a0' : BAR, radius: 3 });
    doc.text(String(week.count), x + barWidth / 2, baseline - barHeight - 4, { size: 8, bold: true, color: INK, align: 'center' });
    doc.text(week.label, x + barWidth / 2, baseline + 12, { size: 7.5, color: SOFT, align: 'center' });
  });
  doc.line(LEFT, baseline, RIGHT, baseline, { color: '#cfc5b6', width: 0.75 });
  return baseline + 18;
}

/**
 * stats: resultado de computeStats. range: { from, to, label }
 */
export function salesPdf(stats, range, { address } = {}) {
  const doc = new PdfDoc();
  const { totals } = stats;
  header(doc, 'Reporte de ventas');
  doc.text('Reporte de ventas', LEFT, 124, { size: 26, bold: true, color: INK });
  doc.text(`Del ${formatDateLong(range.from)} al ${formatDateLong(range.to)}`, LEFT, 146, { size: 12, color: INK });

  // Cuatro números grandes
  const cards = [
    { label: 'Reservas', value: String(totals.reservations), note: `${totals.cancelled} canceladas` },
    { label: 'Ingresos confirmados', value: money(totals.revenue), note: `${totals.paid} clases pagadas` },
    { label: 'Por cobrar', value: money(totals.unpaidAmount), note: `${totals.unpaid} sin confirmar` },
    {
      label: 'Asistencia',
      value: totals.attendance === null ? 'Sin datos' : `${Math.round(totals.attendance * 100)}%`,
      note: totals.attendance === null ? 'Pasa lista en el panel' : `${totals.noShows} no llegaron`,
    },
  ];
  const gap = 10;
  const cardWidth = (RIGHT - LEFT - gap * 3) / 4;
  cards.forEach((card, index) => {
    const x = LEFT + index * (cardWidth + gap);
    doc.rect(x, 166, cardWidth, 70, { fill: CREAM, radius: 8 });
    doc.text(card.label, x + 12, 184, { size: 8.5, color: SOFT, maxWidth: cardWidth - 20 });
    doc.text(card.value, x + 12, 210, { size: 19, bold: true, color: INK, maxWidth: cardWidth - 20 });
    doc.text(card.note, x + 12, 226, { size: 8, color: SOFT, maxWidth: cardWidth - 20 });
  });

  // Sugerencias
  let y = sectionTitle(doc, 'Sugerencias para vender más', 268);
  for (const tip of stats.insights) {
    const lines = doc.wrap(tip, RIGHT - LEFT - 18, 10);
    doc.rect(LEFT + 1, y + 2.5, 5, 5, { fill: BAR, radius: 2.5 });
    lines.forEach((line, index) => doc.text(line, LEFT + 14, y + 9 + index * 13, { size: 10, color: INK }));
    y += lines.length * 13 + 6;
  }

  // Reservas por clase
  y = sectionTitle(doc, 'Reservas por clase', y + 14, 'Cantidad de reservas en el periodo');
  y = hBars(doc, stats.byDiscipline, y + 2, {
    label: (item) => item.name,
    value: (item) => item.count,
    format: (item) => String(item.count),
    labelWidth: 110,
  });

  // Ocupación por horario
  if (y + 40 + stats.bySlot.length * 20 > BOTTOM) {
    doc.page();
    header(doc, 'Reporte de ventas');
    y = 110;
  }
  y = sectionTitle(doc, 'Qué tan llena va cada clase', y + 16, 'Promedio del cupo ocupado');
  y = hBars(doc, stats.bySlot, y + 2, {
    label: (item) => capitalize(item.label),
    value: (item) => item.fill,
    max: 1,
    format: (item) => `${Math.round(item.fill * 100)}%`,
  });

  // Página 2: tendencia, batidos, té y clientas
  doc.page();
  header(doc, 'Reporte de ventas');
  y = sectionTitle(doc, 'Reservas por semana', 112, 'Las barras claras son semanas incompletas');
  y = columnsChart(doc, stats.byWeek, y + 4, 130);

  y = sectionTitle(doc, 'Batidos más pedidos', y + 18, 'Porcentaje de las reservas');
  y = hBars(doc, stats.flavors.slice(0, 8), y + 2, {
    label: (item) => item.name,
    value: (item) => item.share,
    max: Math.max(...stats.flavors.map((item) => item.share), 0.01),
    format: (item) => `${Math.round(item.share * 100)}%`,
    labelWidth: 140,
  });

  // Té: una barra dividida
  y = sectionTitle(doc, 'Té frío o caliente', y + 18);
  const teaTotal = stats.tea.cold + stats.tea.hot || 1;
  const coldWidth = ((RIGHT - LEFT) * stats.tea.cold) / teaTotal;
  doc.rect(LEFT, y + 4, Math.max(coldWidth - 1, 0), 14, { fill: BAR, radius: 3 });
  doc.rect(LEFT + coldWidth + 1, y + 4, Math.max(RIGHT - LEFT - coldWidth - 1, 0), 14, { fill: '#d9c3a0', radius: 3 });
  doc.text(`Frío ${Math.round((stats.tea.cold / teaTotal) * 100)}%`, LEFT, y + 32, { size: 9.5, bold: true, color: INK });
  doc.text(`Caliente ${Math.round((stats.tea.hot / teaTotal) * 100)}%`, RIGHT, y + 32, { size: 9.5, bold: true, color: INK, align: 'right' });
  y += 42;

  // Clientas más constantes
  if (stats.topClients.length) {
    y = sectionTitle(doc, 'Clientas más constantes', y + 16, 'Clases en el periodo');
    stats.topClients.forEach((client, index) => {
      const rowY = y + 4 + index * 20;
      doc.text(`${index + 1}. ${client.name}`, LEFT, rowY + 12, { size: 10, color: INK });
      doc.text(`${client.count} ${client.count === 1 ? 'clase' : 'clases'}`, RIGHT, rowY + 12, { size: 10, bold: true, color: INK, align: 'right' });
      doc.line(LEFT, rowY + 18, RIGHT, rowY + 18, { color: '#efe9df', width: 0.5 });
    });
  }

  footer(doc, address);
  return doc;
}

export function pdfName(prefix, date) {
  return `${prefix} ${shortDate(date).replace(' ', '-')}.pdf`;
}
