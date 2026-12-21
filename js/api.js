/*
 * api.js — Camada de acesso a dados
 * ---------------------------------
 * TODO (banco de dados): hoje os dados ficam num adaptador LOCAL temporário
 * (localStorage do navegador), só para o sistema funcionar enquanto o banco
 * em servidor gratuito não é configurado.
 *
 * A interface abaixo já está pronta para a troca: todas as funções são
 * assíncronas (async) e devolvem os dados no mesmo formato que uma API
 * devolveria. Para conectar ao banco (ex.: Supabase, Firebase ou uma API
 * própria), basta reescrever o corpo de cada função fazendo fetch() para o
 * servidor — o restante do sistema (app.js) não muda nada.
 *
 * Estrutura dos dados:
 *  - talhoes:  { id, nome, areaHa, observacoes }
 *  - plantios: { id, cultura, culturaNome, talhaoId, variedade, data,
 *                areaHa, quantidadePlantada, unidadePlantio, extras, observacoes }
 *  - colheitas:{ id, cultura, culturaNome, talhaoId, plantioId, data,
 *                quantidade, unidade, extras, observacoes }
 */

const Api = (() => {
  // Chave usada pelo adaptador local temporário.
  const CHAVE_LOCAL = "controle-plantio-dados-v1";

  /* ---------- Adaptador local TEMPORÁRIO (substituir pelo banco) ---------- */

  function lerLocal() {
    try {
      const bruto = localStorage.getItem(CHAVE_LOCAL);
      if (bruto) return JSON.parse(bruto);
    } catch (e) { /* se der erro, começa vazio */ }
    return { talhoes: [], plantios: [], colheitas: [] };
  }

  function salvarLocal(dados) {
    localStorage.setItem(CHAVE_LOCAL, JSON.stringify(dados));
  }

  // Gera um id único simples (no banco, quem gera é o servidor).
  function novoId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  /* ---------- Funções genéricas de CRUD ---------- */
  // TODO: trocar cada uma por chamadas fetch() à API do banco.

  async function listar(colecao) {
    return lerLocal()[colecao] || [];
  }

  async function criar(colecao, item) {
    const dados = lerLocal();
    const novo = { ...item, id: novoId(), criadoEm: new Date().toISOString() };
    dados[colecao].push(novo);
    salvarLocal(dados);
    return novo;
  }

  async function editar(colecao, id, alteracoes) {
    const dados = lerLocal();
    const indice = dados[colecao].findIndex((i) => i.id === id);
    if (indice === -1) throw new Error("Registro não encontrado.");
    dados[colecao][indice] = { ...dados[colecao][indice], ...alteracoes };
    salvarLocal(dados);
    return dados[colecao][indice];
  }

  async function excluir(colecao, id) {
    const dados = lerLocal();
    dados[colecao] = dados[colecao].filter((i) => i.id !== id);
    salvarLocal(dados);
  }

  /* ---------- Backup: exportar e importar ---------- */

  // Monta o objeto de backup com todos os dados e a data da exportação.
  async function exportarBackup() {
    const dados = lerLocal();
    return {
      sistema: "Controle de Plantio e Colheita",
      versao: 1,
      exportadoEm: new Date().toISOString(),
      talhoes: dados.talhoes,
      plantios: dados.plantios,
      colheitas: dados.colheitas
    };
  }

  // Restaura um backup, substituindo todos os dados atuais.
  // Valida o formato antes de gravar para não apagar nada por engano.
  async function importarBackup(backup) {
    if (!backup || !Array.isArray(backup.talhoes) ||
        !Array.isArray(backup.plantios) || !Array.isArray(backup.colheitas)) {
      throw new Error("Arquivo de backup inválido.");
    }
    salvarLocal({
      talhoes: backup.talhoes,
      plantios: backup.plantios,
      colheitas: backup.colheitas
    });
    return {
      talhoes: backup.talhoes.length,
      plantios: backup.plantios.length,
      colheitas: backup.colheitas.length
    };
  }

  /* ---------- Interface pública ---------- */
  return {
    // Talhões
    listarTalhoes: () => listar("talhoes"),
    criarTalhao: (item) => criar("talhoes", item),
    editarTalhao: (id, alt) => editar("talhoes", id, alt),
    excluirTalhao: (id) => excluir("talhoes", id),
    // Plantios
    listarPlantios: () => listar("plantios"),
    criarPlantio: (item) => criar("plantios", item),
    editarPlantio: (id, alt) => editar("plantios", id, alt),
    excluirPlantio: (id) => excluir("plantios", id),
    // Colheitas
    listarColheitas: () => listar("colheitas"),
    criarColheita: (item) => criar("colheitas", item),
    editarColheita: (id, alt) => editar("colheitas", id, alt),
    excluirColheita: (id) => excluir("colheitas", id),
    // Backup
    exportarBackup,
    importarBackup
  };
})();
