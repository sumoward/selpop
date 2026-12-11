import type { TransformStep } from '../types';
import { decodeBase64String, encodeBase64String } from './decoders';

export interface PipelineContext {
  match?: string;
  groups?: string[];
}

function getByDotPath(obj: unknown, path: string): unknown {
  const segments = path
    .split('.')
    .map((s) => s.trim())
    .filter(Boolean);
  let cur: unknown = obj;
  for (const seg of segments) {
    if (cur === null || cur === undefined) return undefined;
    if (Array.isArray(cur)) {
      const idx = Number(seg);
      if (!Number.isInteger(idx)) return undefined;
      cur = cur[idx];
    } else if (typeof cur === 'object') {
      cur = (cur as Record<string, unknown>)[seg];
    } else {
      return undefined;
    }
  }
  return cur;
}

export function applyTemplate(
  template: string,
  text: string,
  ctx: PipelineContext = {}
): string {
  let out = template
    .replace(/\{\{text\}\}/g, text)
    .replace(/\{\{encoded\}\}/g, encodeURIComponent(text))
    .replace(/\{\{match\}\}/g, ctx.match ?? text);

  const groups = ctx.groups ?? [];
  out = out.replace(/\{\{\$(\d+)\}\}/g, (_m, idxStr) => {
    const idx = Number(idxStr) - 1;
    return idx >= 0 && idx < groups.length ? (groups[idx] ?? '') : '';
  });

  return out;
}

export function runTransformPipeline(
  input: string,
  steps: TransformStep[],
  ctx: PipelineContext = {}
): string {
  let current = input;

  for (const step of steps) {
    switch (step.op) {
      case 'trim':
        current = current.trim();
        break;
      case 'lowercase':
        current = current.toLowerCase();
        break;
      case 'uppercase':
        current = current.toUpperCase();
        break;
      case 'titlecase':
        current = current.replace(
          /\w\S*/g,
          (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()
        );
        break;
      case 'slugify':
        current = current
          .normalize('NFKD')
          .replace(/[\u0300-\u036f]/g, '')
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '');
        break;
      case 'base64_decode':
        current = decodeBase64String(current);
        break;
      case 'base64_encode':
        current = encodeBase64String(current);
        break;
      case 'url_decode':
        current = decodeURIComponent(current.replace(/\+/g, '%20'));
        break;
      case 'url_encode':
        current = encodeURIComponent(current);
        break;
      case 'json_pretty':
        current = JSON.stringify(JSON.parse(current), null, 2);
        break;
      case 'json_minify':
        current = JSON.stringify(JSON.parse(current));
        break;
      case 'json_extract': {
        const parsed = JSON.parse(current);
        const extracted = getByDotPath(parsed, step.path);
        if (extracted === undefined) {
          throw new Error(`Path "${step.path}" not found in JSON`);
        }
        current =
          typeof extracted === 'string'
            ? extracted
            : JSON.stringify(extracted, null, 2);
        break;
      }
      case 'regex_replace': {
        const re = new RegExp(step.pattern, step.flags ?? 'g');
        current = current.replace(re, step.replacement);
        break;
      }
      case 'regex_extract': {
        const re = new RegExp(step.pattern, step.flags ?? '');
        const m = current.match(re);
        if (!m) {
          throw new Error(`Pattern /${step.pattern}/ did not match`);
        }
        const groupIdx = step.group ?? 0;
        current = m[groupIdx] ?? '';
        break;
      }
      case 'split_join':
        current = current.split(step.splitBy).join(step.joinWith);
        break;
      case 'prefix_suffix':
        current = `${step.prefix ?? ''}${current}${step.suffix ?? ''}`;
        break;
      case 'template':
        current = applyTemplate(step.template, current, ctx);
        break;
    }
  }

  return current;
}
