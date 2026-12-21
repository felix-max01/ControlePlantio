/*
 * app.js — Lógica da interface
 * ----------------------------
 * Responsabilidades:
 *  - montar o seletor de cultura e adaptar os formulários a ela;
 *  - trocar de abas;
 *  - listar, criar, editar e excluir talhões, plantios, colheitas e
 *    lançamentos financeiros (sempre passando pela camada Api);
 *  - calcular o painel: totais e produtividade por hectare;
 *  - calcular o painel financeiro: saldo, ganhos, gastos por fase e
 *    maiores gastos por categoria (fases/categorias em js/financeiro.js);
 *  - exportar os lançamentos em planilha XLSX e em relatório PDF;
 *  - baixar e restaurar o backup em JSON;
 *  - tela de login (modo banco): entrar, criar conta, recuperar senha,
 *    sair e mostrar quem está logado. Sem login, o sistema não abre;
 *    no modo local temporário não há login (ver js/api.js).
 */

// Estado da tela: cultura selecionada e dados carregados.
const estado = {
  culturaId: "cafe",
  talhoes: [],
  plantios: [],
  colheitas: [],
  lancamentos: [],
  // Tipo do lançamento sendo digitado no formulário ("gasto" ou "ganho").
  tipoLancamento: "gasto",
  // false quando a tabela lancamentos ainda não existe no Supabase.
  financeiroDisponivel: true,
  // Usuário logado (modo banco) e de quem os dados carregados são,
  // para não recarregar à toa a cada aviso de sessão do Supabase.
  usuario: null,
  dadosDoUsuarioId: null
};

// Atalho para pegar elementos pelo id.
const $ = (id) => document.getElementById(id);

/* ================= Utilidades ================= */

// Formata número no padrão brasileiro (1.234,56).
function numero(valor) {
  return Number(valor || 0).toLocaleString("pt-BR", { maximumFractionDigits: 2 });
}

// Formata data ISO (2026-12-21) para 21/12/2026.
function dataBR(iso) {
  if (!iso) return "—";
  const [ano, mes, dia] = iso.slice(0, 10).split("-");
  return `${dia}/${mes}/${ano}`;
}

// Nome da cultura atual (considera o nome personalizado de "Outra").
function nomeCulturaAtual() {
  if (estado.culturaId === "outra") {
    return $("culturaPersonalizada").value.trim() || "Outra cultura";
  }
  return obterCultura(estado.culturaId).nome;
}

// Formata valor em reais (R$ 1.234,56).
function moeda(valor) {
  return Number(valor || 0).toLocaleString("pt-BR",
    { style: "currency", currency: "BRL" });
}

