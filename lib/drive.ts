// La carpeta de Drive de un vídeo. Si el panel sabe cuál es, va directo; si no (la creó el PC), la busca por su código,
// que es como empieza su nombre.
export function enlaceCarpeta(videoId: string, carpetaId?: string | null) {
  if (carpetaId) return `https://drive.google.com/drive/folders/${encodeURIComponent(carpetaId)}`;
  return `https://drive.google.com/drive/search?q=${encodeURIComponent(`${videoId} type:folder`)}`;
}
