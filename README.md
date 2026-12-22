# Nosso Controle Financeiro
Orçamento compartilhado por duas pessoas. HTML, CSS e JavaScript, sem etapa de build.

## Testar
Abra `index.html`. Sem configuração, o app roda em modo demonstração.

## Firebase
1. Em console.firebase.google.com, crie um projeto.
2. Authentication > Método de login > ative E-mail/senha.
3. Firestore Database > Criar banco (modo produção, região southamerica-east1).
4. Na aba Regras, cole o conteúdo de `firestore.rules` e publique.
5. Configurações do projeto > Seus apps > Web. Copie os dados para `firebase-config.js`.
6. Authentication > Configurações > Domínios autorizados: adicione `SEU_USUARIO.github.io`.

## GitHub
1. Crie a conta em github.com.
2. New repository > nome `nosso-controle-financeiro` > Public > Create.
3. Clique em "uploading an existing file", arraste os arquivos desta pasta e clique em Commit changes.
4. Settings > Pages > Deploy from a branch > main, /(root) > Save.
5. Acesse https://SEU_USUARIO.github.io/nosso-controle-financeiro/

## Dados
- users/{uid}: name, familyId
- families/{id}: members, names
- families/{id}/transactions/{id}: desc, value (número), type (in/out), uid, date (AAAA-MM-DD)
