/** Remove acentos e caixa para comparar textos ("Patrícia" encontra "patricia"). */
export function normalizeSearchText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}

/** Mantém os itens em que algum dos campos contém o termo buscado (sem diferenciar acentos). */
export function filterBySearch<T>(items: T[], search: string | undefined, fields: (item: T) => string[]): T[] {
  const term = normalizeSearchText(search ?? "");
  if (!term) return items;
  return items.filter((item) => fields(item).some((field) => normalizeSearchText(field ?? "").includes(term)));
}
