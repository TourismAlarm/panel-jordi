// Lo que Jordi escribe en una pregunta y aún no ha enviado, guardado en este móvil (localStorage).
// La clave lleva la pregunta y una huella de su texto: si el guionista la reescribe, el borrador viejo no sale.

type Almacen = Pick<Storage, "getItem" | "setItem" | "removeItem">;

// Huella corta (djb2). No es seguridad: solo distingue un texto de otro.
function huella(texto: string) {
  let h = 5381;
  for (const c of texto.replace(/\s+/g, " ").trim()) h = ((h * 33) ^ c.codePointAt(0)!) >>> 0;
  return h.toString(36);
}

export const claveBorrador = (preguntaId: string, texto: string) => `borrador:${preguntaId}:${huella(texto)}`;

// Con el almacenamiento bloqueado o lleno se sigue sin borrador: contestar nunca depende de esto.
function intentar<T>(hacer: () => T): T | null {
  try {
    return hacer();
  } catch {
    return null;
  }
}

export const leerBorrador = (clave: string, almacen: () => Almacen = () => localStorage) => intentar(() => almacen().getItem(clave));

export const borrarBorrador = (clave: string, almacen: () => Almacen = () => localStorage) => void intentar(() => almacen().removeItem(clave));

// Solo se guarda lo que cambia algo: vacío o igual que lo ya enviado no es un borrador.
export function guardarBorrador(clave: string, valor: string, enviado: string, almacen: () => Almacen = () => localStorage) {
  if (!valor.trim() || valor === enviado) borrarBorrador(clave, almacen);
  else intentar(() => almacen().setItem(clave, valor));
}
