# 🌾 Controle de Plantio e Colheita

Sistema web para controlar talhões, plantios e colheitas, com escolha de
cultura e campos que se adaptam a cada uma. Feito por **Félix & Sexta-feira**.

## O que o sistema faz

- **Escolha da cultura**: Café, Milho, Soja, Feijão, Cana-de-açúcar, Banana,
  Laranja, Mandioca ou outra cultura personalizada.
- **Campos dinâmicos por cultura**: unidades certas (sacas de 60 kg no café,
  soja, milho e feijão; toneladas na cana e na mandioca; caixas na laranja;
  caixas/dúzias na banana), variedades sugeridas (Arábica/Conilon no café),
  umidade, ATR da cana etc.
- **Talhões**: cadastro com nome e área em hectares.
- **Plantios e colheitas**: registro com data, talhão, área/quantidade,
  edição e exclusão com confirmação.
- **Painel**: área plantada, total colhido e produtividade por hectare,
  no geral e por talhão.
- **Filtros** por cultura (seletor no topo) e por talhão nas listas.
- **Backup**: botão para baixar todos os dados em JSON e botão para subir
  um backup e restaurar (com confirmação antes de substituir).

## Estrutura dos arquivos

```
controle-plantio/
├── index.html        → página principal (estrutura da tela)
├── css/
│   └── style.css     → estilos e responsividade
├── js/
│   ├── culturas.js   → configuração das culturas (unidades, variedades, campos)
│   ├── api.js        → camada de acesso a dados (ver "Banco de dados" abaixo)
│   └── app.js        → lógica da interface (abas, formulários, painel, backup)
└── README.md         → este arquivo
```

Todo o código está comentado em português, seção por seção.

## Como rodar localmente

Não precisa instalar nada. Duas opções:

1. **Abrir direto**: clique duas vezes no `index.html` para abrir no navegador.
2. **Servidor local** (recomendado): na pasta do projeto, rode

   ```bash
   python3 -m http.server 8000
   ```

   e acesse <http://localhost:8000> no navegador.

Para publicar no GitHub Pages, basta subir esta pasta para um repositório e
ativar o Pages na branch principal — o `index.html` na raiz é a página inicial.

## Banco de dados (próximos passos)

Hoje os dados ficam num **adaptador local temporário** dentro de `js/api.js`
(localStorage do navegador), apenas para o sistema funcionar enquanto o banco
não é configurado. **Não é a solução definitiva.**

A interface de funções já está pronta e assíncrona
(`listarTalhoes`, `criarPlantio`, `editarColheita`, `exportarBackup` etc.),
então a troca pelo banco não exige mexer no restante do sistema.

Plano para conectar a um banco em servidor gratuito:

1. Criar conta num serviço gratuito com banco de dados, como **Supabase**
   (Postgres) ou **Firebase** (Firestore).
2. Criar as tabelas/coleções `talhoes`, `plantios` e `colheitas` com os
   campos descritos no topo de `js/api.js`.
3. Reescrever o corpo das funções de `js/api.js` usando `fetch()` (ou o SDK
   do serviço) no lugar do adaptador local — mantendo os mesmos nomes e
   formatos de retorno.
4. Configurar as chaves de acesso do serviço (nunca subir chaves secretas
   para o GitHub; usar apenas a chave pública com regras de acesso).
5. Testar cadastro, edição, exclusão e o backup de ponta a ponta.

O backup em JSON continua funcionando do mesmo jeito, como cópia de
segurança dos dados do banco.

## Créditos

Feito por **Félix & Sexta-feira**.