// Escapa texto digitado pelo usuário antes de colocar no HTML.
function escapar(texto) {
  return String(texto ?? "").replace(/[&<>"]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
}

// Nome de um talhão pelo id.
function nomeTalhao(id) {
  const t = estado.talhoes.find((x) => x.id === id);
  return t ? t.nome : "(talhão excluído)";
}

/* ================= Seletor de cultura ================= */

// Preenche o seletor com todas as culturas de js/culturas.js.
function montarSeletorCultura() {
  const seletor = $("culturaAtual");
  seletor.innerHTML = Object.entries(CULTURAS)
    .map(([id, c]) => `<option value="${id}">${c.icone} ${c.nome}</option>`)
    .join("");
  seletor.value = estado.culturaId;
  seletor.addEventListener("change", () => {
    estado.culturaId = seletor.value;
    aplicarCultura();
  });
  $("culturaPersonalizada").addEventListener("input", () => renderizarTudo());
}

// Adapta a tela à cultura escolhida: unidade, variedades e campos extras.
function aplicarCultura() {
  const cultura = obterCultura(estado.culturaId);
  $("culturaPersonalizada").hidden = estado.culturaId !== "outra";
  $("unidadeAtual").textContent = `Colheita medida em ${cultura.unidadeColheita}.`;
  $("rotuloQuantidadeColheita").textContent =
    `Quantidade colhida (${cultura.unidadeColheita})`;

  // Variedades sugeridas da cultura (+ opção de digitar outra).
  const selVariedade = $("plantioVariedade");
  selVariedade.innerHTML =
    cultura.variedades.map((v) => `<option value="${v}">${v}</option>`).join("") +
    `<option value="__outra">Outra (digitar)</option>`;
  atualizarVariedadeOutra();

  // Campos extras dinâmicos de plantio e colheita.
  montarCamposExtras("plantioCamposExtras", cultura.camposPlantio);
  montarCamposExtras("colheitaCamposExtras", cultura.camposColheita);

  // Financeiro: campo de sacas só nas culturas medidas em sacas de 60 kg,
  // e categorias adaptadas à cultura (ex.: "Venda de milho").
  $("rotuloLancamentoSacas").hidden = !cultura.unidadeColheita.includes("sacas");
  montarFasesLancamento();

  renderizarTudo();
}

// Mostra o campo de texto quando a variedade escolhida é "Outra".
function atualizarVariedadeOutra() {
  $("plantioVariedadeOutra").hidden = $("plantioVariedade").value !== "__outra";
}

// Cria os campos extras de uma cultura dentro de um contêiner.
function montarCamposExtras(idContiner, campos) {
  $(idContiner).innerHTML = campos.map((campo) => {
    if (campo.tipo === "select") {
      const opcoes = campo.opcoes.map((o) => `<option value="${o}">${o}</option>`).join("");
      return `<label>${campo.rotulo}<select data-extra="${campo.id}">${opcoes}</select></label>`;
    }
    return `<label>${campo.rotulo}
      <input data-extra="${campo.id}" type="${campo.tipo}" step="${campo.passo || "any"}"
             placeholder="${campo.placeholder || ""}"></label>`;
  }).join("");
}

// Lê os valores dos campos extras de um contêiner.
function lerCamposExtras(idContiner) {
  const extras = {};
  $(idContiner).querySelectorAll("[data-extra]").forEach((el) => {
    if (el.value !== "") extras[el.dataset.extra] = el.value;
  });
  return extras;
}

// Preenche os campos extras ao editar um registro.
function preencherCamposExtras(idContiner, extras) {
  $(idContiner).querySelectorAll("[data-extra]").forEach((el) => {
    el.value = (extras && extras[el.dataset.extra]) || "";
  });
}

// Texto resumido dos extras para exibir nas listas (ex.: "umidade: 11,5").
function textoExtras(extras) {
  if (!extras) return "";
  return Object.entries(extras).map(([k, v]) => `${k}: ${v}`).join(" · ");
}

/* ================= Abas ================= */

// Troca para uma tela principal (inicio, lancar, relatorios, lavoura, backup).
function irParaAba(nome) {
  document.querySelectorAll(".aba").forEach((b) =>
    b.classList.toggle("ativa", b.dataset.aba === nome));
  document.querySelectorAll(".conteudo-aba").forEach((secao) => {
    secao.hidden = secao.id !== `aba-${nome}`;
  });
  window.scrollTo({ top: 0, behavior: "smooth" });
}

// Troca a sub-aba da Lavoura (talhoes, plantios, colheitas).
function irParaSubaba(nome) {
  document.querySelectorAll(".subaba").forEach((b) =>
    b.classList.toggle("ativa", b.dataset.subaba === nome));
  document.querySelectorAll(".conteudo-subaba").forEach((secao) => {
    secao.hidden = secao.id !== `subaba-${nome}`;
  });
}

function montarAbas() {
  document.querySelectorAll(".aba").forEach((botao) => {
    botao.addEventListener("click", () => irParaAba(botao.dataset.aba));
  });
  document.querySelectorAll(".subaba").forEach((botao) => {
    botao.addEventListener("click", () => irParaSubaba(botao.dataset.subaba));
  });
  // Atalhos do painel geral (ex.: "Novo lançamento", "Ver relatórios").
  document.querySelectorAll("[data-ir]").forEach((botao) => {
    botao.addEventListener("click", () => irParaAba(botao.dataset.ir));
  });
}

/* ================= Carregamento dos dados ================= */

// Busca tudo pela Api e redesenha a tela.
async function carregarDados() {
  [estado.talhoes, estado.plantios, estado.colheitas] = await Promise.all([
    Api.listarTalhoes(),
    Api.listarPlantios(),
    Api.listarColheitas()
  ]);
  try {
    estado.lancamentos = await Api.listarLancamentos();
    estado.financeiroDisponivel = true;
  } catch (e) {
    // Tabela lancamentos ainda não criada no Supabase: o resto do
    // sistema continua funcionando e a aba Financeiro mostra o aviso.
    estado.lancamentos = [];
    estado.financeiroDisponivel = false;
  }
  renderizarTudo();
}

// Registros apenas da cultura atual (o painel e as listas são por cultura).
function plantiosDaCultura() {
  return estado.plantios.filter((p) => p.cultura === estado.culturaId);
}
function colheitasDaCultura() {
  return estado.colheitas.filter((c) => c.cultura === estado.culturaId);
}
function lancamentosDaCultura() {
  return estado.lancamentos.filter((l) => l.cultura === estado.culturaId);
}

/* ================= Renderização ================= */

function renderizarTudo() {
  preencherSelectsTalhao();
  renderizarPainel();
  renderizarTalhoes();
  renderizarPlantios();
  renderizarColheitas();
  renderizarFinanceiro();
}

// Preenche os selects de talhão dos formulários e dos filtros.
function preencherSelectsTalhao() {
  const opcoes = estado.talhoes
    .map((t) => `<option value="${t.id}">${t.nome} (${numero(t.areaHa)} ha)</option>`)
    .join("");
  $("plantioTalhao").innerHTML = opcoes;
  $("colheitaTalhao").innerHTML = opcoes;
  const filtro = `<option value="">Todos</option>` + opcoes;
  const atualP = $("filtroPlantioTalhao").value;
  const atualC = $("filtroColheitaTalhao").value;
  $("filtroPlantioTalhao").innerHTML = filtro;
  $("filtroColheitaTalhao").innerHTML = filtro;
  $("filtroPlantioTalhao").value = atualP;
  $("filtroColheitaTalhao").value = atualC;

  // Financeiro: no formulário, "" = lançamento geral (sem talhão);
  // no filtro, "__geral" mostra só os lançamentos gerais.
  const atualForm = $("lancamentoTalhao").value;
  $("lancamentoTalhao").innerHTML =
    `<option value="">Geral (sem talhão)</option>` + opcoes;
  $("lancamentoTalhao").value = atualForm;
  const atualFiltro = $("filtroFinanceiroTalhao").value;
  $("filtroFinanceiroTalhao").innerHTML =
    `<option value="">Todos os talhões</option>` +
    `<option value="__geral">Geral (sem talhão)</option>` + opcoes;
  $("filtroFinanceiroTalhao").value = atualFiltro;
}

// Painel: totais da cultura e produtividade por hectare.
function renderizarPainel() {
  const cultura = obterCultura(estado.culturaId);
  const plantios = plantiosDaCultura();
  const colheitas = colheitasDaCultura();

  const areaPlantada = plantios.reduce((s, p) => s + Number(p.areaHa || 0), 0);
  const totalColhido = colheitas.reduce((s, c) => s + Number(c.quantidade || 0), 0);
  const produtividade = areaPlantada > 0 ? totalColhido / areaPlantada : 0;

  $("cartoesResumo").innerHTML = `
    <div class="resumo"><div class="valor">${estado.talhoes.length}</div>
      <div class="rotulo">Talhões</div></div>
    <div class="resumo"><div class="valor">${numero(areaPlantada)} ha</div>
      <div class="rotulo">Área plantada (${nomeCulturaAtual()})</div></div>
    <div class="resumo"><div class="valor">${numero(totalColhido)} ${cultura.unidadeCurta}</div>
      <div class="rotulo">Total colhido</div></div>
    <div class="resumo"><div class="valor">${numero(produtividade)} ${cultura.unidadeCurta}/ha</div>
      <div class="rotulo">Produtividade média</div></div>`;

  // Produtividade separada por talhão.
  const linhas = estado.talhoes.map((t) => {
    const area = plantios.filter((p) => p.talhaoId === t.id)
      .reduce((s, p) => s + Number(p.areaHa || 0), 0);
    const colhido = colheitas.filter((c) => c.talhaoId === t.id)
      .reduce((s, c) => s + Number(c.quantidade || 0), 0);
    const prod = area > 0 ? colhido / area : 0;
    return `<tr><td>${t.nome}</td><td>${numero(area)} ha</td>
      <td>${numero(colhido)} ${cultura.unidadeCurta}</td>
      <td>${numero(prod)} ${cultura.unidadeCurta}/ha</td></tr>`;
  }).join("");

  $("produtividadeTalhoes").innerHTML = estado.talhoes.length
    ? `<div class="rolagem"><table>
         <tr><th>Talhão</th><th>Área plantada</th><th>Colhido</th><th>Produtividade</th></tr>
         ${linhas}</table></div>`
    : `<p class="vazio">Cadastre um talhão para começar.</p>`;
}

// Lista de talhões com botões de editar/excluir.
function renderizarTalhoes() {
  $("listaTalhoes").innerHTML = estado.talhoes.length
    ? `<div class="rolagem"><table>
         <tr><th>Nome</th><th>Área</th><th>Observações</th><th>Ações</th></tr>
         ${estado.talhoes.map((t) => `<tr>
           <td>${t.nome}</td><td>${numero(t.areaHa)} ha</td><td>${t.observacoes || ""}</td>
           <td>
             <button class="botao pequeno" onclick="editarTalhao('${t.id}')">Editar</button>
             <button class="botao pequeno perigo" onclick="excluirTalhao('${t.id}')">Excluir</button>
           </td></tr>`).join("")}
       </table></div>`
    : `<p class="vazio">Nenhum talhão cadastrado ainda.</p>`;
}

// Lista de plantios da cultura atual, respeitando o filtro de talhão.
function renderizarPlantios() {
  const filtro = $("filtroPlantioTalhao").value;
  const itens = plantiosDaCultura().filter((p) => !filtro || p.talhaoId === filtro);
  $("listaPlantios").innerHTML = itens.length
    ? `<div class="rolagem"><table>
         <tr><th>Data</th><th>Talhão</th><th>Variedade</th><th>Área</th><th>Detalhes</th><th>Ações</th></tr>
         ${itens.map((p) => `<tr>
           <td>${dataBR(p.data)}</td><td>${nomeTalhao(p.talhaoId)}</td>
           <td>${p.variedade || "—"}</td><td>${numero(p.areaHa)} ha</td>
           <td>${textoExtras(p.extras)}</td>
           <td>
             <button class="botao pequeno" onclick="editarPlantio('${p.id}')">Editar</button>
             <button class="botao pequeno perigo" onclick="excluirPlantio('${p.id}')">Excluir</button>
           </td></tr>`).join("")}
       </table></div>`
    : `<p class="vazio">Nenhum plantio de ${nomeCulturaAtual()} registrado.</p>`;
}

// Lista de colheitas da cultura atual, respeitando o filtro de talhão.
function renderizarColheitas() {
  const cultura = obterCultura(estado.culturaId);
  const filtro = $("filtroColheitaTalhao").value;
  const itens = colheitasDaCultura().filter((c) => !filtro || c.talhaoId === filtro);
  $("listaColheitas").innerHTML = itens.length
    ? `<div class="rolagem"><table>
         <tr><th>Data</th><th>Talhão</th><th>Quantidade</th><th>Detalhes</th><th>Ações</th></tr>
         ${itens.map((c) => `<tr>
           <td>${dataBR(c.data)}</td><td>${nomeTalhao(c.talhaoId)}</td>
           <td>${numero(c.quantidade)} ${cultura.unidadeCurta}</td>
           <td>${textoExtras(c.extras)}</td>
           <td>
             <button class="botao pequeno" onclick="editarColheita('${c.id}')">Editar</button>
             <button class="botao pequeno perigo" onclick="excluirColheita('${c.id}')">Excluir</button>
           </td></tr>`).join("")}
       </table></div>`
    : `<p class="vazio">Nenhuma colheita de ${nomeCulturaAtual()} registrada.</p>`;
}

/* ================= Talhões: salvar, editar, excluir ================= */

async function salvarTalhao(evento) {
  evento.preventDefault();
  const item = {
    nome: $("talhaoNome").value.trim(),
    areaHa: Number($("talhaoArea").value),
    observacoes: $("talhaoObs").value.trim()
  };
  const id = $("talhaoId").value;
  if (id) await Api.editarTalhao(id, item);
  else await Api.criarTalhao(item);
  limparFormTalhao();
  await carregarDados();
}

function editarTalhao(id) {
  const t = estado.talhoes.find((x) => x.id === id);
  if (!t) return;
  $("talhaoId").value = t.id;
  $("talhaoNome").value = t.nome;
  $("talhaoArea").value = t.areaHa;
  $("talhaoObs").value = t.observacoes || "";
  $("tituloFormTalhao").textContent = "Editar talhão";
  $("cancelarTalhao").hidden = false;
}

async function excluirTalhao(id) {
  if (!confirm(`Excluir o talhão "${nomeTalhao(id)}"? Plantios e colheitas dele continuam registrados.`)) return;
  await Api.excluirTalhao(id);
  await carregarDados();
}

function limparFormTalhao() {
  $("formTalhao").reset();
  $("talhaoId").value = "";
  $("tituloFormTalhao").textContent = "Novo talhão";
  $("cancelarTalhao").hidden = true;
}

/* ================= Plantios: salvar, editar, excluir ================= */

async function salvarPlantio(evento) {
  evento.preventDefault();
  const variedade = $("plantioVariedade").value === "__outra"
    ? $("plantioVariedadeOutra").value.trim()
    : $("plantioVariedade").value;
  const item = {
    cultura: estado.culturaId,
    culturaNome: nomeCulturaAtual(),
    talhaoId: $("plantioTalhao").value,
    variedade,
    data: $("plantioData").value,
    areaHa: Number($("plantioArea").value),
    quantidadePlantada: $("plantioQuantidade").value
      ? Number($("plantioQuantidade").value) : null,
    extras: lerCamposExtras("plantioCamposExtras"),
    observacoes: $("plantioObs").value.trim()
  };
  const id = $("plantioId").value;
  if (id) await Api.editarPlantio(id, item);
  else await Api.criarPlantio(item);
  limparFormPlantio();
  await carregarDados();
}

function editarPlantio(id) {
  const p = estado.plantios.find((x) => x.id === id);
  if (!p) return;
  $("plantioId").value = p.id;
  $("plantioTalhao").value = p.talhaoId;
  // Se a variedade não está na lista, usa o campo "Outra (digitar)".
  const opcoes = [...$("plantioVariedade").options].map((o) => o.value);
  if (opcoes.includes(p.variedade)) {
    $("plantioVariedade").value = p.variedade;
  } else {
    $("plantioVariedade").value = "__outra";
    $("plantioVariedadeOutra").value = p.variedade || "";
  }
  atualizarVariedadeOutra();
  $("plantioData").value = p.data;
  $("plantioArea").value = p.areaHa;
  $("plantioQuantidade").value = p.quantidadePlantada || "";
  preencherCamposExtras("plantioCamposExtras", p.extras);
  $("plantioObs").value = p.observacoes || "";
  $("tituloFormPlantio").textContent = "Editar plantio";
  $("cancelarPlantio").hidden = false;
}

async function excluirPlantio(id) {
  if (!confirm("Excluir este plantio?")) return;
  await Api.excluirPlantio(id);
  await carregarDados();
}

function limparFormPlantio() {
  $("formPlantio").reset();
  $("plantioId").value = "";
  $("tituloFormPlantio").textContent = "Novo plantio";
  $("cancelarPlantio").hidden = true;
  aplicarCultura(); // remonta variedades e campos extras da cultura
}

/* ================= Colheitas: salvar, editar, excluir ================= */

async function salvarColheita(evento) {
  evento.preventDefault();
  const cultura = obterCultura(estado.culturaId);
  const item = {
    cultura: estado.culturaId,
    culturaNome: nomeCulturaAtual(),
    talhaoId: $("colheitaTalhao").value,
    data: $("colheitaData").value,
    quantidade: Number($("colheitaQuantidade").value),
    unidade: cultura.unidadeColheita,
    extras: lerCamposExtras("colheitaCamposExtras"),
    observacoes: $("colheitaObs").value.trim()
  };
  const id = $("colheitaId").value;
  if (id) await Api.editarColheita(id, item);
  else await Api.criarColheita(item);
  limparFormColheita();
  await carregarDados();
}

function editarColheita(id) {
  const c = estado.colheitas.find((x) => x.id === id);
  if (!c) return;
  $("colheitaId").value = c.id;
  $("colheitaTalhao").value = c.talhaoId;
  $("colheitaData").value = c.data;
  $("colheitaQuantidade").value = c.quantidade;
  preencherCamposExtras("colheitaCamposExtras", c.extras);
  $("colheitaObs").value = c.observacoes || "";
  $("tituloFormColheita").textContent = "Editar colheita";
  $("cancelarColheita").hidden = false;
}

async function excluirColheita(id) {
  if (!confirm("Excluir esta colheita?")) return;
  await Api.excluirColheita(id);
  await carregarDados();
}

function limparFormColheita() {
  $("formColheita").reset();
  $("colheitaId").value = "";
  $("tituloFormColheita").textContent = "Nova colheita";
  $("cancelarColheita").hidden = true;
  aplicarCultura();
}

/* ================= Financeiro: lançamentos ================= */

// Troca o tipo do formulário (gasto/ganho) e remonta as fases:
// ganho só tem a fase "Receita"; gasto tem as fases do ciclo da lavoura.
function definirTipoLancamento(tipo) {
  estado.tipoLancamento = tipo;
  $("tipoGasto").classList.toggle("ativo", tipo === "gasto");
  $("tipoGanho").classList.toggle("ativo", tipo === "ganho");
  montarFasesLancamento();
}

// Preenche o select de fases conforme o tipo e a cultura atual.
function montarFasesLancamento() {
  const atual = $("lancamentoFase").value;
  const fases = fasesDoTipo(estado.tipoLancamento);
  $("lancamentoFase").innerHTML =
    fases.map((f) => `<option value="${f}">${f}</option>`).join("");
  if (fases.includes(atual)) $("lancamentoFase").value = atual;
  montarCategoriasLancamento();
}

// Preenche o select de categorias da fase escolhida (depende da fase).
function montarCategoriasLancamento() {
  const atual = $("lancamentoCategoria").value;
  const categorias = categoriasDaFase(
    $("lancamentoFase").value, estado.culturaId, nomeCulturaAtual());
  $("lancamentoCategoria").innerHTML =
    categorias.map((c) => `<option value="${escapar(c)}">${escapar(c)}</option>`).join("");
  if (categorias.includes(atual)) $("lancamentoCategoria").value = atual;
}

// Lançamentos da cultura atual respeitando os filtros de safra e talhão.
function lancamentosFiltrados() {
  const safra = $("filtroFinanceiroSafra").value;
  const talhao = $("filtroFinanceiroTalhao").value;
  return lancamentosDaCultura()
    .filter((l) => !safra || l.safra === safra)
    .filter((l) => !talhao ||
      (talhao === "__geral" ? !l.talhaoId : l.talhaoId === talhao))
    .sort((a, b) => (a.data < b.data ? 1 : a.data > b.data ? -1 : 0));
}

// Soma ganhos, gastos, saldo e sacas vendidas de uma lista de lançamentos.
function resumirLancamentos(itens) {
  const resumo = { ganhos: 0, gastos: 0, saldo: 0, sacasVendidas: 0 };
  for (const l of itens) {
    if (l.tipo === "ganho") {
      resumo.ganhos += Number(l.valor || 0);
      resumo.sacasVendidas += Number(l.sacas || 0);
    } else {
      resumo.gastos += Number(l.valor || 0);
    }
  }
  resumo.saldo = resumo.ganhos - resumo.gastos;
  return resumo;
}

// Barrinhas proporcionais (gastos por fase / por categoria).
function barrasFinanceiras(totais, limite) {
  const entradas = Object.entries(totais)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limite);
  if (!entradas.length) return `<p class="vazio">Nenhum gasto neste filtro.</p>`;
  const maior = entradas[0][1] || 1;
  return entradas.map(([nome, total]) => `
    <div class="barra">
      <span class="nome">${escapar(nome)}</span>
      <span class="trilho"><i style="width:${(total / maior) * 100}%"></i></span>
      <span class="total">${moeda(total)}</span>
    </div>`).join("");
}

// Painel financeiro + relatórios, sempre a partir dos filtros atuais.
function renderizarFinanceiro() {
  // Aviso quando a tabela lancamentos ainda não existe no Supabase.
  const aviso = $("avisoFinanceiro");
  aviso.hidden = estado.financeiroDisponivel;
  if (!estado.financeiroDisponivel) {
    aviso.textContent = "O financeiro ainda não está ligado ao banco: " +
      "rode o trecho novo do supabase/schema.sql (tabela lancamentos) " +
      "no SQL Editor do Supabase.";
  }

  // Opções do filtro de safra: safras existentes nesta cultura.
  const safraAtual = $("filtroFinanceiroSafra").value;
  const safras = [...new Set(lancamentosDaCultura().map((l) => l.safra).filter(Boolean))]
    .sort().reverse();
  $("filtroFinanceiroSafra").innerHTML =
    `<option value="">Todas as safras</option>` +
    safras.map((s) => `<option value="${escapar(s)}">${escapar(s)}</option>`).join("");
  $("filtroFinanceiroSafra").value = safras.includes(safraAtual) ? safraAtual : "";
  $("listaSafras").innerHTML =
    safras.map((s) => `<option value="${escapar(s)}">`).join("");

  const itens = lancamentosFiltrados();
  const resumo = resumirLancamentos(itens);

  // Cartões de saldo/ganhos/gastos (+ sacas vendidas, quando houver).
  $("cartoesFinanceiro").innerHTML = `
    <div class="resumo"><div class="valor ${resumo.saldo >= 0 ? "valor-ganho" : "valor-gasto"}">${moeda(resumo.saldo)}</div>
      <div class="rotulo">Saldo</div></div>
    <div class="resumo"><div class="valor valor-ganho">${moeda(resumo.ganhos)}</div>
      <div class="rotulo">Ganhos</div></div>
    <div class="resumo"><div class="valor valor-gasto">${moeda(resumo.gastos)}</div>
      <div class="rotulo">Gastos</div></div>
    ${resumo.sacasVendidas > 0 ? `
    <div class="resumo"><div class="valor">${numero(resumo.sacasVendidas)} sacas</div>
      <div class="rotulo">Vendidas · média de ${moeda(resumo.ganhos / resumo.sacasVendidas)}/saca</div></div>` : ""}`;

  // Gastos agrupados por fase e por categoria (só os maiores).
  const porFase = {};
  const porCategoria = {};
  for (const l of itens) {
    if (l.tipo === "ganho") continue;
    porFase[l.fase] = (porFase[l.fase] || 0) + Number(l.valor || 0);
    const chave = `${l.fase} · ${l.categoria}`;
    porCategoria[chave] = (porCategoria[chave] || 0) + Number(l.valor || 0);
  }
  $("gastosPorFase").innerHTML = barrasFinanceiras(porFase, 10);
  renderizarGraficoMeses(itens);
  $("gastosPorCategoria").innerHTML = barrasFinanceiras(porCategoria, 6);

  // Relatórios: lista de lançamentos com editar/excluir.
  $("listaLancamentos").innerHTML = itens.length
    ? `<div class="rolagem"><table>
         <tr><th>Data</th><th>Descrição</th><th>Fase · Categoria</th>
             <th>Safra</th><th>Talhão</th><th>Valor</th><th>Ações</th></tr>
         ${itens.map((l) => `<tr>
           <td>${dataBR(l.data)}</td>
           <td>${escapar(l.descricao || l.categoria)}${l.sacas ? `<br><span class="dica">${numero(l.sacas)} sacas</span>` : ""}</td>
           <td>${escapar(l.fase)} · ${escapar(l.categoria)}</td>
           <td>${escapar(l.safra || "—")}</td>
           <td>${l.talhaoId ? escapar(nomeTalhao(l.talhaoId)) : "Geral"}</td>
           <td class="${l.tipo === "ganho" ? "valor-ganho" : "valor-gasto"}">${l.tipo === "ganho" ? "+" : "−"}${moeda(l.valor)}</td>
           <td>
             <button class="botao pequeno" onclick="editarLancamento('${l.id}')">Editar</button>
             <button class="botao pequeno perigo" onclick="excluirLancamento('${l.id}')">Excluir</button>
           </td></tr>`).join("")}
       </table></div>`
    : `<p class="vazio">Nenhum lançamento de ${nomeCulturaAtual()} neste filtro.</p>`;
}

// Gráfico leve em SVG: ganhos (verde) x gastos (vermelho) por mês,
// últimos 6 meses com lançamento, a partir do filtro atual.
function renderizarGraficoMeses(itens) {
  const porMes = {};
  for (const l of itens) {
    const mes = (l.data || "").slice(0, 7);
    if (!mes) continue;
    porMes[mes] = porMes[mes] || { ganho: 0, gasto: 0 };
    porMes[mes][l.tipo === "ganho" ? "ganho" : "gasto"] += Number(l.valor || 0);
  }
  const meses = Object.keys(porMes).sort().slice(-6);
  if (!meses.length) {
    $("graficoMeses").innerHTML = `<p class="vazio">Nenhum lançamento neste filtro.</p>`;
    return;
  }
  const maior = Math.max(...meses.flatMap((m) => [porMes[m].ganho, porMes[m].gasto]), 1);
  const largura = 100 / meses.length;
  const nomesMes = ["jan","fev","mar","abr","mai","jun","jul","ago","set","out","nov","dez"];
  const barras = meses.map((mes, i) => {
    const x = i * largura;
    const hGanho = (porMes[mes].ganho / maior) * 70;
    const hGasto = (porMes[mes].gasto / maior) * 70;
    const rotulo = `${nomesMes[Number(mes.slice(5, 7)) - 1]}/${mes.slice(2, 4)}`;
    return `
      <rect x="${x + largura * 0.18}" y="${78 - hGanho}" width="${largura * 0.28}"
            height="${hGanho}" rx="1.5" fill="#2b7a47">
        <title>${rotulo} · ganhos ${moeda(porMes[mes].ganho)}</title></rect>
      <rect x="${x + largura * 0.52}" y="${78 - hGasto}" width="${largura * 0.28}"
            height="${hGasto}" rx="1.5" fill="#a8283b">
        <title>${rotulo} · gastos ${moeda(porMes[mes].gasto)}</title></rect>
      <text x="${x + largura / 2}" y="88" text-anchor="middle"
            font-size="5.5" fill="#5a6b52">${rotulo}</text>`;
  }).join("");
  $("graficoMeses").innerHTML = `
    <svg viewBox="0 0 100 92" class="grafico-meses" role="img"
         aria-label="Gráfico de ganhos e gastos por mês">${barras}</svg>
    <p class="dica legenda-grafico">
      <span class="amostra ganho"></span> Ganhos
      <span class="amostra gasto"></span> Gastos
    </p>`;
}

async function salvarLancamento(evento) {
  evento.preventDefault();
  const data = $("lancamentoData").value;
  const item = {
    cultura: estado.culturaId,
    culturaNome: nomeCulturaAtual(),
    tipo: estado.tipoLancamento,
    fase: $("lancamentoFase").value,
    categoria: $("lancamentoCategoria").value,
    descricao: $("lancamentoDescricao").value.trim(),
    valor: Number($("lancamentoValor").value),
    sacas: $("lancamentoSacas").value ? Number($("lancamentoSacas").value) : null,
    data,
    safra: $("lancamentoSafra").value.trim() || safraDaData(data),
    talhaoId: $("lancamentoTalhao").value || null
  };
  try {
    const id = $("lancamentoId").value;
    if (id) await Api.editarLancamento(id, item);
    else await Api.criarLancamento(item);
  } catch (e) {
    alert("Não foi possível salvar o lançamento. Se o banco é novo, " +
          "confira se a tabela lancamentos foi criada no Supabase.");
    return;
  }
  limparFormLancamento();
  await carregarDados();
  irParaAba("relatorios"); // mostra o lançamento recém-salvo na lista
}

function editarLancamento(id) {
  const l = estado.lancamentos.find((x) => x.id === id);
  if (!l) return;
  definirTipoLancamento(l.tipo === "ganho" ? "ganho" : "gasto");
  $("lancamentoId").value = l.id;
  // Se a fase/categoria salva não está na lista atual, entra como opção.
  if (![...$("lancamentoFase").options].some((o) => o.value === l.fase)) {
    $("lancamentoFase").insertAdjacentHTML("beforeend",
      `<option value="${escapar(l.fase)}">${escapar(l.fase)}</option>`);
  }
  $("lancamentoFase").value = l.fase;
  montarCategoriasLancamento();
  if (![...$("lancamentoCategoria").options].some((o) => o.value === l.categoria)) {
    $("lancamentoCategoria").insertAdjacentHTML("beforeend",
      `<option value="${escapar(l.categoria)}">${escapar(l.categoria)}</option>`);
  }
  $("lancamentoCategoria").value = l.categoria;
  $("lancamentoDescricao").value = l.descricao || "";
  $("lancamentoValor").value = l.valor;
  $("lancamentoSacas").value = l.sacas || "";
  $("lancamentoData").value = l.data;
  $("lancamentoSafra").value = l.safra || "";
  $("lancamentoTalhao").value = l.talhaoId || "";
  $("tituloFormLancamento").textContent = "Editar lançamento";
  $("cancelarLancamento").hidden = false;
  irParaAba("lancar"); // edição acontece na tela de lançamento
}

async function excluirLancamento(id) {
  if (!confirm("Excluir este lançamento?")) return;
  try {
    await Api.excluirLancamento(id);
  } catch (e) {
    alert("Não foi possível excluir o lançamento.");
    return;
  }
  await carregarDados();
}

function limparFormLancamento() {
  $("formLancamento").reset();
  $("lancamentoId").value = "";
  $("tituloFormLancamento").textContent = "Novo lançamento";
  $("cancelarLancamento").hidden = true;
  // Data de hoje e safra sugerida pelo ano agrícola.
  const hoje = new Date().toISOString().slice(0, 10);
  $("lancamentoData").value = hoje;
  $("lancamentoSafra").value = safraDaData(hoje);
  definirTipoLancamento(estado.tipoLancamento);
}

/* ================= Financeiro: exportar XLSX e PDF ================= */

// Linhas da exportação (lançamentos do filtro atual, do mais antigo ao
// mais novo, como numa planilha de controle).
function linhasExportacao() {
  return lancamentosFiltrados().slice().reverse().map((l) => ({
    data: dataBR(l.data),
    safra: l.safra || "",
    tipo: l.tipo === "ganho" ? "Ganho" : "Gasto",
    fase: l.fase,
    categoria: l.categoria,
    descricao: l.descricao || "",
    talhao: l.talhaoId ? nomeTalhao(l.talhaoId) : "Geral",
    sacas: l.sacas ? Number(l.sacas) : null,
    valor: Number(l.valor || 0)
  }));
}

// Texto do filtro atual, para o cabeçalho da planilha/PDF.
function descricaoFiltroFinanceiro() {
  const safra = $("filtroFinanceiroSafra").value || "Todas as safras";
  const talhaoId = $("filtroFinanceiroTalhao").value;
  const talhao = !talhaoId ? "Todos os talhões"
    : talhaoId === "__geral" ? "Geral (sem talhão)" : nomeTalhao(talhaoId);
  return `${nomeCulturaAtual()} · Safra: ${safra} · Talhão: ${talhao}`;
}

// Exporta a planilha Excel (.xlsx) com aba de lançamentos e aba de resumo.
// Usa a biblioteca SheetJS carregada por CDN no index.html (window.XLSX).
function exportarXlsx() {
  if (!window.XLSX) {
    alert("A biblioteca da planilha não carregou. Verifique a internet e tente de novo.");
    return;
  }
  const linhas = linhasExportacao();
  const resumo = resumirLancamentos(lancamentosFiltrados());

  const cabecalho = ["Data", "Safra", "Tipo", "Fase", "Categoria",
                     "Descrição", "Talhão", "Sacas", "Valor (R$)"];
  const dados = [cabecalho, ...linhas.map((l) => [
    l.data, l.safra, l.tipo, l.fase, l.categoria, l.descricao,
    l.talhao, l.sacas, l.valor
  ])];
  const abaLancamentos = XLSX.utils.aoa_to_sheet(dados);
  // Largura das colunas e formato de moeda/número nas células.
  abaLancamentos["!cols"] = [
    { wch: 12 }, { wch: 10 }, { wch: 8 }, { wch: 20 }, { wch: 26 },
    { wch: 36 }, { wch: 20 }, { wch: 10 }, { wch: 14 }
  ];
  linhas.forEach((l, i) => {
    const celulaValor = abaLancamentos[`I${i + 2}`];
    if (celulaValor) celulaValor.z = '"R$" #,##0.00';
    const celulaSacas = abaLancamentos[`H${i + 2}`];
    if (celulaSacas) celulaSacas.z = "#,##0.00";
  });
  abaLancamentos["!autofilter"] = { ref: `A1:I${dados.length}` };

  // Aba de resumo: saldo, ganhos, gastos e gastos por fase/categoria.
  const porFase = {};
  const porCategoria = {};
  for (const l of lancamentosFiltrados()) {
    if (l.tipo === "ganho") continue;
    porFase[l.fase] = (porFase[l.fase] || 0) + Number(l.valor || 0);
    const chave = `${l.fase} · ${l.categoria}`;
    porCategoria[chave] = (porCategoria[chave] || 0) + Number(l.valor || 0);
  }
  const ordenar = (obj) => Object.entries(obj).sort((a, b) => b[1] - a[1]);
  const dadosResumo = [
    ["Controle de Plantio e Colheita — Resumo financeiro"],
    [descricaoFiltroFinanceiro()],
    [],
    ["Saldo", resumo.saldo],
    ["Ganhos", resumo.ganhos],
    ["Gastos", resumo.gastos],
    ...(resumo.sacasVendidas > 0
      ? [["Sacas vendidas", resumo.sacasVendidas],
         ["Preço médio por saca", resumo.ganhos / resumo.sacasVendidas]]
      : []),
    [],
    ["Gastos por fase", "Valor (R$)"],
    ...ordenar(porFase),
    [],
    ["Maiores gastos por categoria", "Valor (R$)"],
    ...ordenar(porCategoria).slice(0, 10),
    [],
    ["Criado por Félix Oliveira"]
  ];
  const abaResumo = XLSX.utils.aoa_to_sheet(dadosResumo);
  abaResumo["!cols"] = [{ wch: 46 }, { wch: 16 }];
  dadosResumo.forEach((linha, i) => {
    const celula = abaResumo[`B${i + 1}`];
    if (celula && typeof linha[1] === "number") celula.z = '"R$" #,##0.00';
  });

  const livro = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(livro, abaLancamentos, "Lançamentos");
  XLSX.utils.book_append_sheet(livro, abaResumo, "Resumo");
  const hoje = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(livro, `lancamentos-${estado.culturaId}-${hoje}.xlsx`);
}

// Exporta o relatório em PDF: resumo (saldo/ganhos/gastos) + tabela.
// Usa jsPDF + autotable, carregados por CDN no index.html.
function exportarPdf() {
  if (!window.jspdf || !window.jspdf.jsPDF) {
    alert("A biblioteca do PDF não carregou. Verifique a internet e tente de novo.");
    return;
  }
  const linhas = linhasExportacao();
  const resumo = resumirLancamentos(lancamentosFiltrados());
  const doc = new window.jspdf.jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });

  doc.setFontSize(16);
  doc.text("Controle de Plantio e Colheita — Financeiro", 14, 16);
  doc.setFontSize(11);
  doc.text(descricaoFiltroFinanceiro(), 14, 23);
  doc.text(
    `Saldo: ${moeda(resumo.saldo)}   Ganhos: ${moeda(resumo.ganhos)}   ` +
    `Gastos: ${moeda(resumo.gastos)}` +
    (resumo.sacasVendidas > 0
      ? `   Sacas vendidas: ${numero(resumo.sacasVendidas)} ` +
        `(média de ${moeda(resumo.ganhos / resumo.sacasVendidas)}/saca)`
      : ""),
    14, 30);

  doc.autoTable({
    startY: 35,
    head: [["Data", "Safra", "Tipo", "Fase", "Categoria", "Descrição",
            "Talhão", "Sacas", "Valor"]],
    body: linhas.map((l) => [
      l.data, l.safra, l.tipo, l.fase, l.categoria, l.descricao, l.talhao,
      l.sacas ? numero(l.sacas) : "—",
      `${l.tipo === "Ganho" ? "+" : "−"}${moeda(l.valor)}`
    ]),
    styles: { fontSize: 9, cellPadding: 2 },
    headStyles: { fillColor: [46, 91, 39] },
    columnStyles: { 8: { halign: "right" }, 7: { halign: "right" } },
    didParseCell: (dadosCelula) => {
      // Valor em verde (ganho) ou vermelho (gasto).
      if (dadosCelula.section === "body" && dadosCelula.column.index === 8) {
        const ganho = linhas[dadosCelula.row.index].tipo === "Ganho";
        dadosCelula.cell.styles.textColor = ganho ? [43, 122, 71] : [168, 40, 59];
      }
    }
  });

  const fimTabela = doc.lastAutoTable ? doc.lastAutoTable.finalY : 35;
  doc.setFontSize(10);
  doc.text("Criado por Félix Oliveira", 14, fimTabela + 10);

  const hoje = new Date().toISOString().slice(0, 10);
  doc.save(`lancamentos-${estado.culturaId}-${hoje}.pdf`);
}

