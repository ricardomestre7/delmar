// XML is parsed in the browser; the server receives only normalized JSON rows.
const aliases: Record<string, string[]> = {
  sku: ['sku','codigo','cod','codartigo','codigoartigo','referencia','ref','productid','itemcode','articlecode'],
  ean: ['ean','ean13','gtin','barcode','codigobarras','codigodebarras'],
  nome: ['nome','name','produto','designacao','description','descricao','productname','artigo'],
  preco: ['preco','price','pvp','precovenda','retailprice','unitprice','precofinal'],
  categoria: ['categoria','category','familia','family'],
  unidade: ['unidade','unit'],
  descricao: ['descricao','description','descricaoalongada'],
  stock: ['stock','instock','disponibilidade','quantity','quantidade'],
  promocao: ['promocao','promotion','folheto'],
  marca_propria: ['marcapropria','ownbrand'],
};
const normalize = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
export function parseCatalogXml(text: string): Record<string,string>[] {
  if (text.length > 10_000_000) throw Error('XML demasiado grande (máximo 10 MB).');
  if (/<!\s*(DOCTYPE|ENTITY)\b/i.test(text)) throw Error('XML com DTD ou entidades não permitido.');
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  if (doc.getElementsByTagName('parsererror').length || doc.doctype) throw Error('XML inválido.');
  const rows: Record<string,string>[] = [];
  const nodes = doc.getElementsByTagName('*');
  if (nodes.length > 500_000) throw Error('XML demasiado complexo.');
  for (const el of Array.from(nodes)) {
    const fields = new Map<string,string>();
    for (const a of Array.from(el.attributes)) fields.set(normalize(a.localName),a.value.trim());
    for (const child of Array.from(el.children)) {
      if (!child.children.length) fields.set(normalize(child.localName),child.textContent?.trim() || '');
    }
    const row: Record<string,string> = {};
    for (const [key,names] of Object.entries(aliases)) {
      const match = names.find(n => fields.has(n) && fields.get(n) !== '');
      if (match) row[key] = fields.get(match)!;
    }
    if (!row.sku && row.ean) row.sku = row.ean;
    // Keep identifiable rows, even if price/name missing, so the server reports rejected rows.
    if (row.sku && (row.nome || row.preco)) rows.push(row);
    if (rows.length > 20000) throw Error('Máximo de 20.000 produtos por importação.');
  }
  if (!rows.length) throw Error('Não foram reconhecidos produtos. Confirme a estrutura XML do fornecedor.');
  return rows;
}
