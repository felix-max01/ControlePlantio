/*
 * config.js — Configuração do banco de dados (Supabase)
 * ------------------------------------------------------
 * Preencha com os dados do projeto da pessoa que vai usar o sistema
 * (a conta do Supabase deve ser dela, não de quem entregou o site).
 *
 * Onde encontrar, no painel do Supabase:
 *   Project Settings (engrenagem) > API
 *     - "Project URL"      -> cole em SUPABASE_URL
 *     - chave "anon public" -> cole em SUPABASE_ANON_KEY
 *
 * Exemplo de como fica preenchido:
 *   const SUPABASE_URL = "https://abcdefghijklm.supabase.co";
 *   const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...";
 *
 * A chave "anon" é pública por design e pode ficar no site/GitHub.
 * NUNCA coloque aqui a chave "service_role": ela é secreta e dá acesso total.
 *
 * Enquanto os dois campos estiverem vazios, o sistema usa o adaptador
 * local temporário (dados só neste navegador, sem login). Ao preencher,
 * ele passa a gravar no banco do Supabase e a pedir login (e-mail e
 * senha): cada usuário só vê os próprios dados.
 */

// Preencha com os dados do projeto da pessoa:
const SUPABASE_URL = "https://pxniwngrxcrrgjxepyrf.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_BhAxhXWzOOvCYxQVVSE60w_c21g2pcp";