/* ================= Backup ================= */

// Baixa o backup em JSON com a data no nome do arquivo.
async function baixarBackup() {
  const backup = await Api.exportarBackup();
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
  const link = document.createElement("a");
  const hoje = new Date().toISOString().slice(0, 10);
  link.href = URL.createObjectURL(blob);
  link.download = `backup-plantio-colheita-${hoje}.json`;
  link.click();
  URL.revokeObjectURL(link.href);
  $("mensagemBackup").textContent = "Backup baixado com sucesso.";
}

// Lê o arquivo escolhido, pede confirmação e restaura os dados.
async function subirBackup(evento) {
  const arquivo = evento.target.files[0];
  if (!arquivo) return;
  try {
    const backup = JSON.parse(await arquivo.text());
    const total = (backup.talhoes?.length || 0) + (backup.plantios?.length || 0) +
                  (backup.colheitas?.length || 0) + (backup.lancamentos?.length || 0);
    if (!confirm(`Restaurar este backup com ${total} registros? Os dados atuais serão substituídos.`)) {
      return;
    }
    const contagens = await Api.importarBackup(backup);
    $("mensagemBackup").textContent =
      `Backup restaurado: ${contagens.talhoes} talhões, ${contagens.plantios} plantios, ` +
      `${contagens.colheitas} colheitas e ${contagens.lancamentos} lançamentos.`;
    await carregarDados();
  } catch (e) {
    $("mensagemBackup").textContent = "Não foi possível restaurar: arquivo inválido.";
  } finally {
    evento.target.value = ""; // permite escolher o mesmo arquivo de novo
  }
}

