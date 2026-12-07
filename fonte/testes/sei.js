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
  { id: 3, unidade: 'SMA', numero: '202300005000111', entrada: mais(-10), assunto: 'Relatório mensal de acompanhamento', interessado: 'SEDS', prioridade: 'Média', prazo: null, prazo_obs: 'MENSAL', saida: null, atribuido: 'Nancy', status: 'Monitorar', acompanhamento: '', atualizado_por: null, criado_por: 'ana.souza' },
];
const writes = [];
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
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
    if (p === '/rest/v1/rpc/agenda_sei_ok') return json(true);
    if (p === '/rest/v1/rpc/agenda_sei_editor') return json(!process.env.SEI_LEITOR);
    if (p.startsWith('/rest/v1/rpc/')) return json([]);
    const table = p.replace('/rest/v1/', '');
    if (table === 'usuarios_autorizados') return json(users);
    if (table === 'processos_sei') {
      const body = req.postData() ? JSON.parse(req.postData()) : null, idq = +(u.searchParams.get('id') || '').replace('eq.', '');
      if (m === 'GET') return json(proc.slice().sort((a, b) => a.id - b.id));
      writes.push([m, u.search, body]);
      if (m === 'POST') { (Array.isArray(body) ? body : [body]).forEach(r => { const ex = u.searchParams.get('on_conflict') && proc.find(x => x.unidade === r.unidade && x.numero === r.numero); if (ex) Object.assign(ex, r); else proc.push({ id: seq++, ...r }); }); return json([], 201); }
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
  console.log('resumo:', /SMA · 1 processo aberto · 1 em monitoramento/.test(t), '| abas:', ['SMA', 'GAPPP', 'GEMONIT'].every(x => t.includes(x)));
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
  // celular
  await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(300); await shot('sei-06-celular');
  console.log('sem rolagem lateral no celular:', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  console.log('erros:', errors.length ? errors : 'nenhum');
  await browser.close();
})().catch(e => { console.error('FALHA NO TESTE:', e); process.exit(1); });
