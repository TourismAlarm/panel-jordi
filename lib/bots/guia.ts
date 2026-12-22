// La guía de los bots: las normas y el contrato de rutas, para que los lean del panel y no de un manual pegado. Sin archivos ni base de datos.
type Seccion = { titulo: string; nivel: number; texto: string };

// Parte un markdown por sus títulos. Un «#» dentro de un bloque de código no es un título.
export function secciones(md: string): Seccion[] {
  const lista: Seccion[] = [];
  let enCodigo = false;
  for (const linea of md.split("\n")) {
    if (/^\s*```/.test(linea)) enCodigo = !enCodigo;
    const t = enCodigo ? null : linea.match(/^(#{1,3})\s+(.+?)\s*$/);
    if (t) lista.push({ titulo: t[2].replaceAll("`", ""), nivel: t[1].length, texto: linea });
    else if (lista.length) lista[lista.length - 1].texto += `\n${linea}`;
  }
  return lista;
}

const plano = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

// Las secciones cuyo título contiene lo pedido, cada una con sus subsecciones. null si no hay ninguna.
export function buscarEnGuia(md: string, pedido: string): string | null {
  const todas = secciones(md);
  const busca = plano(pedido.trim());
  if (!busca) return null;
  const dentro = new Set<number>();
  todas.forEach((s, i) => {
    if (!plano(s.titulo).includes(busca)) return;
    dentro.add(i);
    if (i === 0) return; // el título del documento trae solo su introducción: con sus subsecciones saldría todo
    for (let j = i + 1; j < todas.length && todas[j].nivel > s.nivel; j++) dentro.add(j);
  });
  return dentro.size ? [...dentro].sort((a, b) => a - b).map((i) => todas[i].texto.trim()).join("\n\n") : null;
}