/* ================= Login ================= */

// Mostra a tela de login ou o sistema, conforme haja usuário logado.
// No modo local (sem banco) o sistema abre direto, sem login.
async function atualizarTelaAutenticacao(usuario) {
  estado.usuario = usuario;
  const precisaLogin = Api.usandoBanco && !usuario;
  $("telaLogin").hidden = !precisaLogin;
  $("areaSistema").hidden = precisaLogin;
  // Fundo agro + formulário de vidro só enquanto o login está aberto.
  document.body.classList.toggle("com-login", precisaLogin);
  $("barraUsuario").hidden = !Api.usandoBanco || !usuario;
  if (usuario) $("emailUsuario").textContent = usuario.email || "";

  if (precisaLogin) {
    // Limpa os dados da conta anterior para nada vazar na tela.
    estado.talhoes = []; estado.plantios = [];
    estado.colheitas = []; estado.lancamentos = [];
    estado.dadosDoUsuarioId = null;
    return;
  }
  // Carrega os dados uma vez por usuário (o Supabase avisa a sessão
  // várias vezes: ao abrir, ao entrar, ao renovar o acesso...).
  const chave = usuario ? usuario.id : "local";
  if (estado.dadosDoUsuarioId !== chave) {
    estado.dadosDoUsuarioId = chave;
    await carregarDados();
  }
}


