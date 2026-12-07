type Kind = 'keyword' | 'string' | 'number' | 'comment' | 'builtin' | 'plain';

const keywords = new Set('False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield'.split(' '));
const builtins = new Set('bool dict enumerate float int len list max min print range set str sum tuple type zip'.split(' '));
const pattern = /#[^\r\n]*|(?:"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|(?:\b\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?|[A-Za-z_]\w*|[^]/g;

export function tokenizePython(line: string): { kind: Kind; text: string }[] {
  return Array.from(line.matchAll(pattern), ([text]) => {
    const first = text[0];
    let kind: Kind = 'plain';
    if (first === '#') kind = 'comment';
    else if ((first === '"' || first === "'") && text.length > 1) kind = 'string';
    else if (/^(?:\d|\.\d)/.test(text)) kind = 'number';
    else if (keywords.has(text)) kind = 'keyword';
    else if (builtins.has(text)) kind = 'builtin';
    return { kind, text };
  });
}
