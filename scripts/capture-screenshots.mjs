/**
 * Gera as capturas de tela usadas no README (docs/screenshots/).
 *
 * Pré-requisitos:
 *   1. API rodando em http://localhost:5019 com o banco populado pela carga de exemplo
 *      (dotnet run --project PriorityTicket/src/PriorityTicket.API --launch-profile http)
 *   2. Front rodando em http://localhost:8080 apontando para essa API
 *      (VITE_API_BASE_URL=http://localhost:5019/api npm run dev)
 *   3. Microsoft Edge instalado (usado pelo Playwright via channel "msedge")
 *
 * Uso: node scripts/capture-screenshots.mjs
 *
 * O script apenas navega e abre diálogos: nenhum formulário é enviado,
 * então os dados do banco não são alterados.
 */
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const BASE = process.env.SCREENSHOT_BASE_URL ?? "http://localhost:8080";
const API = process.env.SCREENSHOT_API_URL ?? "http://localhost:5019";
const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "docs", "screenshots");
const SWAGGER_OUT = process.env.SWAGGER_SCREENSHOT_PATH; // opcional: caminho do print do Swagger
const VIEWPORT = { width: 1440, height: 900 };
// Telas longas (detalhe, criação): janela mais alta em vez de fullPage, que corta o menu lateral fixo
const TALL_VIEWPORT = { width: 1440, height: 1240 };

// Usuários da carga de exemplo (PriorityTicket/infra/SQL/seed/seed-chamados-exemplo.sql)
const USERS = {
  admin: { email: "admin@priorityticket.com", password: "Admin@123" },
  analyst: { email: "bruno.lima@priorityticket.com", password: "Teste@123" },
  user: { email: "carla.mendes@priorityticket.com", password: "Teste@123" },
};

mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ channel: "msedge" });

async function newPage(viewport = VIEWPORT) {
  const context = await browser.newContext({ viewport, locale: "pt-BR", deviceScaleFactor: 1 });
  const page = await context.newPage();
  return { context, page };
}

async function shot(page, name, options = {}) {
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(400); // animações de diálogos/toasts
  await page.screenshot({ path: join(OUT, `${name}.png`), ...options });
  console.log("✓", name);
}

async function login(page, { email, password }) {
  await page.goto(`${BASE}/`);
  await page.fill("#email", email);
  await page.fill("#password", password);
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.waitForURL("**/chamados");
  await page.waitForLoadState("networkidle");
}

async function openFirstTicket(page) {
  await page.getByRole("link", { name: "Detalhes" }).first().click();
  await page.waitForURL("**/chamados/*");
  await page.getByText("Variáveis", { exact: true }).waitFor();
}

// ---------------------------------------------------------------- telas públicas
{
  const { context, page } = await newPage();
  await page.goto(`${BASE}/`);
  await shot(page, "01-login");
  await page.goto(`${BASE}/register`);
  await shot(page, "02-cadastro");
  await context.close();
}

// ---------------------------------------------------------------- administrador
{
  const { context, page } = await newPage();
  await login(page, USERS.admin);
  await shot(page, "03-ranking-chamados");

  // Filtro por status (aplicado no servidor)
  await page.getByRole("combobox").filter({ hasText: "Todos os status" }).click();
  await page.getByRole("option", { name: "Em progresso" }).click();
  await shot(page, "04-filtro-status");

  await page.getByRole("link", { name: "Variáveis" }).click();
  await page.waitForURL("**/admin/variaveis");
  await shot(page, "08-variaveis");

  await page.getByRole("button", { name: /Editar variável Impacto/ }).click();
  await page.getByRole("dialog").waitFor();
  await shot(page, "09-editar-variavel");
  await page.keyboard.press("Escape");

  await page.getByRole("link", { name: "Usuários" }).click();
  await page.waitForURL("**/admin/usuarios");
  await shot(page, "10-usuarios");

  await page.getByRole("button", { name: "Abrir menu do usuário" }).click();
  await page.getByText("Perfil", { exact: true }).click();
  await page.getByRole("dialog").waitFor();
  await page.keyboard.press("End"); // tira a seleção automática do campo nome
  await shot(page, "11-perfil");

  await page.getByRole("button", { name: "Alterar" }).click();
  await page.getByText("Alterar senha").first().waitFor();
  await shot(page, "12-alterar-senha");
  await context.close();
}

// ---------------------------------------------------------------- analista
{
  const { context, page } = await newPage(TALL_VIEWPORT);
  await login(page, USERS.analyst);
  await openFirstTicket(page); // 1º do ranking: chamado crítico atribuído a este analista
  await shot(page, "05-detalhe-chamado");

  await page.getByRole("combobox").first().click();
  await page.getByRole("option").first().waitFor();
  await shot(page, "06-alterar-status");
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "Repriorizar" }).click();
  await page.getByText("Após repriorizar").waitFor();
  await shot(page, "07-repriorizar");
  await page.getByRole("button", { name: "Cancelar" }).click();

  // Dashboards (Analista/Admin): "Todo o período", para não depender da data em que a carga de exemplo rodou
  const allPeriod = async () => {
    await page.getByRole("combobox", { name: "Período" }).click();
    await page.getByRole("option", { name: "Todo o período" }).click();
    await page.waitForLoadState("networkidle");
  };
  await page.getByRole("button", { name: "Dashboards" }).click();
  await page.getByRole("link", { name: "Dashboards gerais" }).click();
  await page.getByText("Volume por status").waitFor();
  await allPeriod();
  await page.evaluate(() => document.activeElement?.blur?.()); // tira o foco do seletor de período
  await shot(page, "16-dashboards-gerais");

  await page.getByRole("link", { name: "Comparação de modelos" }).click();
  await page.getByText("Matriz de concordância").waitFor();
  await allPeriod();
  await page.evaluate(() => document.activeElement?.blur?.()); // tira o foco do seletor de período
  await shot(page, "17-comparacao-modelos");
  await context.close();
}

// ---------------------------------------------------------------- usuário comum
{
  const { context, page } = await newPage(TALL_VIEWPORT);
  await login(page, USERS.user);
  await shot(page, "13-meus-chamados");

  await page.getByRole("link", { name: "Criar chamado" }).click();
  await page.waitForURL("**/chamados/novo");
  await page.fill("#title", "Impressora do RH não conecta na rede");
  await page.fill("#description", "Desde a troca do roteador, a impressora do RH não aparece para nenhuma estação do setor.");
  const notas = ["3 - Médio", "4 - Alto", "2 - Baixo", "5 - Muito alto"];
  const selects = page.locator("form").getByRole("combobox");
  const total = await selects.count();
  for (let i = 0; i < total; i++) {
    await selects.nth(i).click();
    await page.getByRole("option", { name: notas[i % notas.length] }).click();
  }
  await shot(page, "14-novo-chamado");

  await page.goto(`${BASE}/chamados`);
  await openFirstTicket(page);
  await shot(page, "15-detalhe-usuario");
  await context.close();
}

// ---------------------------------------------------------------- Swagger (README do back-end)
if (SWAGGER_OUT) {
  const { context, page } = await newPage();
  await page.goto(`${API}/swagger/index.html`);
  await page.locator(".opblock").first().waitFor();
  await page.waitForTimeout(800);
  await page.screenshot({ path: SWAGGER_OUT, fullPage: true });
  console.log("✓ swagger");
  await context.close();
}

await browser.close();
