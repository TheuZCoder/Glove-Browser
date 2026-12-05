import type { ArticleBlock } from '../../../contracts/fossil';

type Group = { kind: 'items'; items: string[] } | ArticleBlock;

/** Itens seguidos viram uma lista só, para o leitor de tela anunciar o tamanho dela. */
function grouped(blocks: readonly ArticleBlock[]): Group[] {
  const groups: Group[] = [];
  for (const block of blocks) {
    const last = groups.at(-1);
    if (block.kind !== 'item') groups.push(block);
    else if (last?.kind === 'items') last.items.push(block.text);
    else groups.push({ kind: 'items', items: [block.text] });
  }
  return groups;
}

function Block({ group }: { group: Group }) {
  switch (group.kind) {
    case 'items':
      return (
        <ul>
          {group.items.map((item, index) => (
            <li key={index}>{item}</li>
          ))}
        </ul>
      );
    case 'heading':
      return <h2>{group.text}</h2>;
    case 'quote':
      return <blockquote>{group.text}</blockquote>;
    case 'code':
      return <pre>{group.text}</pre>;
    default:
      return <p>{group.text}</p>;
  }
}

/** O artigo do modo leitura (FEAT-086): só texto, nada que a UI busque na rede. */
export function ReaderArticle({
  title,
  blocks,
}: {
  title: string;
  blocks: readonly ArticleBlock[];
}) {
  return (
    <article className="fossil-text reader-article">
      {title && <h1>{title}</h1>}
      {grouped(blocks).map((group, index) => (
        <Block key={index} group={group} />
      ))}
    </article>
  );
}
