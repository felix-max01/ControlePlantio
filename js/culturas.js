/*
 * culturas.js — Configuração das culturas
 * ---------------------------------------
 * Cada cultura define:
 *  - nome exibido na tela;
 *  - unidade de colheita (sacas, toneladas, caixas, dúzias...);
 *  - variedades sugeridas (opcional);
 *  - campos extras que aparecem nos formulários (ex.: umidade no café, ATR na cana).
 *
 * Para adicionar uma cultura nova, basta copiar um bloco abaixo e ajustar.
 * O restante do sistema (formulários, painel, produtividade) se adapta sozinho.
 */

const CULTURAS = {
  cafe: {
    nome: "Café",
    icone: "☕",
    unidadeColheita: "sacas de 60 kg",
    unidadeCurta: "sacas",
    variedades: ["Arábica", "Conilon (Robusta)", "Outra"],
    // Campos extras da colheita específicos do café
    camposColheita: [
      { id: "umidade", rotulo: "Umidade (%)", tipo: "number", passo: "0.1", placeholder: "Ex.: 11,5" },
      { id: "tipoColheita", rotulo: "Tipo de colheita", tipo: "select", opcoes: ["Manual", "Mecanizada", "Semimecanizada"] }
    ],
    camposPlantio: [
      { id: "espacamento", rotulo: "Espaçamento (m)", tipo: "text", placeholder: "Ex.: 3,5 x 0,7" }
    ]
  },

  milho: {
    nome: "Milho",
    icone: "🌽",
    unidadeColheita: "sacas de 60 kg",
    unidadeCurta: "sacas",
    variedades: ["Híbrido", "Variedade comum", "Milho pipoca", "Outra"],
    camposColheita: [
      { id: "umidade", rotulo: "Umidade (%)", tipo: "number", passo: "0.1", placeholder: "Ex.: 14" }
    ],
    camposPlantio: [
      { id: "espacamento", rotulo: "Espaçamento entre linhas (cm)", tipo: "number", placeholder: "Ex.: 50" }
    ]
  },

  soja: {
    nome: "Soja",
    icone: "🫘",
    unidadeColheita: "sacas de 60 kg",
    unidadeCurta: "sacas",
    variedades: ["Convencional", "Transgênica (RR)", "Intacta", "Outra"],
    camposColheita: [
      { id: "umidade", rotulo: "Umidade (%)", tipo: "number", passo: "0.1", placeholder: "Ex.: 13" }
    ],
    camposPlantio: []
  },

  feijao: {
    nome: "Feijão",
    icone: "🍲",
    unidadeColheita: "sacas de 60 kg",
    unidadeCurta: "sacas",
    variedades: ["Carioca", "Preto", "Fradinho", "Outra"],
    camposColheita: [
      { id: "umidade", rotulo: "Umidade (%)", tipo: "number", passo: "0.1", placeholder: "Ex.: 13" }
    ],
    camposPlantio: []
  },

  cana: {
    nome: "Cana-de-açúcar",
    icone: "🎋",
    unidadeColheita: "toneladas",
    unidadeCurta: "t",
    variedades: ["RB867515", "CTC4", "SP81-3250", "Outra"],
    camposColheita: [
      { id: "atr", rotulo: "ATR (kg/t)", tipo: "number", passo: "0.1", placeholder: "Ex.: 135" },
      { id: "corte", rotulo: "Número do corte", tipo: "number", placeholder: "Ex.: 1 (cana planta)" }
    ],
    camposPlantio: []
  },

  banana: {
    nome: "Banana",
    icone: "🍌",
    unidadeColheita: "caixas",
    unidadeCurta: "caixas",
    variedades: ["Prata", "Nanica (Caturra)", "Maçã", "Terra", "Outra"],
    camposColheita: [
      { id: "duzias", rotulo: "Dúzias (opcional)", tipo: "number", placeholder: "Ex.: 120" }
    ],
    camposPlantio: [
      { id: "espacamento", rotulo: "Espaçamento (m)", tipo: "text", placeholder: "Ex.: 3 x 2" }
    ]
  },

  laranja: {
    nome: "Laranja",
    icone: "🍊",
    unidadeColheita: "caixas de 40,8 kg",
    unidadeCurta: "caixas",
    variedades: ["Pera", "Valência", "Bahia", "Lima", "Outra"],
    camposColheita: [
      { id: "rendimento", rotulo: "Rendimento (caixas/t de suco)", tipo: "number", passo: "0.1", placeholder: "Opcional" }
    ],
    camposPlantio: [
      { id: "espacamento", rotulo: "Espaçamento (m)", tipo: "text", placeholder: "Ex.: 6 x 4" }
    ]
  },

  mandioca: {
    nome: "Mandioca",
    icone: "🍠",
    unidadeColheita: "toneladas",
    unidadeCurta: "t",
    variedades: ["BRS Kiriris", "BRS Formosa", "Comum", "Outra"],
    camposColheita: [
      { id: "amido", rotulo: "Teor de amido (%)", tipo: "number", passo: "0.1", placeholder: "Opcional" }
    ],
    camposPlantio: []
  },

  outra: {
    nome: "Outra cultura",
    icone: "🌱",
    unidadeColheita: "unidades",
    unidadeCurta: "un.",
    variedades: [],
    camposColheita: [],
    camposPlantio: []
  }
};

/*
 * Retorna a configuração de uma cultura pelo seu id.
 * Se o id não existir, devolve a configuração de "outra".
 */
function obterCultura(id) {
  return CULTURAS[id] || CULTURAS.outra;
}
