/*
 * app.js — Lógica da interface
 * ----------------------------
 * Responsabilidades:
 *  - montar o seletor de cultura e adaptar os formulários a ela;
 *  - trocar de abas;
 *  - listar, criar, editar e excluir talhões, plantios e colheitas
 *    (sempre passando pela camada Api, de js/api.js);
 *  - calcular o painel: totais e produtividade por hectare;
 *  - baixar e restaurar o backup em JSON.
 */

// Estado da tela: cultura selecionada e dados carregados.
const estado = {
  culturaId: "cafe",
  talhoes: [],
  plantios: [],
  colheitas: []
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

function montarAbas() {
  document.querySelectorAll(".aba").forEach((botao) => {
    botao.addEventListener("click", () => {
      document.querySelectorAll(".aba").forEach((b) => b.classList.remove("ativa"));
      botao.classList.add("ativa");
      document.querySelectorAll(".conteudo-aba").forEach((secao) => {
        secao.hidden = secao.id !== `aba-${botao.dataset.aba}`;
      });
    });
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
  renderizarTudo();
}

// Registros apenas da cultura atual (o painel e as listas são por cultura).
function plantiosDaCultura() {
  return estado.plantios.filter((p) => p.cultura === estado.culturaId);
}
function colheitasDaCultura() {
  return estado.colheitas.filter((c) => c.cultura === estado.culturaId);
}

/* ================= Renderização ================= */

function renderizarTudo() {
  preencherSelectsTalhao();
  renderizarPainel();
  renderizarTalhoes();
  renderizarPlantios();
  renderizarColheitas();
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
                  (backup.colheitas?.length || 0);
    if (!confirm(`Restaurar este backup com ${total} registros? Os dados atuais serão substituídos.`)) {
      return;
    }
    const contagens = await Api.importarBackup(backup);
    $("mensagemBackup").textContent =
      `Backup restaurado: ${contagens.talhoes} talhões, ${contagens.plantios} plantios e ${contagens.colheitas} colheitas.`;
    await carregarDados();
  } catch (e) {
    $("mensagemBackup").textContent = "Não foi possível restaurar: arquivo inválido.";
  } finally {
    evento.target.value = ""; // permite escolher o mesmo arquivo de novo
  }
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

  aplicarCultura();
  await carregarDados();
});
