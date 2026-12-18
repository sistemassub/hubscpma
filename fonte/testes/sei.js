// Teste da aba Processos SEI com Supabase simulado.
// Uso: XLSX_JS=/caminho/xlsx.full.min.js node sei.js /caminho/index.html /pasta/das/fotos
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const path = require('path'), fs = require('fs');
const OUT = process.argv[2], SHOTS = process.argv[3], XLSX_JS = process.env.XLSX_JS;
const XLSX = require(XLSX_JS);
const users = [{ nome_usuario: 'ana.souza', nome_completo: 'Ana Clara Souza', unidade: 'SCPMA', nivel_acesso: 'admin', senha_criada: true, pode_aprovar_ferias: false }];
const hoje = new Date(), iso = d => d.toISOString().slice(0, 10), mais = n => { const d = new Date(hoje); d.setDate(d.getDate() + n); return iso(d); };
let seq = 10;
const proc = [
  { id: 1, unidade: 'SMA', numero: '202600004018824', entrada: mais(-30), assunto: 'Solicitação de autorização para participação em congresso', interessado: 'SMA', prioridade: 'Alta', prazo: mais(-2), prazo_obs: '', saida: null, atribuido: 'Fernanda', status: 'Atividade', acompanhamento: 'Daiany', atualizado_por: null, criado_por: 'ana.souza' },
  { id: 2, unidade: 'SMA', numero: '202117604002262', entrada: mais(-300), assunto: 'Formulário de submissão de proposta - Fundo Protege', interessado: 'SDR', prioridade: 'Baixa', prazo: null, prazo_obs: '', saida: mais(-200), atribuido: '', status: 'Concluído', acompanhamento: 'Fundo Protege', atualizado_por: null, criado_por: 'ana.souza' },
  { id: 4, unidade: 'SUPLAN', lista: 'Recebidos', numero: '202600004093931', entrada: mais(-12), assunto: 'Contribuições para a Revista Planejamento e Futuro', interessado: 'CONSEPLAN', o_que_fazer: 'Aguardar análise da GEPLAN', observacao: 'Prazo interno 15/12', atribuido: 'GEPLAN · Ana', saida: null, bloco: 'Diversos 2026', status: 'Pendente', prioridade: '', prazo: null, prazo_obs: '', acompanhamento: '', criado_por: 'ana.souza' },
  { id: 5, unidade: 'SUPLAN', lista: 'Recebidos', numero: '202600004100752', entrada: mais(-20), assunto: 'Resultado do Prêmio Compliance', interessado: 'CGE', o_que_fazer: 'Encaminhado e-mail', observacao: '', atribuido: 'SUPLAN · Simone', saida: mais(-18), bloco: 'Compliance', status: 'Concluído', prioridade: '', prazo: null, prazo_obs: '', acompanhamento: '', criado_por: 'ana.souza' },
  { id: 6, unidade: 'SUPLAN', lista: 'Emitidos', numero: '202600004080233', entrada: mais(-40), assunto: 'Disposição de servidor', interessado: 'SUPLAN', o_que_fazer: 'Deixar o processo aguardando', observacao: '', atribuido: 'SUPLAN · Vagner', saida: null, bloco: 'Solicitações de Disposições', status: 'Pendente', prioridade: '', prazo: null, prazo_obs: '', acompanhamento: '', criado_por: 'ana.souza', sei_url: 'https://sei.go.gov.br/sei/controlador.php?acao=procedimento_trabalhar&id_procedimento=1' },
  { id: 3, unidade: 'SMA', numero: '202300005000111', entrada: mais(-10), assunto: 'Relatório mensal de acompanhamento', interessado: 'SEDS', prioridade: 'Média', prazo: null, prazo_obs: 'MENSAL', saida: null, atribuido: 'Nancy', status: 'Monitorar', acompanhamento: '', atualizado_por: null, criado_por: 'ana.souza' },
];
const writes = [];
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'] }); const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/ERR_|Failed to load|WebSocket|net::/.test(m.text())) errors.push('console: ' + m.text()); });
  page.on('dialog', d => d.accept());
  await page.context().route(/cdnjs\.cloudflare\.com\/ajax\/libs\/xlsx\//, r => r.fulfill({ contentType: 'application/javascript', headers: { 'access-control-allow-origin': '*' }, body: fs.readFileSync(XLSX_JS) }));
  await page.route(/supabase\.co/, async route => {
    const req = route.request(), u = new URL(req.url()), p = u.pathname, m = req.method();
    const json = (b, s = 200) => route.fulfill({ status: s, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(b) });
    if (m === 'OPTIONS') return route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });
    const sess = { access_token: 'x', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: 'r', user: { id: '11111111-1111-1111-1111-111111111111', aud: 'authenticated', role: 'authenticated', email: 'ana.souza@scpma.local' } };
    if (p.startsWith('/auth/v1/token')) return json(sess);
    if (p.startsWith('/auth/v1/user')) return json(sess.user);
    if (p === '/rest/v1/rpc/agenda_login_status') return json([{ existe: true, senha_criada: true }]);
    if (p === '/rest/v1/rpc/agenda_sei_acesso') return json(process.env.SEI_LEITOR ? { ver: ['GEMONIT', 'SMA', 'GAPPP'], editar: [] } : { ver: ['SUPLAN', 'GEPLAN', 'GPMLP', 'SMA', 'GAPPP', 'GEMONIT'], editar: ['SMA', 'GAPPP', 'GEMONIT', 'SUPLAN', 'GEPLAN', 'GPMLP'] });
    if (p.startsWith('/rest/v1/rpc/')) return json([]);
    const table = p.replace('/rest/v1/', '');
    if (table === 'usuarios_autorizados') return json(users);
    if (table === 'processos_sei') {
      const body = req.postData() ? JSON.parse(req.postData()) : null, idq = +(u.searchParams.get('id') || '').replace('eq.', '');
      if (m === 'GET') return json(proc.slice().sort((a, b) => a.id - b.id));
      writes.push([m, u.search, body]);
      if (m === 'POST') { (Array.isArray(body) ? body : [body]).forEach(r => { const ex = u.searchParams.get('on_conflict') && proc.find(x => x.unidade === r.unidade && (x.lista || '') === (r.lista || '') && x.numero === r.numero); if (ex) Object.assign(ex, r); else proc.push({ id: seq++, ...r }); }); return json([], 201); }
      if (m === 'PATCH') { Object.assign(proc.find(x => x.id === idq), body, { atualizado_por: 'ana.souza', atualizado_em: new Date().toISOString() }); return json([]); }
      if (m === 'DELETE') { proc.splice(proc.findIndex(x => x.id === idq), 1); return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*' } }); }
    }
    return json(m === 'GET' ? [] : [], m === 'GET' ? 200 : 201);
  });
  const shot = n => page.screenshot({ path: path.join(SHOTS, n + '.png') });
  const texto = () => page.locator('main').innerText().catch(() => page.locator('body').innerText());
  await page.goto('file://' + OUT); await page.waitForTimeout(2000);
  await page.fill('input[placeholder="nome.sobrenome"]', 'ana.souza'); await page.fill('input[placeholder="••••••••"]', 'senha123');
  await page.locator('button').filter({ hasText: /^Entrar$/ }).click(); await page.waitForTimeout(1500);
  const menu = await page.locator('aside').first().innerText();
  console.log('menu tem Processos SEI:', menu.includes('Processos SEI'));
  await page.locator('aside').first().hover(); await page.getByText('Processos SEI', { exact: true }).first().click(); await page.mouse.move(900, 400); await page.waitForTimeout(600);
  let t = await page.locator('body').innerText();
  console.log('resumo:', /SMA · 1 processo aberto · 1 em monitoramento/.test(t), '| abas:', ['SMA', 'GAPPP', 'GEMONIT'].every(x => t.includes(x)), '| SUPLAN visível:', /SUPLAN\s*\d/.test(t), '| ordem SMA primeiro:', t.indexOf('GEMONIT') < t.indexOf('GPMLP') || !t.includes('GPMLP'));
  console.log('padrão esconde concluídos:', !t.includes('Fundo Protege - ') && !t.includes('Formulário de submissão') && t.includes('1 concluídos ocultos'));
  console.log('prazo MENSAL aparece:', t.includes('MENSAL'));
  await shot('sei-01-lista');
  if (process.env.SEI_LEITOR) { // quem só visualiza: sem botões de edição
    const tl = await page.locator('body').innerText();
    console.log('leitor: aviso "Somente visualização":', tl.includes('Somente visualização'), '| sem Novo processo/Importar:', !tl.includes('Novo processo') && !tl.includes('Importar planilha'), '| Excel e PDF:', tl.includes('Excel') && tl.includes('PDF'));
    await page.getByText('Solicitação de autorização para participação em congresso').first().click(); await page.waitForTimeout(300);
    console.log('leitor: detalhe abre sem Editar:', (await page.locator('aside').last().innerText()).includes('Interessado') && await page.getByRole('button', { name: /^Editar$/ }).count() === 0);
    console.log('erros:', errors.length ? errors : 'nenhum'); await browser.close(); return; }
  // filtro prazo vencido
  await page.getByText('com prazo vencido').click(); await page.waitForTimeout(200); t = await page.locator('body').innerText();
  console.log('prazo vencido: 1 de 3:', t.includes('1 de 3 processos'));
  await page.getByText('Voltar ao padrão').click(); await page.waitForTimeout(200);
  // busca
  await page.fill('input[placeholder^="Buscar por número, assunto"]', 'relatorio mensal'); await page.waitForTimeout(200); t = await page.locator('body').innerText();
  console.log('busca sem acento acha:', t.includes('1 de 3 processos'));
  await page.fill('input[placeholder^="Buscar por número, assunto"]', '');
  // status: mostrar todos
  await page.getByText('concluídos ocultos · mostrar todos').click(); await page.waitForTimeout(200); t = await page.locator('body').innerText();
  console.log('mostrar todos:', t.includes('3 de 3 processos'));
  // detalhe
  await page.getByText('Solicitação de autorização para participação em congresso').first().click(); await page.waitForTimeout(300); t = await page.locator('body').innerText();
  console.log('detalhe abre:', t.includes('Na unidade há 30 dias · prazo vencido'));
  await shot('sei-02-detalhe');
  await page.getByRole('button', { name: /Editar/ }).last().click(); await page.waitForTimeout(300);
  await page.locator('.hub-sei-form select').nth(2).selectOption('Monitorar');
  await page.mouse.click(20, 20); await page.waitForTimeout(200);
  console.log('clique fora não fecha o formulário:', await page.locator('.hub-sei-form').count() === 1);
  await page.getByRole('button', { name: 'Salvar', exact: true }).click(); await page.waitForTimeout(500);
  console.log('editou:', JSON.stringify(writes.filter(w => w[0] === 'PATCH').map(w => [w[1], w[2].status])));
  // novo processo
  await page.getByRole('button', { name: /Novo processo/ }).click(); await page.waitForTimeout(200);
  await page.getByRole('button', { name: 'Salvar', exact: true }).click(); await page.waitForTimeout(200);
  console.log('sem número barrado:', writes.filter(w => w[0] === 'POST').length === 0);
  await page.locator('.hub-sei-form input').nth(0).fill('202600099000001');
  await page.locator('.hub-sei-form input').nth(1).fill('Novo processo de teste');
  await shot('sei-03-form');
  await page.getByRole('button', { name: 'Salvar', exact: true }).click(); await page.waitForTimeout(500);
  console.log('incluiu:', JSON.stringify(writes.filter(w => w[0] === 'POST').map(w => [w[2].unidade, w[2].numero, w[2].status, w[2].prioridade])));
  // duplicado barrado
  await page.getByRole('button', { name: /Novo processo/ }).click(); await page.waitForTimeout(200);
  await page.locator('.hub-sei-form input').nth(0).fill('202600099000001'); await page.locator('.hub-sei-form input').nth(1).fill('dup');
  await page.getByRole('button', { name: 'Salvar', exact: true }).click(); await page.waitForTimeout(300);
  console.log('aviso ao digitar:', (await page.locator('.hub-sei-form').innerText()).includes('Processo já existente na unidade (SMA).'));
  console.log('duplicado barrado:', (await page.locator('body').innerText()).includes('Processo já existente na unidade'), '| gravações:', writes.filter(w => w[0] === 'POST').length);
  await page.locator('.hub-sei-form select').first().selectOption('GEMONIT'); await page.waitForTimeout(200);
  const ft = await page.locator('.hub-sei-form').innerText();
  console.log('em outra unidade pode:', !ft.includes('Processo já existente') && ft.includes('Também cadastrado na SMA'));
  await page.getByRole('button', { name: 'Cancelar' }).click();
  // exportações
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /^Excel$/ }).click()]);
  const csv = fs.readFileSync(await dl.path(), 'utf8');
  console.log('excel:', dl.suggestedFilename(), '| linhas:', csv.trim().split('\r\n').length - 1, '| cabeçalho:', csv.split('\r\n')[0].slice(1, 60));
  const [pop] = await Promise.all([page.waitForEvent('popup'), page.getByRole('button', { name: /^PDF$/ }).click()]);
  await pop.waitForLoadState(); console.log('pdf:', await pop.title(), '| linhas:', await pop.locator('tbody tr').count()); await pop.close();
  // importar planilha (GAPPP)
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet([['Unidade 21037 - GAPPP'], [], ['Nº Processo', 'Data de Entrada', 'Assunto', 'Interessado', 'Prioridade', 'Prazo', 'Data de Saída', 'Atribuído', 'Status', 'Acompanhamento Especial'],
    [202500004000111, new Date(2026, 10, 3), 'Revisão do PPA', 'SEPLAN', 'alta', new Date(2026, 11, 1), '', 'Bruno', 'Em aberto', 'PPA'],
    ['202500004000222', '15/10/2026', 'Monitoramento trimestral', 'GEMONIT', 'Média', 'Mensal', '', '', 'Monitorar', ''],
    ['202500004000333', '01/09/2026', 'Ofício encerrado', 'SES', 'Baixa', '', '30/09/2026', '', 'Concluído', ''],
    ['202500004000333', '01/09/2026', 'Ofício encerrado (repetido)', 'SES', 'Baixa', '', '30/09/2026', '', 'Concluído', ''],
    ['202500004000444', '02/09/2026', 'Status estranho', 'SES', '', '', '', '', 'Aguardando', ''], ['', '', '', '', '', '', '', '', '', '']], { cellDates: true });
  XLSX.utils.book_append_sheet(wb, ws, 'Planilha1');
  const arq = path.join(SHOTS, 'gappp.xlsx'); fs.writeFileSync(arq, XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }));
  await page.getByRole('button', { name: /Importar planilha/ }).click(); await page.waitForTimeout(200);
  await page.locator('.hub-sei-form').count();
  await page.locator('select').filter({ has: page.locator('option[value="GEMONIT"]') }).last().selectOption('GAPPP');
  await page.locator('input[type="file"][accept^=".xlsx"]').setInputFiles(arq); await page.waitForTimeout(1500);
  t = await page.locator('body').innerText();
  console.log('leitura:', (t.match(/\d+ processos lidos[^\n]*/) || [''])[0]);
  console.log('status lidos:', (t.match(/Atividade: \d+[^\n]*/) || [''])[0], '| não reconhecido avisado:', t.includes('Aguardando'), '| repetido avisado:', t.includes('repetido'));
  await shot('sei-04-importar');
  await page.getByRole('button', { name: /Importar 4 processos/ }).click(); await page.waitForTimeout(800);
  const up = writes.filter(w => w[0] === 'POST' && Array.isArray(w[2]));
  console.log('upsert:', up.length, up[0] && up[0][1], JSON.stringify(up[0] && up[0][2].map(r => [r.unidade, r.numero, r.entrada, r.prazo, r.prazo_obs, r.saida, r.status, r.prioridade])));
  t = await page.locator('body').innerText();
  console.log('aba GAPPP ativa com 4:', /GAPPP · 1 processo aberto · 1 em monitoramento/.test(t) || t.slice(0, 0), (t.match(/GAPPP · [^\n]*/) || [''])[0]);
  await shot('sei-05-gappp');
  // reimportar atualiza sem duplicar
  await page.getByRole('button', { name: /Importar planilha/ }).click(); await page.waitForTimeout(200);
  await page.locator('input[type="file"][accept^=".xlsx"]').setInputFiles(arq); await page.waitForTimeout(1200);
  t = await page.locator('body').innerText(); console.log('reimportação:', (t.match(/\d+ processos lidos[^\n]*/) || [''])[0]);
  await page.getByRole('button', { name: 'Cancelar' }).click();
  // excluir
  await page.getByText('Revisão do PPA').first().click(); await page.waitForTimeout(200); await page.getByRole('button', { name: /Editar/ }).last().click(); await page.waitForTimeout(200);
  await page.getByRole('button', { name: 'Excluir', exact: true }).click(); await page.getByRole('button', { name: 'Confirmar exclusão' }).click(); await page.waitForTimeout(400);
  console.log('excluiu:', writes.filter(w => w[0] === 'DELETE').length === 1, proc.length);
  // ===== SUPLAN (Recebidos / Emitidos) =====
  await page.locator('button').filter({ hasText: /^SUPLAN\s*\d/ }).first().click(); await page.waitForTimeout(300); t = await page.locator('body').innerText();
  console.log('SUPLAN resumo:', (t.match(/SUPLAN · [^\n]*/) || [''])[0], '| sub-abas:', t.includes('Recebidos') && t.includes('Emitidos'));
  console.log('SUPLAN colunas:', ['O que fazer?', 'Observações', 'Atribuído / encaminhado à', 'Bloco interno', 'Concluído?'].every(x => t.includes(x)), '| obs abaixo:', t.includes('Prazo interno 15/12'), '| concluído oculto:', !t.includes('Resultado do Prêmio Compliance') && t.includes('1 concluídos ocultos'));
  await page.getByText('pendentes em outras gerências').click(); await page.waitForTimeout(200); t = await page.locator('body').innerText();
  console.log('filtro outras gerências:', t.includes('1 de 2 processos'));
  await page.getByText('pendentes na SUPLAN').click(); await page.waitForTimeout(200); t = await page.locator('body').innerText();
  console.log('filtro na SUPLAN:', t.includes('0 de 2 processos'));
  await page.getByText('Voltar ao padrão').click(); await page.waitForTimeout(200);
  await page.getByRole('button', { name: /Situação: Pendente/ }).click(); await page.waitForTimeout(150); t = await page.locator('body').innerText();
  console.log('situação igual à SMA:', t.includes('(Selecionar tudo)') && t.includes('Concluído (OK)'));
  await page.locator('label').filter({ hasText: 'Concluído (OK)' }).locator('input').check(); await page.waitForTimeout(150); t = await page.locator('body').innerText();
  console.log('marcar concluído mostra todos:', t.includes('Situação: todas') && t.includes('2 de 2 processos'));
  await page.locator('label').filter({ hasText: '(Selecionar tudo)' }).locator('input').uncheck(); await page.waitForTimeout(150); t = await page.locator('body').innerText();
  console.log('desmarcar tudo:', t.includes('0 de 2 processos'));
  await shot('sei-07b-situacao'); await page.mouse.click(1300, 120); await page.waitForTimeout(150);
  await page.getByText('Voltar ao padrão').click(); await page.waitForTimeout(200);
  await shot('sei-07-suplan');
  await page.getByText('Contribuições para a Revista').first().click(); await page.waitForTimeout(300); t = await page.locator('aside').last().innerText();
  console.log('SUPLAN detalhe:', t.includes('Recebido há 12 dias'), t.includes('O que fazer?'), t.includes('Abrir no SEI'));
  const [sei] = await Promise.all([page.waitForEvent('popup'), page.getByRole('button', { name: /Abrir no SEI/ }).click()]);
  console.log('Abrir no SEI sem link:', sei.url(), '| aviso:', (await page.locator('body').innerText()).includes('Número copiado — cole na pesquisa rápida do SEI'));
  await sei.close(); await shot('sei-08-suplan-detalhe');
  await page.getByRole('button', { name: /Editar/ }).last().click(); await page.waitForTimeout(200);
  let fx = await page.locator('.hub-sei-form').innerText();
  console.log('blocos sugeridos:', JSON.stringify(await page.locator('#hub-sei-bls option').evaluateAll(o => o.map(x => x.value))));
  console.log('form SUPLAN campos:', ['Lista', 'Interessado/demandante', 'Data de recebimento', 'O que fazer?', 'Atribuído/encaminhado à', 'Data de envio', 'Observação', 'Bloco interno', 'Concluído?', 'Link do processo no SEI'].every(x => fx.includes(x)), '| sem Prioridade:', !fx.includes('Prioridade'));
  await page.locator('.hub-sei-form select').nth(2).selectOption('Concluído');
  await page.locator('.hub-sei-form input[placeholder^="https://sei"]').fill('sei.go.gov.br/sei/x?id_procedimento=9');
  await page.getByRole('button', { name: 'Salvar', exact: true }).click(); await page.waitForTimeout(500);
  const pt = writes.filter(w => w[0] === 'PATCH').pop();
  console.log('SUPLAN editou:', pt[1], pt[2].status, pt[2].lista, pt[2].sei_url);
  // emitidos: mesmo número pode, na mesma lista não
  await page.getByRole('button', { name: /Emitidos/ }).first().click(); await page.waitForTimeout(200);
  await page.getByRole('button', { name: /Novo processo/ }).click(); await page.waitForTimeout(200);
  fx = await page.locator('.hub-sei-form').innerText(); console.log('novo em Emitidos:', (await page.locator('body').innerText()).includes('Novo processo · SUPLAN · Emitidos'), fx.includes('Data de emissão'));
  await page.locator('.hub-sei-form input').nth(0).fill('202600004093931'); await page.waitForTimeout(150);
  fx = await page.locator('.hub-sei-form').innerText(); console.log('mesmo número em outra lista:', !fx.includes('já existente') && fx.includes('Também cadastrado na SUPLAN · Recebidos'));
  await page.locator('.hub-sei-form select').nth(1).selectOption('Recebidos'); await page.waitForTimeout(150);
  fx = await page.locator('.hub-sei-form').innerText(); console.log('mesma lista barra:', fx.includes('Processo já existente na unidade (SUPLAN · Recebidos).'));
  await page.locator('.hub-sei-form select').nth(1).selectOption('Emitidos');
  await page.locator('.hub-sei-form input').nth(1).fill('Ofício emitido teste');
  await page.getByRole('button', { name: 'Salvar', exact: true }).click(); await page.waitForTimeout(500);
  const ps = writes.filter(w => w[0] === 'POST' && !Array.isArray(w[2])).pop();
  console.log('SUPLAN incluiu:', ps[2].unidade, ps[2].lista, ps[2].numero, ps[2].status);
  // exportação SUPLAN
  const [dl2] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /^Excel$/ }).click()]);
  const csv2 = fs.readFileSync(await dl2.path(), 'utf8');
  console.log('excel SUPLAN:', dl2.suggestedFilename(), '| cabeçalho:', csv2.split('\r\n')[0].slice(1, 120));
  const [pop2] = await Promise.all([page.waitForEvent('popup'), page.getByRole('button', { name: /^PDF$/ }).click()]);
  await pop2.waitForLoadState(); console.log('pdf SUPLAN:', await pop2.title(), '| colunas:', await pop2.locator('thead th').count(), '| linhas:', await pop2.locator('tbody tr').count()); await pop2.close();
  // importar SUPLAN: duas abas, "xxx" vira vazio, OK = concluído
  const wb2 = XLSX.utils.book_new();
  const cab = ['Processo', 'Assunto', 'Interessado/demandante', 'Data rec.', 'O que fazer?', 'Atribuído / encaminhado à', 'Data envio', 'Observação', 'Bloco interno', 'Concluído?'];
  XLSX.utils.book_append_sheet(wb2, XLSX.utils.aoa_to_sheet([cab, ['202600004093931', 'Contribuições (atualizado)', 'CONSEPLAN', '20/10/2026', 'SCPMA encaminhou', 'SUPLAN · Vagner', '16/11/2026', 'xxx', 'Diversos 2026', 'OK'],
    ['202600099111111', 'Novo recebido', 'SES', '01/12/2026', 'Enviar todos os meses', 'SUPLAN · Simone', '', '', '', '']]), 'Recebidos');
  XLSX.utils.book_append_sheet(wb2, XLSX.utils.aoa_to_sheet([cab.map(c => c === 'Data rec.' ? 'Data em.' : c), ['202600004093931', 'Mesmo número emitido', 'SUPLAN', '02/12/2026', 'xxx', 'SUPLAN · Simone', '', '', 'Portarias', '']]), 'Emitidos');
  const arq2 = path.join(SHOTS, 'suplan.xlsx'); fs.writeFileSync(arq2, XLSX.write(wb2, { type: 'buffer', bookType: 'xlsx' }));
  await page.getByRole('button', { name: /Importar planilha/ }).click(); await page.waitForTimeout(200);
  await page.locator('input[type="file"][accept^=".xlsx"]').setInputFiles(arq2); await page.waitForTimeout(1200); t = await page.locator('body').innerText();
  console.log('SUPLAN leitura:', (t.match(/\d+ processos lidos[^\n]*/) || [''])[0], '|', (t.match(/Recebidos: \d+[^\n]*/) || [''])[0]);
  await shot('sei-09-suplan-importar');
  await page.getByRole('button', { name: /Importar 3 processos/ }).click(); await page.waitForTimeout(800);
  const up2 = writes.filter(w => w[0] === 'POST' && Array.isArray(w[2])).pop();
  console.log('SUPLAN upsert:', up2[1], JSON.stringify(up2[2].map(r => [r.lista, r.numero, r.status, r.observacao, r.o_que_fazer, r.prazo_obs])));
  t = await page.locator('body').innerText(); console.log('SUPLAN após importar:', (t.match(/SUPLAN · [^\n]*/) || [''])[0]);
  // celular
  await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(300); await shot('sei-06-celular');
  console.log('sem rolagem lateral no celular:', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  console.log('erros:', errors.length ? errors : 'nenhum');
  await browser.close();
})().catch(e => { console.error('FALHA NO TESTE:', e); process.exit(1); });
