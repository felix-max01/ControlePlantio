/*
 * financeiro.js — Fases e categorias dos lançamentos financeiros
 * --------------------------------------------------------------
 * Baseado no exemplo "Controle do Café" do Félix: cada lançamento é um
 * gasto ou um ganho, ligado a uma FASE do ciclo da lavoura e a uma
 * CATEGORIA dentro dessa fase (a categoria depende da fase escolhida).
 *
 * A fase "Receita" é a dos ganhos (venda da produção); todas as outras
 * são fases de gasto. Algumas categorias se adaptam à cultura atual:
 * "Venda de café" vira "Venda de milho", "Venda de soja" etc., e termos
 * só do café (derriça, terreiro) são trocados nas outras culturas.
 */

// Fases de gasto e suas categorias (na ordem do ciclo da lavoura).
const FASES_GASTO = {
  "Preparo da terra": [
    "Análise de solo", "Calagem", "Gessagem", "Aração e gradagem",
    "Sulcamento", "Máquinas e combustível"
  ],
  "Plantio": [
    "Mudas", "Adubo de plantio", "Mão de obra do plantio", "Irrigação"
  ],
  "Adubação": [
    "Adubo químico", "Adubo orgânico", "Adubo foliar", "Aplicação"
  ],
  "Defesa/Tratos": [
    "Herbicida", "Fungicida", "Inseticida", "Aplicação"
  ],
  "Mão de obra": [
    "Diárias", "Salários e encargos", "Empreitada"
  ],
  "Colheita": [
    "Diárias de colheita", "Colhedora e derriça", "Combustível",
    "Sacaria e transporte"
  ],
  "Pós-colheita": [
    "Terreiro e secador", "Lenha e energia", "Beneficiamento", "Armazenagem"
  ]
};

// Nome da fase de receita (ganhos).
const FASE_RECEITA = "Receita";

// Categorias que mudam conforme a cultura (chave: texto padrão do café).
// Nas culturas não listadas aqui, vale o texto padrão.
const CATEGORIAS_POR_CULTURA = {
  "Colhedora e derriça": {
    padrao: "Colhedora e derriça",
    outras: "Colhedora / colheita mecanizada"
  },
  "Terreiro e secador": {
    padrao: "Terreiro e secador",
    outras: "Secagem"
  },
  "Sacaria e transporte": {
    padrao: "Sacaria e transporte",
    outras: "Transporte da produção"
  }
};

/*
 * Lista as fases disponíveis para o tipo de lançamento:
 * ganho só tem a fase "Receita"; gasto tem todas as outras.
 */
function fasesDoTipo(tipo) {
  return tipo === "ganho" ? [FASE_RECEITA] : Object.keys(FASES_GASTO);
}

/*
 * Lista as categorias de uma fase, já adaptadas à cultura atual.
 * Ex.: na fase Receita com a cultura Milho, a primeira categoria
 * é "Venda de milho".
 */
function categoriasDaFase(fase, culturaId, nomeCultura) {
  if (fase === FASE_RECEITA) {
    const nome = (nomeCultura || "produção").toLowerCase();
    return [`Venda de ${nome}`, "Outras receitas"];
  }
  const categorias = FASES_GASTO[fase] || ["Outros"];
  return categorias.map((categoria) => {
    const adaptacao = CATEGORIAS_POR_CULTURA[categoria];
    if (!adaptacao) return categoria;
    return culturaId === "cafe" ? adaptacao.padrao : adaptacao.outras;
  });
}

/*
 * Sugere a safra a partir da data, no padrão brasileiro de ano agrícola
 * (começa em julho): 21/12/2026 -> "2026/27"; 10/03/2027 -> "2026/27".
 */
function safraDaData(dataIso) {
  if (!dataIso) return "";
  const ano = Number(dataIso.slice(0, 4));
  const mes = Number(dataIso.slice(5, 7));
  const inicio = mes >= 7 ? ano : ano - 1;
  return `${inicio}/${String(inicio + 1).slice(2)}`;
}
