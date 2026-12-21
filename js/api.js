/*
 * api.js — Camada de acesso a dados
 * ---------------------------------
 * Dois modos de funcionamento, com a MESMA interface de funções:
 *
 *  1. Supabase (definitivo): se js/config.js estiver preenchido com a URL
 *     e a chave anon do projeto, os dados ficam no banco PostgreSQL do
 *     Supabase (tabelas criadas por supabase/schema.sql) e o sistema pede
 *     LOGIN (e-mail e senha, Supabase Auth): cada usuário só vê e edita
 *     os próprios registros (coluna dono_id + RLS no banco).
 *  2. Local temporário (fallback): se o config estiver vazio, os dados
 *     ficam no localStorage deste navegador, só para testar o sistema,
 *     SEM login. Nesse modo, cada aparelho tem seus próprios dados.
 *
 * O restante do sistema (app.js) não sabe qual modo está ativo: ele só
 * chama as funções abaixo, todas assíncronas (async).
 *
 * Estrutura dos dados (formato usado na tela, em camelCase):
 *  - talhoes:  { id, nome, areaHa, observacoes, criadoEm }
 *  - plantios: { id, cultura, culturaNome, talhaoId, variedade, data,
 *                areaHa, quantidadePlantada, unidadePlantio, extras,
 *                observacoes, criadoEm }
 *  - colheitas:{ id, cultura, culturaNome, talhaoId, plantioId, data,
 *                quantidade, unidade, extras, observacoes, criadoEm }
 *  - lancamentos:{ id, cultura, culturaNome, tipo ('gasto'|'ganho'), fase,
 *                categoria, descricao, valor, sacas, data, safra,
 *                talhaoId (null = geral), criadoEm }
 * No banco os nomes são snake_case (area_ha, talhao_id...); as funções
 * paraBanco()/doBanco() abaixo fazem a tradução nos dois sentidos.
 */