// Ícones do botão de olho (mostrar/esconder senha), em SVG inline.
const ICONE_OLHO =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" ' +
  'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  '<path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/></svg>';
const ICONE_OLHO_FECHADO =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" ' +
  'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  '<path d="M17.94 17.94A10.6 10.6 0 0 1 12 19c-7 0-11-7-11-7a17.6 17.6 0 0 1 4.06-4.94' +
  'M9.9 4.24A9.5 9.5 0 0 1 12 4c7 0 11 8 11 8a17.7 17.7 0 0 1-2.16 3.19' +
  'M14.12 14.12A3 3 0 1 1 9.88 9.88"/><line x1="2" y1="2" x2="22" y2="22"/></svg>';

// Liga os botões de olho dos campos de senha (login/cadastro, que usam
// o mesmo campo, e nova senha): alterna entre mostrar e esconder.
function montarOlhosSenha() {
  document.querySelectorAll(".botao-olho").forEach((botao) => {
    const campo = $(botao.dataset.alvo);
    if (!campo) return;
    botao.innerHTML = ICONE_OLHO;
    botao.addEventListener("click", () => {
      const mostrar = campo.type === "password";
      campo.type = mostrar ? "text" : "password";
      botao.innerHTML = mostrar ? ICONE_OLHO_FECHADO : ICONE_OLHO;
      botao.setAttribute("aria-pressed", String(mostrar));
      const rotulo = mostrar ? "Esconder senha" : "Mostrar senha";
      botao.setAttribute("aria-label", rotulo);
      botao.title = rotulo;
      campo.focus();
    });
  });
}

