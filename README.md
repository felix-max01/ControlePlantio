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
- **Início (dashboard)**: ao entrar, saldo, ganhos e gastos, área
  plantada, total colhido e produtividade por hectare, com gráficos de
  ganhos × gastos por mês, gastos por fase, maiores gastos por categoria
  e produtividade por talhão.
- **Lançar**: tela própria para lançar gasto/ganho por fase (Preparo da
  terra, Plantio, Adubação, Defesa/Tratos, Mão de obra, Colheita,
  Pós-colheita e Receita) e categoria dependente da fase, com descrição,
  valor em R$, sacas de 60 kg (nas culturas em sacas), data, safra e talhão.
- **Relatórios**: lista de lançamentos com editar/excluir e os botões de
  exportar em **planilha XLSX** (com aba de resumo) e em **PDF**; filtros
  de safra e talhão no topo valem para Início, Relatórios e exportações.
- **Lavoura**: talhões, plantios e colheitas em sub-abas.
- **Backup**: só fazer/subir backup (baixar e restaurar o JSON).
- **Login multiusuário** (modo banco): cada pessoa cria sua conta com
  e-mail e senha na própria tela do sistema e só vê/edita os próprios
  dados — dá para entregar o mesmo link para várias pessoas, cada uma
  com seu controle separado. Tem criar conta, entrar, sair e
  "esqueci minha senha" (link de recuperação por e-mail). A tela de
  login tem fundo agro meio opaco, formulário estilo vidro
  (transparente com desfoque) e botão de olho para mostrar/esconder
  a senha.
- **Filtros** por cultura (seletor no topo) e por talhão nas listas.
- **Backup**: botão para baixar os dados da sua conta em JSON e botão para
  subir um backup e restaurar (com confirmação antes de substituir;
  restaura só na sua conta, sem mexer nos dados de outras pessoas).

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
│   ├── api.js        → camada de acesso a dados e login (Supabase ou local temporário)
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
temporário** (dados só naquele navegador, via localStorage, **sem
login**). Ao preencher o `js/config.js`, ele passa a gravar no banco e a
pedir login automaticamente, sem mudar mais nada no código.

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
   `plantios`, `colheitas` e `lancamentos`, com a coluna `dono_id` e a
   segurança (RLS) por usuário: cada pessoa logada só acessa os próprios
   registros.

   > Já tinha o banco criado por uma versão anterior (sem `lancamentos`
   > ou sem login)? É só rodar o arquivo inteiro de novo: ele não apaga
   > os dados existentes, só cria o que estiver faltando. Atenção:
   > registros antigos ficam sem dono e invisíveis até serem entregues a
   > um usuário — o fim do `schema.sql` traz o trechinho comentado para
   > fazer isso depois que a pessoa se cadastrar.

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

### 3.1. Ligar o login (Authentication)

1. No Supabase, abra **Authentication > Providers** e confirme que
   **Email** está ligado (é o padrão).
2. Em **Authentication > Providers > Email**, decida a confirmação de
   e-mail: para uso simples (entregar para poucas pessoas), **desative
   "Confirm email"** — assim a pessoa cria a conta no site e já entra na
   hora, sem depender de e-mail de confirmação. Se deixar ligado, ela
   precisa clicar no link enviado ao e-mail antes do primeiro acesso
   (o sistema avisa isso na tela).
3. Para o link de "esqueci minha senha" voltar para o site, em
   **Authentication > URL Configuration** coloque a URL pública do site
   (a do GitHub Pages) em **Site URL** e, se quiser, em **Redirect URLs**.

Pronto: o mesmo link pode ser entregue para várias pessoas. Cada uma
cria a própria conta na tela de login e enxerga só os dados dela.

### 4. Publicar no GitHub Pages

1. Suba esta pasta para um repositório no GitHub (com o `js/config.js`
   já preenchido).
2. No repositório, abra **Settings > Pages**.
3. Em **Build and deployment**, escolha **Deploy from a branch**,
   selecione a branch principal (`main`) e a pasta **/ (root)** e salve.
4. Em alguns minutos o site fica no ar em
   `https://SEU-USUARIO.github.io/NOME-DO-REPOSITORIO/`.

### 5. Testar

Abra o link publicado: deve aparecer a **tela de login**. Crie sua conta
(e-mail e senha), cadastre um talhão, um plantio, uma colheita e um
lançamento na aba **Financeiro**, depois baixe o backup na aba **Backup**.
Saia (botão **Sair** no topo) e crie uma segunda conta de teste: ela deve
abrir vazia, sem ver nada da primeira. Se os registros continuarem lá ao
fechar e reabrir a página (inclusive em outro aparelho, entrando com a
mesma conta), o banco e o login estão funcionando.

## Créditos

Criado por **Félix Oliveira**.
