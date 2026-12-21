# 🌾 Controle de Plantio e Colheita

Sistema web para controlar talhões, plantios, colheitas e os gastos e
ganhos da lavoura, com escolha de cultura e campos que se adaptam a cada
uma. Criado por **Félix Oliveira**.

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
- **Financeiro**: lançamentos de gasto/ganho por fase (Preparo da terra,
  Plantio, Adubação, Defesa/Tratos, Mão de obra, Colheita, Pós-colheita e
  Receita) e categoria dependente da fase, com descrição, valor em R$,
  sacas de 60 kg (nas culturas em sacas), data, safra e talhão. Painel
  financeiro com saldo, ganhos, gastos, gastos por fase e maiores gastos
  por categoria, com filtro por safra e talhão, histórico com
  editar/excluir e exportação em **planilha XLSX** (com aba de resumo) e
  em **PDF**.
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
│   ├── config.js     → configuração do banco (URL e chave do Supabase)
│   ├── culturas.js   → configuração das culturas (unidades, variedades, campos)
│   ├── financeiro.js → fases e categorias dos lançamentos financeiros
│   ├── api.js        → camada de acesso a dados (Supabase ou local temporário)
│   └── app.js        → lógica da interface (abas, formulários, painéis, exportações, backup)
├── supabase/
│   └── schema.sql    → script que cria as tabelas no banco (rodar uma vez)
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

## Banco de dados no Supabase (passo a passo)

O banco fica numa conta **da pessoa que vai usar o sistema** — quem entrega
o site não precisa criar conta nenhuma. O plano gratuito do Supabase é
suficiente para este sistema.

Enquanto o banco não é configurado, o sistema funciona em **modo local
temporário** (dados só naquele navegador, via localStorage). Ao preencher
o `js/config.js`, ele passa a gravar no banco automaticamente, sem mudar
mais nada no código.

### 1. Criar a conta e o projeto

1. Acesse <https://supabase.com> e clique em **Start your project**.
2. Crie a conta gratuita (dá para entrar com GitHub ou e-mail).
3. Clique em **New project**, escolha um nome (ex.: `controle-plantio`),
   crie uma senha forte para o banco (guarde essa senha) e escolha a
   região mais próxima (ex.: South America — São Paulo).
4. Aguarde o projeto ficar pronto (leva alguns minutos).

### 2. Criar as tabelas

1. No menu lateral do projeto, abra **SQL Editor** e clique em **New query**.
2. Abra o arquivo `supabase/schema.sql` deste projeto, copie **todo** o
   conteúdo, cole no editor e clique em **Run**.
3. Deve aparecer uma mensagem de sucesso. Isso cria as tabelas `talhoes`,
   `plantios`, `colheitas` e `lancamentos`, já com a segurança (RLS)
   configurada para uso pessoal, sem tela de login.

   > Já tinha o banco criado por uma versão anterior, sem a tabela
   > `lancamentos`? É só rodar o arquivo inteiro de novo: ele não apaga
   > os dados existentes, só cria o que estiver faltando.

### 3. Ligar o site ao banco

1. No Supabase, abra **Project Settings** (engrenagem) > **API**.
2. Copie a **Project URL** e a chave **anon public**.
3. Abra o arquivo `js/config.js` e preencha:

   ```js
   const SUPABASE_URL = "https://SEU-PROJETO.supabase.co";
   const SUPABASE_ANON_KEY = "cole-a-chave-anon-aqui";
   ```

4. Salve. A chave `anon` é pública por design e pode ficar no site e no
   GitHub. **Nunca** coloque a chave `service_role` no site: ela é secreta.

> Atenção: como não há tela de login, quem tiver o link do site consegue
> ver e alterar os dados. Não divulgue o link publicamente se os dados
> forem sensíveis. O `supabase/schema.sql` explica, em comentários, como
> restringir o acesso com login depois, se um dia precisar.

### 4. Publicar no GitHub Pages

1. Suba esta pasta para um repositório no GitHub (com o `js/config.js`
   já preenchido).
2. No repositório, abra **Settings > Pages**.
3. Em **Build and deployment**, escolha **Deploy from a branch**,
   selecione a branch principal (`main`) e a pasta **/ (root)** e salve.
4. Em alguns minutos o site fica no ar em
   `https://SEU-USUARIO.github.io/NOME-DO-REPOSITORIO/`.

### 5. Testar

Abra o link publicado, cadastre um talhão, um plantio, uma colheita e um
lançamento na aba **Financeiro**, depois baixe o backup na aba **Backup**. Se os registros continuarem lá
ao fechar e reabrir a página (inclusive em outro aparelho), o banco está
funcionando. O backup em JSON continua servindo como cópia de segurança.

## Créditos

Criado por **Félix Oliveira**.