const Api = (() => {
  /* ================= Configuração do Supabase ================= */

  // Só usa o banco se o config estiver preenchido de verdade
  // (URL começando com http e chave com tamanho plausível).
  const configPreenchido =
    typeof SUPABASE_URL === "string" && SUPABASE_URL.startsWith("http") &&
    typeof SUPABASE_ANON_KEY === "string" && SUPABASE_ANON_KEY.length > 20;

  // A biblioteca do Supabase é carregada por CDN no index.html e fica
  // disponível como window.supabase. Se ela não carregar (sem internet,
  // por exemplo), cai para o modo local em vez de quebrar a tela.
  const supabase =
    configPreenchido && window.supabase
      ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
      : null;

  const usandoBanco = supabase !== null;
  if (configPreenchido && !supabase) {
    console.warn("Supabase configurado, mas a biblioteca não carregou. " +
                 "Usando dados locais temporários.");
  }

  /* ================= Login (Supabase Auth) ================= */
  // Só existe no modo banco. No modo local, não há login nem usuário.

  // Usuário logado agora (ou null). Lê a sessão guardada no navegador.
  async function obterUsuario() {
    if (!usandoBanco) return null;
    const { data } = await supabase.auth.getSession();
    return data.session ? data.session.user : null;
  }

  // Garante que há alguém logado antes de mexer nos dados do banco.
  async function exigirUsuario() {
    const usuario = await obterUsuario();
    if (!usuario) {
      throw new Error("Faça login para acessar seus dados.");
    }
    return usuario;
  }

  // Avisa a tela quando o login muda (entrou, saiu, sessão restaurada).
  function aoMudarAutenticacao(ouvinte) {
    if (!usandoBanco) return;
    supabase.auth.onAuthStateChange((_evento, sessao) => {
      ouvinte(sessao ? sessao.user : null);
    });
  }

  // Traduz os erros mais comuns do Auth para mensagens claras em pt-BR.
  function erroAutenticacao(error, acaoPadrao) {
    const msg = (error && error.message) || "";
    if (/invalid login credentials/i.test(msg)) {
      return new Error("E-mail ou senha incorretos. Confira e tente de novo.");
    }
    if (/email not confirmed/i.test(msg)) {
      return new Error("Confirme seu e-mail pelo link que enviamos antes de entrar.");
    }
    if (/already registered|already exists/i.test(msg)) {
      return new Error('Este e-mail já tem conta. Use "Entrar" (ou "Esqueci minha senha").');
    }
    if (/password should be at least/i.test(msg)) {
      return new Error("A senha precisa ter pelo menos 6 caracteres.");
    }
    if (/rate limit|too many/i.test(msg)) {
      return new Error("Muitas tentativas seguidas. Espere um pouco e tente de novo.");
    }
    console.error("Erro de autenticação:", error);
    return new Error(acaoPadrao);
  }

  // Entrar com e-mail e senha já cadastrados.
  async function entrar(email, senha) {
    const { data, error } = await supabase.auth.signInWithPassword(
      { email: email.trim(), password: senha });
    if (error) throw erroAutenticacao(error, "Não foi possível entrar. Verifique a conexão.");
    return data.user;
  }

  // Criar conta nova. Se o projeto exigir confirmação de e-mail, a sessão
  // não vem de imediato: devolve precisaConfirmarEmail=true para a tela avisar.
  async function cadastrar(email, senha) {
    const { data, error } = await supabase.auth.signUp(
      { email: email.trim(), password: senha });
    if (error) throw erroAutenticacao(error, "Não foi possível criar a conta. Verifique a conexão.");
    return { usuario: data.user, precisaConfirmarEmail: !data.session };
  }

  // Enviar e-mail de recuperação de senha (link volta para esta página,
  // onde a tela pede a nova senha — ver app.js).
  async function recuperarSenha(email) {
    const opcoes = {};
    if (location.protocol.startsWith("http")) {
      opcoes.redirectTo = location.origin + location.pathname;
    }
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), opcoes);
    if (error) throw erroAutenticacao(error, "Não foi possível enviar o e-mail de recuperação.");
  }

  // Definir a nova senha (usado ao voltar pelo link de recuperação).
  async function definirNovaSenha(novaSenha) {
    const { error } = await supabase.auth.updateUser({ password: novaSenha });
    if (error) throw erroAutenticacao(error, "Não foi possível trocar a senha.");
  }

  // Sair da conta neste aparelho.
  async function sair() {
    if (!usandoBanco) return;
    await supabase.auth.signOut();
  }

  /* ================= Tradução tela <-> banco ================= */

  // Mapa de campos por tabela: nome na tela -> nome no banco.
  const CAMPOS = {
    talhoes: {
      id: "id", nome: "nome", areaHa: "area_ha",
      observacoes: "observacoes", criadoEm: "criado_em"
    },
    plantios: {
      id: "id", cultura: "cultura", culturaNome: "cultura_nome",
      talhaoId: "talhao_id", variedade: "variedade", data: "data",
      areaHa: "area_ha", quantidadePlantada: "quantidade_plantada",
      unidadePlantio: "unidade_plantio", extras: "extras",
      observacoes: "observacoes", criadoEm: "criado_em"
    },
    colheitas: {
      id: "id", cultura: "cultura", culturaNome: "cultura_nome",
      talhaoId: "talhao_id", plantioId: "plantio_id", data: "data",
      quantidade: "quantidade", unidade: "unidade", extras: "extras",
      observacoes: "observacoes", criadoEm: "criado_em"
    },
    lancamentos: {
      id: "id", cultura: "cultura", culturaNome: "cultura_nome",
      tipo: "tipo", fase: "fase", categoria: "categoria",
      descricao: "descricao", valor: "valor", sacas: "sacas",
      data: "data", safra: "safra", talhaoId: "talhao_id",
      criadoEm: "criado_em"
    }
  };

  // Converte um registro da tela para o formato do banco.
  // Campos desconhecidos são ignorados; "criadoEm" nunca é enviado
  // (quem preenche é o banco, com o horário do servidor).
  function paraBanco(colecao, item) {
    const linha = {};
    for (const [campoTela, campoBanco] of Object.entries(CAMPOS[colecao])) {
      if (campoTela === "criadoEm") continue;
      if (item[campoTela] !== undefined) linha[campoBanco] = item[campoTela];
    }
    // Relações vazias viram null (o banco não aceita "" como chave).
    if (linha.talhao_id === "") linha.talhao_id = null;
    if (linha.plantio_id === "") linha.plantio_id = null;
    return linha;
  }

  // Converte uma linha do banco para o formato da tela.
  function doBanco(colecao, linha) {
    const item = {};
    for (const [campoTela, campoBanco] of Object.entries(CAMPOS[colecao])) {
      if (linha[campoBanco] !== undefined) item[campoTela] = linha[campoBanco];
    }
    // Números podem voltar como texto do Postgres; normaliza os principais.
    for (const campo of ["areaHa", "quantidadePlantada", "quantidade", "valor", "sacas"]) {
      if (item[campo] !== undefined && item[campo] !== null) {
        item[campo] = Number(item[campo]);
      }
    }
    if (!item.extras) item.extras = {};
    return item;
  }

  // Transforma erro do Supabase em erro comum, com mensagem legível.
  function lancarErro(error, acao) {
    console.error(`Erro ao ${acao}:`, error);
    throw new Error(`Não foi possível ${acao}. Verifique a conexão e a ` +
                    `configuração do Supabase (js/config.js).`);
  }

  /* ================= Adaptador local TEMPORÁRIO (fallback) ================= */
  // Usado apenas enquanto js/config.js não é preenchido.

  const CHAVE_LOCAL = "controle-plantio-dados-v1";

  function lerLocal() {
    try {
      const bruto = localStorage.getItem(CHAVE_LOCAL);
      if (bruto) {
        const dados = JSON.parse(bruto);
        // Dados salvos por versões antigas podem não ter "lancamentos".
        return {
          talhoes: dados.talhoes || [],
          plantios: dados.plantios || [],
          colheitas: dados.colheitas || [],
          lancamentos: dados.lancamentos || []
        };
      }
    } catch (e) { /* se der erro, começa vazio */ }
    return { talhoes: [], plantios: [], colheitas: [], lancamentos: [] };
  }

  function salvarLocal(dados) {
    localStorage.setItem(CHAVE_LOCAL, JSON.stringify(dados));
  }

  // Gera um id único simples (no banco, quem gera é o servidor).
  function novoId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  /* ================= CRUD genérico ================= */

  async function listar(colecao) {
    if (!usandoBanco) return lerLocal()[colecao] || [];
    const usuario = await exigirUsuario();
    const { data, error } = await supabase
      .from(colecao)
      .select("*")
      .eq("dono_id", usuario.id) // só os registros de quem está logado
      .order("criado_em", { ascending: true });
    if (error) lancarErro(error, "carregar os dados");
    return data.map((linha) => doBanco(colecao, linha));
  }

  async function criar(colecao, item) {
    if (!usandoBanco) {
      const dados = lerLocal();
      const novo = { ...item, id: novoId(), criadoEm: new Date().toISOString() };
      dados[colecao].push(novo);
      salvarLocal(dados);
      return novo;
    }
    const usuario = await exigirUsuario();
    const { data, error } = await supabase
      .from(colecao)
      .insert({ ...paraBanco(colecao, item), dono_id: usuario.id })
      .select()
      .single();
    if (error) lancarErro(error, "salvar o registro");
    return doBanco(colecao, data);
  }

  async function editar(colecao, id, alteracoes) {
    if (!usandoBanco) {
      const dados = lerLocal();
      const indice = dados[colecao].findIndex((i) => i.id === id);
      if (indice === -1) throw new Error("Registro não encontrado.");
      dados[colecao][indice] = { ...dados[colecao][indice], ...alteracoes };
      salvarLocal(dados);
      return dados[colecao][indice];
    }
    const usuario = await exigirUsuario();
    const { data, error } = await supabase
      .from(colecao)
      .update(paraBanco(colecao, alteracoes))
      .eq("id", id)
      .eq("dono_id", usuario.id)
      .select()
      .single();
    if (error) lancarErro(error, "editar o registro");
    return doBanco(colecao, data);
  }

  async function excluir(colecao, id) {
    if (!usandoBanco) {
      const dados = lerLocal();
      dados[colecao] = dados[colecao].filter((i) => i.id !== id);
      salvarLocal(dados);
      return;
    }
    const usuario = await exigirUsuario();
    const { error } = await supabase.from(colecao).delete()
      .eq("id", id).eq("dono_id", usuario.id);
    if (error) lancarErro(error, "excluir o registro");
  }

  /* ================= Backup: exportar e importar ================= */

  // Monta o objeto de backup com todos os dados e a data da exportação.
  // Funciona igual nos dois modos (banco ou local).
  async function exportarBackup() {
    const [talhoes, plantios, colheitas] = await Promise.all([
      listar("talhoes"), listar("plantios"), listar("colheitas")
    ]);
    // Se a tabela de lançamentos ainda não foi criada no Supabase,
    // o backup dos demais dados continua funcionando.
    let lancamentos = [];
    try {
      lancamentos = await listar("lancamentos");
    } catch (e) {
      console.warn("Backup sem lançamentos (tabela lancamentos indisponível).", e);
    }
    const usuario = usandoBanco ? await obterUsuario() : null;
    return {
      sistema: "Controle de Plantio e Colheita",
      versao: 3,
      // De quem são estes dados (no modo banco, só os do usuário logado).
      exportadoPor: usuario ? usuario.email : null,
      exportadoEm: new Date().toISOString(),
      talhoes, plantios, colheitas, lancamentos
    };
  }

  // Restaura um backup, substituindo todos os dados atuais.
  // Valida o formato antes de gravar para não apagar nada por engano.
  async function importarBackup(backup) {
    if (!backup || !Array.isArray(backup.talhoes) ||
        !Array.isArray(backup.plantios) || !Array.isArray(backup.colheitas)) {
      throw new Error("Arquivo de backup inválido.");
    }
    // Backups antigos (versão 1) não tinham lançamentos financeiros.
    if (!Array.isArray(backup.lancamentos)) backup.lancamentos = [];

    if (!usandoBanco) {
      salvarLocal({
        talhoes: backup.talhoes,
        plantios: backup.plantios,
        colheitas: backup.colheitas,
        lancamentos: backup.lancamentos
      });
    } else {
      const usuario = await exigirUsuario();
      // No banco: apaga só os registros DO USUÁRIO LOGADO (na ordem das
      // relações) e reinsere o backup como dele. Os ids são gerados de
      // novo (com as ligações remapeadas) para a restauração nunca
      // colidir com registros de outro usuário nem trazer dono alheio.
      for (const colecao of ["lancamentos", "colheitas", "plantios", "talhoes"]) {
        const { error } = await supabase
          .from(colecao).delete().eq("dono_id", usuario.id);
        if (error) lancarErro(error, "limpar os dados para restaurar o backup");
      }

      const novoIdBanco = () =>
        (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : novoId();
      const mapaTalhoes = new Map(backup.talhoes.map((t) => [t.id, novoIdBanco()]));
      const mapaPlantios = new Map(backup.plantios.map((p) => [p.id, novoIdBanco()]));

      // Ligações para registros que não estão no backup viram null,
      // para o banco não recusar a restauração.
      const preparar = (colecao, itens) => itens.map((item) => {
        const copia = { ...item };
        delete copia.donoId; // o dono passa a ser quem está restaurando
        if (colecao === "talhoes") copia.id = mapaTalhoes.get(item.id);
        if (colecao === "plantios") copia.id = mapaPlantios.get(item.id);
        if (colecao === "colheitas" || colecao === "lancamentos") copia.id = novoIdBanco();
        copia.talhaoId = mapaTalhoes.get(item.talhaoId) || null;
        if ("plantioId" in copia) copia.plantioId = mapaPlantios.get(item.plantioId) || null;
        return { ...paraBanco(colecao, copia), dono_id: usuario.id };
      });

      for (const colecao of ["talhoes", "plantios", "colheitas", "lancamentos"]) {
        const linhas = preparar(colecao, backup[colecao]);
        if (!linhas.length) continue;
        const { error } = await supabase.from(colecao).insert(linhas);
        if (error) lancarErro(error, "restaurar o backup");
      }
    }

    return {
      talhoes: backup.talhoes.length,
      plantios: backup.plantios.length,
      colheitas: backup.colheitas.length,
      lancamentos: backup.lancamentos.length
    };
  }

  /* ================= Interface pública ================= */
  return {
    // true quando os dados estão no Supabase (com login); false no modo
    // local temporário (sem login, dados só neste navegador).
    usandoBanco,
    // Login (só no modo banco; no modo local obterUsuario devolve null)
    obterUsuario,
    aoMudarAutenticacao,
    entrar,
    cadastrar,
    recuperarSenha,
    definirNovaSenha,
    sair,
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
    // Lançamentos financeiros (gastos e ganhos)
    listarLancamentos: () => listar("lancamentos"),
    criarLancamento: (item) => criar("lancamentos", item),
    editarLancamento: (id, alt) => editar("lancamentos", id, alt),
    excluirLancamento: (id) => excluir("lancamentos", id),
    // Backup
    exportarBackup,
    importarBackup
  };
})();
