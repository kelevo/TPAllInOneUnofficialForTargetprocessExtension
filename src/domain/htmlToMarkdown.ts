import { sanitizeTpHtml } from './htmlSanitizer';
import { TpActivityDetail } from './viewModels';

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'");
}

/**
 * Sanitiza HTML proveniente de Targetprocess y lo convierte a Markdown limpio y estructurado.
 * Módulo de dominio puro sin dependencias de `vscode`.
 */
export function htmlToMarkdown(rawHtml: string | null | undefined): string {
  if (!rawHtml || !rawHtml.trim()) {
    return '';
  }

  let text = sanitizeTpHtml(rawHtml);

  // Bloques <pre><code>...</code></pre>
  text = text.replace(
    /<pre[^>]*>\s*<code[^>]*>([\s\S]*?)<\/code>\s*<\/pre>/gi,
    (_m: string, code: string) => {
      return `\n\n\`\`\`\n${decodeHtmlEntities(code).trim()}\n\`\`\`\n\n`;
    }
  );
  text = text.replace(/<pre[^>]*>([\s\S]*?)<\/pre>/gi, (_m: string, code: string) => {
    return `\n\n\`\`\`\n${decodeHtmlEntities(code).trim()}\n\`\`\`\n\n`;
  });

  // Encabezados h1..h6
  for (let level = 1; level <= 6; level += 1) {
    const hashes = '#'.repeat(level);
    const re = new RegExp(`<h${level}[^>]*>([\\s\\S]*?)<\\/h${level}>`, 'gi');
    text = text.replace(re, (_m: string, inner: string) => `\n\n${hashes} ${inner.trim()}\n\n`);
  }

  // Enlaces <a href="...">texto</a>
  text = text.replace(
    /<a\b[^>]*href=(?:"([^"]*)"|'([^']*)')[^>]*>([\s\S]*?)<\/a>/gi,
    (_m: string, dq: string | undefined, sq: string | undefined, label: string) => {
      const href = String(dq ?? sq ?? '').trim();
      const cleanLabel = label.replace(/<[^>]+>/g, '').trim() || href;
      if (!href || !/^https?:\/\//i.test(href)) {
        return cleanLabel;
      }
      return `[${cleanLabel}](${href})`;
    }
  );

  // Énfasis y código inline
  text = text.replace(/<(?:strong|b)[^>]*>([\s\S]*?)<\/(?:strong|b)>/gi, '**$1**');
  text = text.replace(/<(?:em|i)[^>]*>([\s\S]*?)<\/(?:em|i)>/gi, '*$1*');
  text = text.replace(/<code[^>]*>([\s\S]*?)<\/code>/gi, '`$1`');

  // Listas
  text = text.replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, (_m: string, inner: string) => {
    const clean = inner.replace(/\r?\n+/g, ' ').trim();
    return clean ? `\n- ${clean}` : '';
  });
  text = text.replace(/<\/?(?:ul|ol)[^>]*>/gi, '\n');

  // Saltos de línea y párrafos
  text = text.replace(/<br\s*\/?>/gi, '\n');
  text = text.replace(/<\/(?:p|div|tr|blockquote)>/gi, '\n\n');
  text = text.replace(/<\/(?:td|th)>/gi, ' | ');

  // Eliminar cualquier etiqueta HTML restante
  text = text.replace(/<[^>]+>/g, '');

  // Decodificar entidades HTML y normalizar espacios/líneas en blanco
  text = decodeHtmlEntities(text)
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return text;
}

/**
 * Formatea el detalle completo de una entidad de Targetprocess como documento Markdown
 * listo para SDD / OpenSpec, MCP Server o copiado al portapapeles.
 */
export function formatEntityDetailAsMarkdown(detail: TpActivityDetail): string {
  const lines: string[] = [];
  lines.push(`# #${detail.id} [${detail.typeBadge}] ${detail.title}`);
  lines.push('');
  lines.push('| Campo | Valor |');
  lines.push('| --- | --- |');
  lines.push(`| **Tipo** | ${detail.kind} |`);
  lines.push(`| **Etapa** | ${detail.canonicalStage} (${detail.rawStage}) |`);
  lines.push(`| **Proyecto** | ${detail.project ? `#${detail.project.id} ${detail.project.name}` : '—'} |`);
  lines.push(`| **Equipo / Área** | ${detail.team ? detail.team.name : '—'} |`);
  lines.push(
    `| **Entidad padre** | ${detail.parent ? `${detail.parent.kind} #${detail.parent.id} ${detail.parent.name}` : '—'} |`
  );
  lines.push(
    `| **Asignados** | ${detail.assignees.length > 0 ? detail.assignees.map((a) => a.fullName).join(', ') : 'Sin asignar'} |`
  );
  if (detail.progress) {
    const progParts: string[] = [];
    if (typeof detail.progress.timeSpentHours === 'number') {
      progParts.push(`Invertido: ${detail.progress.timeSpentHours}h`);
    }
    if (typeof detail.progress.timeRemainHours === 'number') {
      progParts.push(`Restante: ${detail.progress.timeRemainHours}h`);
    }
    if (typeof detail.progress.effortHours === 'number') {
      progParts.push(`Esfuerzo: ${detail.progress.effortHours}h`);
    }
    if (typeof detail.progress.progressPercent === 'number') {
      progParts.push(`Avance: ${detail.progress.progressPercent}%`);
    }
    lines.push(`| **Progreso / Horas** | ${progParts.join(' · ') || '—'} |`);
  }
  lines.push(`| **URL** | ${detail.entityUrl} |`);
  lines.push('');

  lines.push('## Descripción');
  lines.push('');
  const descMd = detail.hasDescription ? htmlToMarkdown(detail.sanitizedDescriptionHtml) : '';
  lines.push(descMd || '_Sin descripción registrada._');

  if (detail.kind === 'Feature' && detail.relatedTasks.length > 0) {
    lines.push('');
    lines.push(`## Tasks relacionadas (${detail.relatedTasks.length})`);
    lines.push('');
    for (const t of detail.relatedTasks) {
      const us = t.userStory ? ` _(US #${t.userStory.id} ${t.userStory.name})_` : '';
      lines.push(`- **#${t.id}** ${t.title} — \`${t.stage}\`${us}`);
    }
  }

  if (detail.attachments && detail.attachments.length > 0) {
    lines.push('');
    lines.push(`## Adjuntos referenciados (${detail.attachments.length})`);
    lines.push('');
    for (const att of detail.attachments) {
      const mime = att.mimeType ? ` (${att.mimeType})` : '';
      const date = att.createDate ? ` — ${att.createDate.slice(0, 10)}` : '';
      lines.push(`- **#${att.id}** \`${att.name}\`${mime}${date}`);
    }
  }

  if (detail.comments.length > 0) {
    lines.push('');
    lines.push(`## Comentarios (${detail.comments.length})`);
    lines.push('');
    for (const c of detail.comments) {
      const dateStr = c.createDate ? c.createDate.slice(0, 10) : 'Sin fecha';
      const bodyMd = htmlToMarkdown(c.sanitizedHtml) || '_(Sin contenido)_';
      lines.push(`### ${c.authorName} (${dateStr})`);
      lines.push('');
      lines.push(bodyMd);
      lines.push('');
    }
  }

  return lines.join('\n').trim();
}