// Liga os botões da tela de login e da barra do usuário.
function montarLogin() {
  montarOlhosSenha();
  const mensagem = (texto) => { $("mensagemLogin").textContent = texto; };

  $("formLogin").addEventListener("submit", async (evento) => {
    evento.preventDefault();
    mensagem("Entrando...");
    try {
      await Api.entrar($("loginEmail").value, $("loginSenha").value);
      mensagem("");
      // Quem mostra o sistema e carrega os dados é o aviso de sessão.
    } catch (e) { mensagem(e.message); }
  });

  $("botaoCadastrar").addEventListener("click", async () => {
    const email = $("loginEmail").value.trim();
    const senha = $("loginSenha").value;
    if (!email || senha.length < 6) {
      mensagem("Preencha e-mail e uma senha de pelo menos 6 caracteres para criar a conta.");
      return;
    }
    mensagem("Criando sua conta...");
    try {
      const { precisaConfirmarEmail } = await Api.cadastrar(email, senha);
      mensagem(precisaConfirmarEmail
        ? "Conta criada! Confirme pelo link que enviamos ao seu e-mail e depois entre aqui."
        : "Conta criada! Entrando...");
    } catch (e) { mensagem(e.message); }
  });

  $("botaoRecuperarSenha").addEventListener("click", async () => {
    const email = $("loginEmail").value.trim();
    if (!email) {
      mensagem("Digite seu e-mail no campo acima e toque de novo em \"Esqueci minha senha\".");
      return;
    }
    try {
      await Api.recuperarSenha(email);
      mensagem("Se este e-mail tiver conta, enviamos um link para criar uma nova senha. Confira sua caixa de entrada (e o spam).");
    } catch (e) { mensagem(e.message); }
  });

  $("botaoSair").addEventListener("click", async () => {
    await Api.sair();
    // O aviso de sessão volta para a tela de login e limpa os dados.
  });

  // Voltou pelo link de recuperação? O Supabase marca isso no endereço
  // (#...type=recovery) e já deixa a pessoa logada: pede a nova senha.
  if (location.hash.includes("type=recovery")) {
    $("tituloLogin").textContent = "Criar nova senha";
    $("formLogin").hidden = true;
    $("formNovaSenha").hidden = false;
    $("telaLogin").hidden = false;
    $("areaSistema").hidden = true;
    document.body.classList.add("com-login");
  }
  $("formNovaSenha").addEventListener("submit", async (evento) => {
    evento.preventDefault();
    try {
      await Api.definirNovaSenha($("novaSenha").value);
      history.replaceState(null, "", location.pathname + location.search);
      $("formNovaSenha").hidden = true;
      $("formLogin").hidden = false;
      $("tituloLogin").textContent = "Entrar no sistema";
      await atualizarTelaAutenticacao(await Api.obterUsuario());
    } catch (e) { $("mensagemNovaSenha").textContent = e.message; }
  });
}

