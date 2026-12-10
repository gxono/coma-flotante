// Antepone la base del sitio (p. ej. "/coma-flotante") a una ruta interna.
// Usar siempre para enlaces internos: url('/blog/') -> '/coma-flotante/blog/'
export const url = (path: string) =>
	import.meta.env.BASE_URL.replace(/\/$/, '') + path;
