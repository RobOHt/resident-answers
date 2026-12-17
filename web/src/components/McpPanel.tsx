import type { Lang } from '../../../src/core/types';
import { TOOL_SPECS } from '../../../src/core/tool-specs';
import { s } from '../strings';

export function McpPanel({ lang }: { lang: Lang }) {
  return (
    <section className="mcp">
      <h2>{s('mcpTitle', lang)}</h2>
      <p>
        {lang === 'ar'
          ? 'هذه الأدوات نفسها تعمل كخادم MCP. كل أداة للقراءة فقط وتحمل تعليمات readOnlyHint، لذلك يستطيع أي مساعد استدعاءها دون أن يطلب من الساكن الموافقة، وهذا مهم لمساعد عام لا يملك فيه الزائر صلاحية الموافقة على الأدوات.'
          : 'The same code runs as an MCP server. Every tool only reads public data and is annotated readOnlyHint, so an assistant can call it without asking anyone to approve it, which matters for a public assistant where the visitor cannot approve tool calls.'}
      </p>
      <ul className="tools">
        {TOOL_SPECS.map((t) => (
          <li key={t.name} dir="ltr">
            <code>{t.name}</code> <span className="ro">{s('readOnly', lang)}</span>
            <span className="tdesc">{t.title}</span>
          </li>
        ))}
      </ul>
      <pre dir="ltr">{`git clone https://github.com/RobOHt/resident-answers && cd resident-answers && npm install
claude mcp add resident-answers -- npx tsx mcp/server.ts`}</pre>
    </section>
  );
}