/* ================= Inicialização ================= */

document.addEventListener("DOMContentLoaded", async () => {
  montarAbas();
  montarSeletorCultura();

  // Liga os formulários e botões.
  $("formTalhao").addEventListener("submit", salvarTalhao);
  $("cancelarTalhao").addEventListener("click", limparFormTalhao);
  $("formPlantio").addEventListener("submit", salvarPlantio);
  $("cancelarPlantio").addEventListener("click", limparFormPlantio);
  $("plantioVariedade").addEventListener("change", atualizarVariedadeOutra);
  $("formColheita").addEventListener("submit", salvarColheita);
  $("cancelarColheita").addEventListener("click", limparFormColheita);
  $("filtroPlantioTalhao").addEventListener("change", renderizarPlantios);
  $("filtroColheitaTalhao").addEventListener("change", renderizarColheitas);
  $("botaoBaixarBackup").addEventListener("click", baixarBackup);
  $("arquivoBackup").addEventListener("change", subirBackup);

  // Financeiro: tipo gasto/ganho, fase -> categorias, filtros e exportações.
  $("tipoGasto").addEventListener("click", () => definirTipoLancamento("gasto"));
  $("tipoGanho").addEventListener("click", () => definirTipoLancamento("ganho"));
  $("lancamentoFase").addEventListener("change", montarCategoriasLancamento);
  $("lancamentoData").addEventListener("change", () => {
    // Ao mudar a data, sugere a safra correspondente (ano agrícola).
    if ($("lancamentoData").value) {
      $("lancamentoSafra").value = safraDaData($("lancamentoData").value);
    }
  });
  $("formLancamento").addEventListener("submit", salvarLancamento);
  $("cancelarLancamento").addEventListener("click", limparFormLancamento);
  $("filtroFinanceiroSafra").addEventListener("change", renderizarFinanceiro);
  $("filtroFinanceiroTalhao").addEventListener("change", renderizarFinanceiro);
  $("botaoExportarXlsx").addEventListener("click", exportarXlsx);
  $("botaoExportarPdf").addEventListener("click", exportarPdf);
  limparFormLancamento(); // data de hoje e safra sugerida

  aplicarCultura();

  // Login: no modo banco, o sistema só abre (e só carrega dados) com
  // usuário logado; no modo local, abre direto. O aviso de sessão do
  // Supabase cuida das trocas entrar/sair sem recarregar a página.
  montarLogin();
  if (Api.usandoBanco) {
    Api.aoMudarAutenticacao((usuario) => atualizarTelaAutenticacao(usuario));
  }
  await atualizarTelaAutenticacao(await Api.obterUsuario());
});
