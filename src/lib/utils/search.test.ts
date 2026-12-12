import { describe, expect, it } from "vitest";
import { filterBySearch, normalizeSearchText } from "./search";
import { normalizePaged } from "@/lib/api/http";

type Pessoa = { name: string; email: string };

const pessoas: Pessoa[] = Array.from({ length: 12 }, (_, i) => ({
  name: i === 11 ? "Patrícia Gomes" : `Pessoa ${i + 1}`,
  email: i === 11 ? "patricia.gomes@priorityticket.com" : `pessoa${i + 1}@priorityticket.com`,
}));
const campos = (p: Pessoa) => [p.name, p.email];

describe("busca nas listagens", () => {
  it("ignora acentos e maiúsculas", () => {
    expect(normalizeSearchText("  PATRÍCIA ")).toBe("patricia");
  });

  it("sem termo, devolve a lista inteira", () => {
    expect(filterBySearch(pessoas, "", campos)).toHaveLength(12);
    expect(filterBySearch(pessoas, undefined, campos)).toHaveLength(12);
  });

  it("encontra um item que estaria na segunda página", () => {
    // Sem busca, a Patrícia fica na página 2 (10 itens por página)
    expect(normalizePaged<Pessoa>(pessoas, 1, 10).data.map((p) => p.name)).not.toContain("Patrícia Gomes");

    const resultado = normalizePaged<Pessoa>(filterBySearch(pessoas, "patricia", campos), 1, 10);
    expect(resultado.data.map((p) => p.name)).toEqual(["Patrícia Gomes"]);
    expect(resultado.totalItems).toBe(1);
    expect(resultado.totalPages).toBe(1);
  });

  it("busca também pelo e-mail", () => {
    expect(filterBySearch(pessoas, "pessoa12@", campos)).toHaveLength(0);
    expect(filterBySearch(pessoas, "gomes@priority", campos)).toHaveLength(1);
  });
});
