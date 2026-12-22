<script type="text/x-dc" data-dc-script="">
// Fotos embutidas viram blob: (o ";" de um data: URI quebra o style dos avatares)
const blobUrl = s => { try { const i = s.indexOf(','), bin = atob(s.slice(i + 1)), u = new Uint8Array(bin.length); for (let k = 0; k < bin.length; k++) u[k] = bin.charCodeAt(k); return URL.createObjectURL(new Blob([u], { type: s.slice(5, s.indexOf(';')) })); } catch (e) { return ''; } };
// Organograma: nomes, cargos, chefias, fotos e contatos NÃO ficam no código (repositório público);
// vêm das tabelas organograma e organograma_contatos, só depois do login (ver loadOrgContacts)
// Substituições no organograma: quem aparece no lugar da chefia, com a nota abaixo do nome
const SUBSTITUI = {}; // { id da chefia: { por: id de quem a substitui, nota } } — preenchido a partir do banco
const SUBST_IDS = new Set();
const ORG = []; // [id, id da chefia, cargo, nome, e-mail, celular, foto, aniversário] — preenchido após o login
const UNITS = { scpma:['SCPMA','#0b4f9c'], sma:['SMA','#1f9d4c'], gemonit:['GEMONIT','#5b8fd6'], gappp:['GAPPP','#c99a00'], suplan:['SUPLAN','#7cc576'], geplan:['GEPLAN','#0f7a5c'], gpmlp:['GPMLP','#0b2b55'] };
const UNIT_ROOT = { 9:'geplan', 14:'gpmlp', 6:'suplan', 20:'gemonit', 30:'gappp', 18:'sma' };
const UNIT_FULL = { scpma:'Subsecretaria Central de Planejamento, Monitoramento e Avaliação', sma:'Superintendência de Monitoramento', gemonit:'Gerência de Monitoramento', gappp:'Gerência de Avaliação de Programas e Políticas Públicas', suplan:'Superintendência de Planejamento', geplan:'Gerência de Planejamento', gpmlp:'Gerência de Políticas de Médio e Longo Prazo' };
const UNIT_HEAD = { scpma:1, sma:18, gemonit:20, gappp:30, suplan:6, geplan:9, gpmlp:14 };
const CATS = [['eventos','Eventos'],['cursos','Cursos'],['workshop','Workshop'],['oficinas','Oficinas'],['monitoramento','Monitoramento'],['relatorio','Relatório de entregas'],['ferias','Férias'],['indicadores','Indicadores']];
const CAT_ICON = { eventos:'ph-calendar-star', cursos:'ph-graduation-cap', workshop:'ph-chalkboard-teacher', oficinas:'ph-wrench', monitoramento:'ph-chart-line-up', relatorio:'ph-file-text', ferias:'ph-umbrella', indicadores:'ph-chart-bar' };
const ST = { nao_iniciado:['Não iniciado','#f2f5f4','#3d4943'], em_andamento:['Em andamento','#fdf1c4','#7a5d00'], concluido:['Concluído','#dcf2e3','#146c35'], cancelado:['Cancelado','#fbe1e1','#b42318'] };
const FST = { Solicitada:['#fdf1c4','#7a5d00'], Aprovada:['#dcf2e3','#146c35'], Cancelada:['#f2f5f4','#3d4943'], Recusada:['#fbe1e1','#b42318'] };
const PRIO = [['alta','Alta'],['media','Média'],['baixa','Baixa']];
const todayIso = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
let TODAY = todayIso();
const MONTHS = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
const WD = ['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'];
const WDF = ['Domingo','Segunda-feira','Terça-feira','Quarta-feira','Quinta-feira','Sexta-feira','Sábado'];
const pad = n => String(n).padStart(2, '0');
const iso = (y, m, d) => y + '-' + pad(m + 1) + '-' + pad(d);
const dt = s => new Date(s + 'T12:00:00');
const isoOf = d => iso(d.getFullYear(), d.getMonth(), d.getDate());
const addDays = (s, n) => isoOf(new Date(dt(s).getTime() + n * 864e5));
const diff = (a, b) => Math.round((dt(b) - dt(a)) / 864e5);
const dm = s => s.slice(8, 10) + '/' + s.slice(5, 7);
const longDate = s => (+s.slice(8, 10)) + ' de ' + MONTHS[+s.slice(5, 7) - 1];
const ini = n => { const p = n.split(' ').filter(w => w.length > 2); return (p[0][0] + (p[p.length - 1] || p[0])[0]).toUpperCase(); };
const unitOf = id => { let cur = ORG.find(o => o[0] === id); while (cur) { if (UNIT_ROOT[cur[0]]) return UNIT_ROOT[cur[0]]; cur = ORG.find(o => o[0] === cur[1]); } return 'scpma'; };
const rel = n => n === 0 ? 'hoje' : n === 1 ? 'amanhã' : n < 0 ? 'há ' + (-n) + ' dias' : 'em ' + n + ' dias';
const bdayLong = b => b ? (+b.slice(0, 2)) + ' de ' + MONTHS[+b.slice(3, 5) - 1] : '';
const hideImg = e => { e.target.style.display = 'none'; };

// ============ Integração Supabase ============
const SUPA_URL = 'https://wlixkuxembfiotbmyrgk.supabase.co';
const SUPA_KEY = 'sb_publishable_5kJA97mc8eDIbLdiEMiu0A_yoLrxx1_';
// O login é por NOME DE USUÁRIO, mas o Supabase Auth exige e-mail: usamos um e-mail sintético estável.
const AUTH_EMAIL_DOMAIN = 'scpma.local';
const authEmail = u => String(u).trim().toLowerCase() + '@' + AUTH_EMAIL_DOMAIN;
const ANEXOS_BUCKET = 'anexos-eventos';
const DOCS_BUCKET = 'documentos-admin';
const PORT_BUCKET = 'portarias'; // PDFs públicos: o portal do PPA lê a tabela portarias e linka estes arquivos
const PORTAL_PPA = 'https://ppa.go.gov.br/elementor-200795/';
const COLPORT_BUCKET = 'colegiados-portarias'; // privado: só quem tem login no Hub abre (link temporário)
// Leitura automática do PDF da portaria (pdf.js, carregado só quando alguém escolhe um PDF)
const PDFJS_URL = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
let _pdfjs = null;
// o leitor roda na própria página (sem "worker"): o Hub é um pacote único e não pode iniciar workers
const carregarScript = src => new Promise((ok, erro) => { const sc = document.createElement('script'); sc.src = src; sc.onload = ok; sc.onerror = () => erro(new Error('não carregou: ' + src)); document.head.appendChild(sc); });
const carregarPdfjs = () => _pdfjs || (_pdfjs = (async () => {
  if (!window.pdfjsLib) await carregarScript(PDFJS_URL);
  if (!(window.pdfjsWorker && window.pdfjsWorker.WorkerMessageHandler)) await carregarScript(PDFJS_URL.replace('pdf.min.js', 'pdf.worker.min.js'));
  window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_URL.replace('pdf.min.js', 'pdf.worker.min.js');
  return window.pdfjsLib; })().catch(e => { _pdfjs = null; throw e; }));
const PT_MESES = { janeiro: 1, fevereiro: 2, 'março': 3, marco: 3, abril: 4, maio: 5, junho: 6, julho: 7, agosto: 8, setembro: 9, outubro: 10, novembro: 11, dezembro: 12 };
// ===== Processos SEI (Gestão) =====
const XLSX_URL = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';
const SEI_UNIDS = ['SMA', 'GAPPP', 'GEMONIT', 'SUPLAN', 'GEPLAN', 'GPMLP']; // ordem das abas (grupo SMA primeiro)
const SEI_SUP = ['SUPLAN', 'GEPLAN', 'GPMLP']; // unidades no modelo SUPLAN (Recebidos / Emitidos)
const seiSupM = u => SEI_SUP.includes(u);
// Blocos internos sugeridos no cadastro (além dos que já estão em uso na unidade)
const SEI_BLOCOS = { SUPLAN: ['Oficinas RUMO', 'Solicitações administrativas', 'TCE', 'Cursos, certificações e palestras', 'PROPAG', 'LOA 2026'] };
const SEI_SS = { 'Pendente': ['#f5c518', '#fdf1c4', '#7a5d00'], 'Concluído': ['#57a832', '#e3f4d9', '#2f6b14'] };
const SEI_ABAS = { Recebidos: ['Data rec.', 'Data de recebimento', 'Recebido', 'Processos que chegaram à unidade'], Emitidos: ['Data em.', 'Data de emissão', 'Emitido', 'Processos abertos pela unidade'] };
const SEI_CAMPOS_SUP = [['saida', /envio/], ['entrada', /receb|emiss|^data/], ['o_que_fazer', /fazer/], ['atribuido', /atribu|encaminh/], ['observacao', /observ|^obs/], ['bloco', /bloco/],
  ['ok', /conclu|^ok|situa|status/], ['interessado', /interess|demand/], ['assunto', /assunto|objeto|descri/], ['numero', /processo|numero|^n\W{0,2}$|sei/]];
const SEI_ROTULO_SUP = { numero: 'Processo', assunto: 'Assunto', interessado: 'Interessado/demandante', entrada: 'Data rec./emissão', o_que_fazer: 'O que fazer?', atribuido: 'Atribuído/encaminhado à', saida: 'Data de envio', observacao: 'Observação', bloco: 'Bloco interno', ok: 'Concluído?' };
const seiTxt = v => { const t = String(v instanceof Date ? '' : v == null ? '' : v).trim(); return /^x{2,}$/i.test(t) ? '' : t; };
const SEI_ST = { 'Atividade': ['#e02424', '#fde0e0', '#b42318'], 'Em Aberto': ['#f5c518', '#fdf1c4', '#7a5d00'], 'Monitorar': ['#00b0f0', '#dcf4fd', '#00739e'], 'Concluído': ['#122019', '#e9ecea', '#122019'] };
const SEI_ORDEM = ['Atividade', 'Em Aberto', 'Monitorar', 'Concluído'];
const SEI_PR = { 'Alta': '#b42318', 'Média': '#9a6b00', 'Baixa': '#5f6b65' };
const SEI_CAMPOS = [['entrada', /entrada|recebid|recebimento/], ['saida', /saida/], ['prazo', /prazo/], ['prioridade', /priorid/], ['status', /status|situacao/],
  ['acompanhamento', /acompanhamento/], ['atribuido', /atribuid|responsavel/], ['interessado', /interessad|requerente|orgao|origem/],
  ['assunto', /assunto|objeto|descricao|especificacao/], ['numero', /processo|numero|^n\W{0,2}$|sei/]];
const SEI_ROTULO = { numero: 'Processo', entrada: 'Entrada', assunto: 'Assunto', interessado: 'Interessado', prioridade: 'Prioridade', prazo: 'Prazo', saida: 'Saída', atribuido: 'Atribuído', status: 'Status', acompanhamento: 'Acompanhamento especial' };
const seiData = v => { // célula da planilha -> 'aaaa-mm-dd' (ou '' se não for data)
  if (v instanceof Date && !isNaN(v)) { const d = new Date(v.getTime() + 12 * 36e5); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  if (typeof v === 'number' && v > 20000 && v < 80000 && window.XLSX) { const c = XLSX.SSF.parse_date_code(v); return c ? c.y + '-' + String(c.m).padStart(2, '0') + '-' + String(c.d).padStart(2, '0') : ''; }
  const t = String(v || '').trim(); let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(t); if (m) return m[1] + '-' + m[2] + '-' + m[3];
  m = /^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})$/.exec(t); if (m) { const y = m[3].length === 2 ? '20' + m[3] : m[3]; return y + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0'); }
  return ''; };
const seiStatus = (v, saida) => { const t = semAcento(v).trim();
  if (/^ativ/.test(t)) return 'Atividade'; if (/aberto|andamento|pendente/.test(t)) return 'Em Aberto'; if (/monitor|acompanh/.test(t)) return 'Monitorar';
  if (/conclu|finaliz|arquiv|encerr/.test(t)) return 'Concluído'; return t ? '' : (saida ? 'Concluído' : 'Em Aberto'); };
const seiPrior = v => { const t = semAcento(v).trim(); return /^alt/.test(t) ? 'Alta' : /^med/.test(t) ? 'Média' : /^baix/.test(t) ? 'Baixa' : ''; };
const seiFd = (d, longo) => /^\d{4}-\d{2}-\d{2}$/.test(d || '') ? d.slice(8, 10) + '/' + d.slice(5, 7) + '/' + (longo ? d.slice(0, 4) : d.slice(2, 4)) : '';
const seiAberto = r => r.status !== 'Concluído';
const seiAtrasado = r => seiAberto(r) && !!r.prazo && r.prazo < TODAY;
const semAcento = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
// Ementa curta no padrão do portal: "<Fica aprovada> <o quê> do Plano Plurianual – PPA para o quadriênio AAAA–AAAA, referente à <órgão>[, complemento], conforme Anexo desta Portaria."
const ementaResumida = (art1, orgao) => {
  const t = String(art1 || '').replace(/\s+/g, ' ').trim().replace(/\.\s*$/, '');
  if (!t) return '';
  const q = t.match(/(20\d\d)\s*[–-]\s*(20\d\d)/), quad = q ? q[1] + '–' + q[2] : '2024–2027';
  const ppa = 'Plano Plurianual – PPA para o quadriênio ' + quad;
  const prepRef = (t.match(/referente\s+(à|ao|às|aos)\s/i) || [])[1] || 'à';
  const ref = orgao ? ', referente ' + prepRef + ' ' + orgao : '';
  // Retificação: "Retifica a Portaria nº X, de …, referente à publicação do …"
  let m = t.match(/^Retific\w*\s+a\s+(Portaria\s+n\s*[º°o]?\s*[\d.]+,\s*de\s+\d{1,2}\s+de\s+[A-Za-zÀ-ÿ]+\s+de\s+\d{4})/i);
  if (m) { const pub = t.match(/que\s+publica\s+(o|a)\s+(.+?)(?:\s+20\d\d\s*[–-]\s*20\d\d)?(?:,|$)/i);
    return 'Retifica a ' + m[1] + (pub ? ', referente à publicação d' + pub[1].toLowerCase() + ' ' + pub[2].replace(/\s+do\s+Plano\s+Plurianual.*$/i, '') + ' do Plano Plurianual (PPA) ' + quad : ref) + '.'; }
  m = t.match(/^(Ficam?\s+aprovad[ao]s?)\b\s*/i);
  if (!m) { const frase = t.split(/(?<=\.)\s/)[0]; return (frase.length > 320 ? frase.slice(0, 317).replace(/\s+\S*$/, '') + '…' : frase.replace(/\.?$/, '.')); }
  const verbo = m[1].charAt(0).toUpperCase() + m[1].slice(1);
  // tira os trechos intercalados (", no âmbito …, em decorrência …,") até chegar no objeto "a …"/"as …"
  let resto = t.slice(m[0].length).replace(/^,.*?,\s*(?=(?:a|as|o|os)\s)/i, '').trim();
  const om = resto.match(/^((?:a|as|o|os)\s.+?)(?=\s+(?:do|no|ao)\s+Plano\s+Plurianual|,\s*(?:referente|conforme|compreendendo|denominad|com\s)|\s+conforme\s|$)/i);
  let objeto = om ? om[1].trim() : resto;
  let naEntrega = '';
  const me = objeto.match(/^(.+?)\s+d[ao]s?\s+Entrega:?\s*(.+)$/i);
  if (me) { objeto = me[1].trim(); naEntrega = me[2].trim(); }
  const prepPPA = (resto.match(/^(?:a|as|o|os)\s.+?\s+(do|no|ao)\s+Plano\s+Plurianual/i) || [])[1] || 'do';
  const temPPA = /Plano\s+Plurianual/i.test(objeto);
  const nomeEnt = (t.match(/denominad[ao]s?:?\s*(.+?)(?:,\s*conforme|$)/i) || [])[1];
  const comp = (t.match(/,\s*(com\s+a\s+inclus[ãa]o\s+.+?)(?=,\s*conforme|$)/i) || [])[1];
  const anexo = (t.match(/conforme\s+(?:especificad[oa]\s+n[oa]\s+)?(Anexo(?:\s+[ÚU]nico)?)\s+desta\s+Portaria/i) || t.match(/(Anexo(?:\s+[ÚU]nico)?)\s+desta\s+Portaria/i) || [])[1];
  let e = verbo + ' ' + objeto + (temPPA ? '' : ' ' + prepPPA + ' ' + ppa) + ref;
  if (nomeEnt) e += ', denominada: ' + nomeEnt.replace(/\.$/, '');
  else if (naEntrega) e += ', na entrega ' + naEntrega;
  else if (comp) e += ', ' + comp;
  if (!nomeEnt && anexo) e += ', conforme ' + anexo.replace(/unico/i, 'Único') + ' desta Portaria';
  return e.replace(/\s+/g, ' ').replace(/\s+,/g, ',') + '.';
};
const portariaDoTexto = (txt, orgaosConhecidos, opts) => {
  const linhas = String(txt || '').replace(/ /g, ' ').split(/\n/).map(l => l.replace(/[ \t]+/g, ' ').trim()).filter(Boolean);
  const plano = linhas.join(' ');
  const out = { nome: '', data: '', orgao: '', ementa: '' };
  const h = plano.match(/PORTARIA\s+(ECONOMIA\s+)?N\s*[º°o.]*\s*(\d[\d.]*)\s*,?\s*DE\s+(\d{1,2})\s*[º°o]?\s+DE\s+([A-Za-zÀ-ÿ]+)\s+DE\s+(\d{4})/i);
  if (h) { const mes = PT_MESES[semAcento(h[4])];
    if (mes) { out.data = h[5] + '-' + String(mes).padStart(2, '0') + '-' + String(+h[3]).padStart(2, '0');
      out.nome = 'Portaria ' + (h[1] ? 'Economia ' : '') + 'nº ' + h[2] + ', de ' + (+h[3]) + ' de ' + h[4].toLowerCase() + ' de ' + h[5]; } }
  // ementa: texto do Art. 1º (até o Art. 2º); se ele só introduz uma citação ("...:"), usa a linha-resumo abaixo do título
  const a1 = plano.match(/\bArt\.?\s*1(?!\d)\s*[º°o]?\s*\.?\s*-?\s*(.+?)(?=\s*\bArt\.?\s*2(?!\d)\s*[º°o]?|\s*Par[áa]grafo\s+[úu]nico|\s*§\s*1|$)/);
  let em = a1 ? a1[1].trim().replace(/:\s*$/, '.') : '';
  if (!em || em.length > 1500) {
    const i = linhas.findIndex(l => /PORTARIA\s+(ECONOMIA\s+)?N/i.test(l));
    const res = i >= 0 ? linhas.slice(i + 1).find(l => !/^(A|O)\s+SECRET[ÁA]RI/i.test(l) && l.length > 15) : '';
    if (res && res.length < 400) em = res; }
  out.ementa = em.replace(/\s+/g, ' ').trim();
  // órgão: "referente à X - SIGLA"; completa com o nome já usado em portarias anteriores
  const lista = (orgaosConhecidos || []).filter(Boolean), base = o => semAcento(String(o).split(/\s+[–-]\s+/)[0]).trim();
  const ref = out.ementa.match(/referente\s+(?:à|ao|às|aos|a)\s+(.+?)(?=,|\s+conforme\b|\s+com\s+a\b|\s+denominad|\s+no\s+âmbito|\.\s*$|$)/i);
  let org = ref ? ref[1].trim().replace(/\s+-\s+/g, ' – ').replace(/[.;]$/, '') : '';
  if (/^(metas|o\s+exerc|ao\s+exerc|as\s+metas)/i.test(org)) org = '';
  const conhecido = org ? lista.find(o => base(o) === base(org)) : null;
  if (conhecido) org = conhecido;
  if (!org) { const alvo = semAcento(out.ementa); let melhor = '';
    lista.forEach(o => { const b = base(o); if (b.length > 8 && alvo.includes(b) && b.length > base(melhor).length) melhor = o; }); org = melhor; }
  if (!org && /caderno\s+de\s+revis/i.test(out.ementa)) org = lista.find(o => /^geral\b/i.test(o)) || 'Geral (todos os órgãos)';
  out.orgao = org;
  if (!(opts && opts.resumir === false)) out.ementa = ementaResumida(out.ementa, org) || out.ementa; // resumida, no padrão do portal
  return out;
};
// PDF com mais de uma portaria: separa o trecho de cada uma pelo cabeçalho "PORTARIA ... Nº X, DE d DE ..." (em maiúsculas, para não pegar citações no texto)
const numPortaria = v => String(v || '').replace(/\D/g, '').replace(/^0+(?=\d)/, '');
const portariasDoPdf = txt => { const t = String(txt || '').replace(/\u00a0/g, ' '), re = /PORTARIA\s+(?:ECONOMIA\s+)?N\s*[º°o.]*\s*(\d[\d.]*)\s*,?\s*DE\s+\d{1,2}/g, hs = []; let m;
  while ((m = re.exec(t))) { const num = numPortaria(m[1]); if (!hs.length || hs[hs.length - 1].num !== num) hs.push({ num, i: m.index }); }
  return hs.map((h, k) => ({ num: h.num, txt: t.slice(h.i, k + 1 < hs.length ? hs[k + 1].i : t.length) })); };
// junta o texto de uma página do pdf.js sem partir palavras (o pdf.js separa letras ligadas como "fi")
const pdfPaginaTexto = c => { let t = '', fim = null, y = null;
  c.items.forEach(it => { const x = it.transform[4], yy = it.transform[5], h = Math.abs(it.transform[3]) || 10;
    if (y !== null && Math.abs(yy - y) > h * 0.5) t += '\n'; else if (fim !== null && x - fim > h * 0.15) t += ' ';
    t += it.str; fim = x + (it.width || 0); y = yy; if (it.hasEOL) { t += '\n'; fim = null; y = null; } });
  return t; };

// só aceita endereços http(s); sem esquema, assume https://
const toUrl = v => { v = String(v || '').trim(); if (!v) return ''; if (!/^[a-z][a-z0-9+.-]*:/i.test(v)) v = 'https://' + v; return /^https?:\/\/[^\s]+$/i.test(v) ? v : ''; };
const UNIT_BY_NAME = { SCPMA:'scpma', SMA:'sma', GEMONIT:'gemonit', GAPPP:'gappp', SUPLAN:'suplan', GEPLAN:'geplan', GPMLP:'gpmlp' };
const toUnitId = v => { if (!v) return 'scpma'; const x = String(v).trim(); return UNITS[x.toLowerCase()] ? x.toLowerCase() : (UNIT_BY_NAME[x.toUpperCase()] || 'scpma'); };
const toUnitName = id => UNITS[toUnitId(id)][0];
const RSVP_CATS = ['eventos', 'cursos', 'workshop', 'oficinas'];
// ===== Prazos e datas da SCPMA (antigo "Calendário de datas") =====
// [nome, cor, fundo, texto]; 'fer' = feriados (calculados, não ficam no banco)
const PZ_CATS = { geceg: ['GECEG · 7º ciclo', '#2da44a', '#E7F6EB', '#1C7A35'], enc: ['Encerramento PPA 2026', '#00549a', '#E3EEF8', '#00549a'],
  mensal: ['Monitoramento mensal', '#E3B800', '#FFF7CC', '#7A6200'], ind: ['Monitoramento dos indicadores', '#1B8FD0', '#E3F3FC', '#0F6B9E'],
  outro: ['Outras datas', '#475467', '#EEF0F3', '#344054'], fer: ['Feriados', '#98A2B3', '#F2F4F7', '#667085'] };
const PZ_FORM = ['geceg', 'enc', 'mensal', 'ind', 'outro'];
const PZ_REC = [{ cat: 'mensal', regra: 'nUtil', n: 10, titulo: 'Envio do monitoramento mensal', obs: 'Todo 10º dia útil do mês' },
  { cat: 'ind', regra: 'ultimoUtil', titulo: 'Envio do monitoramento dos indicadores', obs: 'Todo último dia útil do mês' }];
const pascoa = y => { const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3),
  h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  return iso(y, Math.floor((h + l - 7 * m + 114) / 31) - 1, ((h + l - 7 * m + 114) % 31) + 1); };
// Pontos facultativos de decretos do Estado que não seguem regra fixa (incluir aqui a cada novo decreto)
const PF_DECRETO = { '2026-12-30': 'Ponto facultativo (decreto estadual)' };
const _ferCache = {};
const feriadosDoAno = y => { if (_ferCache[y]) return _ferCache[y]; const p = pascoa(y), L = {};
  const fx = (m, d, nome, tipo) => { L[iso(y, m - 1, d)] = { nome, tipo }; }, mv = (n, nome, tipo) => { L[addDays(p, n)] = { nome, tipo }; };
  fx(1, 1, 'Confraternização Universal', 'nacional'); mv(-48, 'Carnaval', 'facultativo'); mv(-47, 'Carnaval', 'facultativo'); mv(-2, 'Sexta-feira Santa', 'nacional');
  fx(4, 21, 'Tiradentes', 'nacional'); fx(5, 1, 'Dia do Trabalho', 'nacional'); fx(5, 24, 'N. Sra. Auxiliadora (Goiânia)', 'municipal'); mv(60, 'Corpus Christi', 'facultativo');
  fx(9, 7, 'Independência do Brasil', 'nacional'); fx(10, 12, 'N. Sra. Aparecida', 'nacional'); fx(10, 24, 'Aniversário de Goiânia', 'municipal');
  fx(11, 2, 'Finados', 'nacional'); fx(11, 15, 'Proclamação da República', 'nacional'); fx(11, 20, 'Dia da Consciência Negra', 'nacional');
  fx(12, 24, 'Véspera de Natal', 'facultativo'); fx(12, 25, 'Natal', 'nacional'); fx(12, 31, 'Véspera de Ano-Novo', 'facultativo');
  Object.keys(PF_DECRETO).forEach(k => { if (+k.slice(0, 4) === y && !L[k]) L[k] = { nome: PF_DECRETO[k], tipo: 'facultativo' }; });
  return (_ferCache[y] = L); };
const feriado = k => feriadosDoAno(+k.slice(0, 4))[k] || null;
// pf = "pontos facultativos não são dias úteis"
const naoUtil = (k, pf) => { const w = dt(k).getDay(); if (w === 0 || w === 6) return true; const f = feriado(k); return f ? (f.tipo !== 'facultativo' || pf) : false; };
const ordemUtil = (k, pf) => { if (naoUtil(k, pf)) return 0; let n = 0; for (let d = 1; d <= +k.slice(8, 10); d++) if (!naoUtil(k.slice(0, 8) + pad(d), pf)) n++; return n; };
const pzRecMes = (y, m, pf) => { const ult = new Date(y, m + 1, 0).getDate(), out = [];
  PZ_REC.forEach(r => { let alvo = '';
    if (r.regra === 'nUtil') { let n = 0; for (let d = 1; d <= ult; d++) { const k = iso(y, m, d); if (!naoUtil(k, pf) && ++n === r.n) { alvo = k; break; } } }
    if (r.regra === 'ultimoUtil') for (let d = ult; d >= 1; d--) { const k = iso(y, m, d); if (!naoUtil(k, pf)) { alvo = k; break; } }
    if (alvo) out.push({ key: 'rec-' + r.cat + '-' + alvo, cat: r.cat, titulo: r.titulo, ini: alvo, fim: alvo, obs: r.obs, rec: true }); });
  return out; };
const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
// Banco de horas da semaninha: áreas (superintendências) e formato hh:mm
const BH_AREAS = [['SCPMA', 'SCPMA — Subsecretaria', ['SCPMA']], ['SMA', 'SMA — Monitoramento e Avaliação', ['SMA', 'GEMONIT', 'GAPPP']], ['SUPLAN', 'SUPLAN — Planejamento', ['SUPLAN', 'GEPLAN', 'GPMLP']]];
const bhArea = unid => (BH_AREAS.find(a => a[2].includes(String(unid || '').toUpperCase())) || BH_AREAS[0])[0];
const bhFmt = m => { m = Math.round(+m || 0); const neg = m < 0; m = Math.abs(m); return (neg ? '-' : '') + String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0') + 'h'; };
const bhMask = v => { const d = String(v || '').replace(/\D/g, '').replace(/^0+(?=\d{3})/, '').slice(0, 5); return d.length > 2 ? d.slice(0, -2) + ':' + d.slice(-2) : d; };
const bhParse = v => { v = String(v || '').trim().replace(/h$/i, '').replace(/\s+/g, ''); const neg = v.startsWith('-'); v = v.replace(/^[-+]/, '');
  const m = v.match(/^(\d{1,3})(?::(\d{1,2}))?$/); if (!m || (m[2] && +m[2] > 59)) return null; const t = +m[1] * 60 + +(m[2] || 0); return t ? (neg ? -t : t) : null; };
// Status de férias: banco (minúsculo) <-> tela
const FST_DB = { solicitada:'Solicitada', aprovada:'Aprovada', cancelado:'Cancelada', recusada:'Recusada' };
const FST_UI = { Solicitada:'solicitada', Aprovada:'aprovada', Cancelada:'cancelado', Recusada:'recusada' };
const PART_DB = { unidade:'unidade', todas:'todos', eu:'lista', lista:'lista' };
const PART_UI = { unidade:'unidade', todos:'todas', lista:'lista' };
const normName = s => (s || '').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ');
const sameName = (a, b) => { const x = normName(a).split(' '), z = normName(b).split(' '); return !!x[0] && (x.join(' ') === z.join(' ') || (x[0] === z[0] && x[x.length - 1] === z[z.length - 1])); };
const personFromTitle = t => String(t || '').replace(/^\s*(f[ée]rias|licen[çc]a[^-–—]*)\s*[-–—:]\s*/i, '').replace(/\s*\(.*\)\s*$/, '').trim();

// Linha da tabela "eventos" -> evento da tela
const rowToEv = r => {
  const cat = r.categoria || 'eventos', unit = toUnitId(r.unidade_responsavel);
  const t1 = String(r.inicio || '').slice(0, 5), t2 = String(r.fim || '').slice(0, 5);
  const allDay = (!t1 || t1 === '00:00') && (!t2 || t2 === '23:59');
  const ev = { id: r.id, title: r.titulo || '', desc: r.descricao || '', unit, cat, prio: r.prioridade || 'media', rep: r.repeticao || 'nenhuma',
    start: r.data, end: (r.data_fim && r.data_fim > r.data) ? r.data_fim : r.data, t1: allDay ? '' : t1, t2: allDay ? '' : t2,
    loc: r.local === '—' ? '' : (r.local || ''), resp: r.responsavel || '', part: PART_UI[r.publico_tipo] || 'unidade', dbStatus: r.status, exige: !!r.exige_aprovacao };
  if (cat === 'ferias') {
    ev.fst = FST_DB[r.status] || 'Solicitada';
    ev.person = r.responsavel || personFromTitle(r.titulo);
    ev.kind = /licen/i.test(r.titulo || '') ? 'Licença' : 'Férias';
    if (ev.fst === 'Cancelada' || ev.fst === 'Recusada') ev.status = 'cancelado';
  } else if (r.status === 'cancelado' || r.status === 'concluido') ev.status = r.status;
  return ev;
};
// Formulário da tela -> linha da tabela "eventos"
const formToRow = (fm, prev) => {
  const isF = fm.cat === 'ferias';
  let status;
  if (isF) status = prev && prev.cat === 'ferias' ? (FST_UI[prev.fst] || 'solicitada') : 'solicitada';
  else status = fm.cancel ? 'cancelado' : fm.done ? 'concluido' : 'pendente';
  return { titulo: fm.title.trim(), descricao: fm.desc || '', data: fm.d1, data_fim: fm.d2 < fm.d1 ? fm.d1 : fm.d2,
    inicio: fm.t1 || '00:00', fim: fm.t2 || '23:59', local: fm.loc || '', categoria: fm.cat, prioridade: fm.prio || 'media', status,
    repeticao: fm.rep || 'nenhuma', responsavel: fm.resp || '', unidade_responsavel: toUnitName(fm.unit), cor: UNITS[toUnitId(fm.unit)][1],
    publico_tipo: PART_DB[fm.part] || 'unidade', exige_aprovacao: !isF && !!fm.exige };
};
const recurrence = (d1, d2, rep) => {
  const span = Math.max(0, diff(d1, d2 < d1 ? d1 : d2));
  const addMonths = (s, n) => { const x = dt(s); x.setMonth(x.getMonth() + n); return isoOf(x); };
  let starts = [d1];
  if (rep === 'diaria') starts = Array.from({ length: 30 }, (_, i) => addDays(d1, i));
  else if (rep === 'semanal') starts = Array.from({ length: 12 }, (_, i) => addDays(d1, i * 7));
  else if (rep === 'mensal') starts = Array.from({ length: 12 }, (_, i) => addMonths(d1, i));
  return starts.map(s => ({ d1: s, d2: addDays(s, span) }));
};
// Pareia pessoa do organograma <-> usuário (e-mail institucional, tolerando letras repetidas, ou nome)
const squeeze = s => String(s || '').toLowerCase().replace(/(.)\1+/g, '$1');
const orgFor = (usuario, nome) => { const u = String(usuario || '').toLowerCase(), pre = o => o[4] ? o[4].split('@')[0].toLowerCase() : '';
  return ORG.find(o => pre(o) === u) || ORG.find(o => pre(o) && squeeze(pre(o)) === squeeze(u)) || (nome ? ORG.find(o => sameName(o[3], nome)) : null) || null; };
// Só endereços http(s) vão para o banco (blob:/data: valem apenas neste navegador)
// Fotos de perfil ficam em pasta privada: o banco guarda o endereço e a tela troca por um link assinado (só com login)
const FOTO_MARCA = '/storage/v1/object/public/fotos-perfil/', FOTO_SIG = {};
const fotoCaminho = u => { const i = String(u || '').indexOf(FOTO_MARCA); return i < 0 ? '' : decodeURIComponent(String(u).slice(i + FOTO_MARCA.length).split('?')[0]); };
const fotoVer = u => { const p = fotoCaminho(u); return p ? (FOTO_SIG[p] || '') : (u || ''); };
const storableUrl = u => /^https?:/i.test(u || '') ? u : '';
const errMsg = e => String((e && (e.message || e.details || e.error_description)) || e || 'erro desconhecido').slice(0, 160);

class Component extends DCLogic {
  state = { logged: false, lu: '', lp: '', lp2: '', lstep: 'login', showPw: false, remember: true, lmsg: '', view: 'inicio', agTab: 'cal', calMode: 'mes', ym: [+TODAY.slice(0, 4), +TODAY.slice(5, 7) - 1], day: TODAY, calUnits: [],
    per: 'mes', lym: [+TODAY.slice(0, 4), +TODAY.slice(5, 7) - 1], from: '', to: '', fCat: 'all', fSt: 'all', fFst: 'all', fPrio: 'all', lUnits: [], asc: true,
    uSel: 'scpma', uCat: 'all', pTab: 'unidades', q: '', unitF: 'all', person: null,
    events: [], modal: false, editId: null, viewId: null, f: null, err: false, files: [],
    prof: { cargo: '', tel: '', bday: '', mat: '', pc: '', arm: '', cpf: '', foto: '' }, profSaved: '', rail: false, nivelF: 'all',
    me: null, users: [], colTab: 'lista', cpList: [], cpLoaded: false, cpEdit: null, cpQ: '', cpCol: '', cpBusy: false, portList: [], portLoaded: false, portEdit: null, portQ: '', portBusy: false, feriasScope: {}, hier: {}, rsvpEdit: '', prazos: [], pzOff: lsGet('hub-pz-off', []), pfUtil: lsGet('hub-pz-pf', true), pzEdit: null, bh: { lanc: [], areas: {}, editores: [] }, bhOpen: '', bhIn: {},
    online: false, connecting: true, busy: false, backendProblem: '', publicProfiles: {}, presencas: {}, presencaCounts: {}, myNextId: '', myNextDone: false,
    notifs: [], notifOpen: false, toast: null, toastErr: false, saving: false, uEdit: null, myPat: null, publicByUser: {}, convEv: {}, presencaQuem: {}, np1: '', np2: '', pwBusy: false, usrTab: 'usuarios', patItens: [], patLoaded: false, patEdit: null, patQ: '', personAdm: {}, resetInfo: null, colItens: [], colLoaded: false, colQ: '', colPessoa: '', colMine: false, colEdit: null,
    seiOk: false, seiEd: false, seiAc2: { ver: [], editar: [] }, seiList: [], seiLoaded: false, seiUn: 'SMA', seiLista: 'Recebidos', seiSit: 'Pendente', seiOnde: '', seiAt: '', seiBl: '', seiSt: ['Atividade', 'Em Aberto', 'Monitorar'], seiLate: false, seiQ: '', seiPr: '', seiAc: '', seiSort: 'entrada', seiDir: -1, seiStOpen: false, seiVer: null, seiEdit: null, seiImp: null, seiBusy: false,
    docPastas: [], docArqs: [], docLoaded: false, docPasta: null, docQ: '', docBusy: false, docFolderEdit: null, docFileEdit: null, docLinkEdit: null };

  componentDidMount() {
    document.title = 'Hub SCPMA';
    this._tick = setInterval(() => { const t = todayIso(); if (t !== TODAY) { TODAY = t; this.forceUpdate(); } }, 60000);
    this.initBackend();
  }
  componentWillUnmount() { clearInterval(this._tick); clearTimeout(this._tt); this.unsubscribeRealtime(); }

  notify(msg, err) { clearTimeout(this._tt); this.setState({ toast: msg, toastErr: !!err }); this._tt = setTimeout(() => this.setState({ toast: null }), err ? 8000 : 3000); }

  // ===== Camada de dados (Supabase) =====
  sb() {
    if (this._sbTried) return this._sb;
    if (!window.supabase) return null;
    this._sbTried = true;
    try { this._sb = window.supabase.createClient(SUPA_URL, SUPA_KEY); } catch (e) { console.warn('[Hub] Falha ao criar cliente Supabase:', e); }
    return this._sb;
  }
  async ensureSb() { for (let i = 0; i < 150 && !window.supabase; i++) await new Promise(r => setTimeout(r, 100)); return this.sb(); }
  async initBackend() {
    const sb = await this.ensureSb();
    if (!sb) { this.setState({ connecting: false, online: false, backendProblem: 'A biblioteca do banco de dados não carregou (internet instável ou bloqueio de rede).' }); return; }
    try {
      const { error: pingErr } = await sb.rpc('agenda_login_status', { p_usuario: '' });
      if (pingErr) throw pingErr;
      // "Manter conectado" desmarcado: a sessão vale só enquanto esta aba estiver aberta
      let keep = true; try { keep = localStorage.getItem('hubscpma.noremember') !== '1' || sessionStorage.getItem('hubscpma.alive') === '1'; } catch (e) {}
      const { data } = await sb.auth.getSession();
      if (data && data.session) { if (keep) await this.resumeSession(data.session); else await sb.auth.signOut().catch(() => {}); }
      this.setState({ connecting: false, online: true });
    } catch (e) {
      console.warn('[Hub] Não foi possível conectar ao Supabase:', e);
      this.setState({ connecting: false, online: false, backendProblem: 'Sem conexão com o banco de dados (' + errMsg(e) + ').' });
    }
  }
  async loadUsers(sb) {
    sb = sb || this.sb();
    const { data, error } = await sb.from('usuarios_autorizados').select('nome_usuario,nome_completo,nome_organograma,unidade,nivel_acesso,senha_criada,pode_aprovar_ferias');
    if (error) throw error;
    const known = new Set((data || []).map(r => String(r.nome_usuario).toLowerCase()));
    const isUnit = v => typeof v === 'string' && !!UNIT_BY_NAME[v.trim().toUpperCase()];
    // usuario_unidades: 2ª fonte de acesso às unidades (colunas detectadas automaticamente)
    const uu = {};
    try {
      const r = await sb.from('usuario_unidades').select('*');
      if (!r.error && r.data) r.data.forEach(row => {
        let key = row.nome_usuario || row.usuario || null;
        if (!key) for (const v of Object.values(row)) if (typeof v === 'string' && known.has(v.toLowerCase())) { key = v; break; }
        let un = isUnit(row.unidade) ? row.unidade : isUnit(row.sigla) ? row.sigla : null;
        if (!un) for (const v of Object.values(row)) if (isUnit(v)) { un = v; break; }
        if (key && un) (uu[String(key).toLowerCase()] = uu[String(key).toLowerCase()] || []).push(un);
      });
    } catch (e) {}
    const users = (data || []).map(r => {
      const admin = r.nivel_acesso === 'admin', units = new Set();
      if (r.unidade) units.add(toUnitName(r.unidade));
      (uu[String(r.nome_usuario).toLowerCase()] || []).forEach(u => units.add(toUnitName(u)));
      return { nome: r.nome_completo || r.nome_usuario, usuario: r.nome_usuario, acesso: admin ? 'Todas as unidades' : ([...units].join(', ') || 'SCPMA'), nivel: admin ? 'admin' : 'editor', unid: r.unidade ? toUnitName(r.unidade) : '', senhaCriada: !!r.senha_criada, nomeOrg: (r.nome_organograma || '').trim() };
    }).sort((a, b) => a.nome.localeCompare(b.nome, 'pt'));
    if (users.length) this.setState(st => ({ users, me: st.me ? (users.find(x => x.usuario === st.me.usuario) || st.me) : st.me }));
    await this.loadFeriasScope(sb);
  }
  async loadFeriasScope(sb) {
    try {
      const { data, error } = await (sb || this.sb()).from('aprovadores_ferias_escopo').select('nome_usuario,unidade');
      if (error) throw error;
      const map = {}; (data || []).forEach(r => { const k = String(r.nome_usuario).toLowerCase(); (map[k] = map[k] || []).push(String(r.unidade).trim().toUpperCase()); });
      this.setState({ feriasScope: map });
    } catch (e) { console.warn('[Hub] Erro ao carregar escopo de férias:', errMsg(e)); }
    try { // quem está acima de quem (mesma regra do banco: agenda_pode_aprovar_pessoa)
      const { data, error } = await (sb || this.sb()).from('hierarquia_superiores').select('nome_usuario,superior');
      if (error) throw error;
      const hier = {}; (data || []).forEach(r => { const k = String(r.nome_usuario).toLowerCase(); (hier[k] = hier[k] || []).push(String(r.superior).toLowerCase()); });
      this.setState({ hier });
    } catch (e) { console.warn('[Hub] Erro ao carregar hierarquia:', errMsg(e)); }
  }
  // ===== Banco de horas da semaninha (lançado pelos assessores de cada área) =====
  async loadBH() {
    try {
      const sb = this.sb();
      const [l, a, e] = await Promise.all([
        sb.from('banco_horas_lancamentos').select('id,nome_usuario,minutos,banco,criado_em,criado_por').order('id'),
        sb.from('banco_horas_areas').select('area,atualizado_ate,atualizado_por'),
        sb.from('banco_horas_editores').select('nome_usuario,area')]);
      if (l.error) throw l.error; if (a.error) throw a.error; if (e.error) throw e.error;
      const areas = {}; (a.data || []).forEach(r => { areas[r.area] = r; });
      this.setState({ bh: { lanc: l.data || [], areas, editores: e.data || [] } });
    } catch (x) { console.warn('[Hub] Erro ao carregar banco de horas:', errMsg(x)); }
  }
  // ===== Prazos (calendário de datas) =====
  async loadPrazos() {
    try { const { data, error } = await this.sb().from('prazos').select('id,categoria,titulo,data,data_fim,quem,etapa,obs').order('data'); if (error) throw error;
      this.setState({ prazos: (data || []).map(r => ({ key: 'pz-' + r.id, id: r.id, cat: PZ_CATS[r.categoria] ? r.categoria : 'outro', titulo: r.titulo, ini: r.data, fim: r.data_fim && r.data_fim >= r.data ? r.data_fim : r.data, quem: r.quem || '', etapa: r.etapa || '', obs: r.obs || '' })) }); }
    catch (e) { console.warn('[Hub] Erro ao carregar prazos:', errMsg(e)); }
  }
  // prazos (do banco + recorrentes) que tocam o intervalo [a, b], já filtrados
  prazosEntre(a, b) {
    const s = this.state, off = s.pzOff || [], pf = s.pfUtil !== false, out = s.prazos.filter(p => p.ini <= b && p.fim >= a);
    for (let d = new Date(+a.slice(0, 4), +a.slice(5, 7) - 1, 1); isoOf(d) <= b; d = new Date(d.getFullYear(), d.getMonth() + 1, 1))
      pzRecMes(d.getFullYear(), d.getMonth(), pf).forEach(r => { if (r.ini >= a && r.ini <= b) out.push(r); });
    return out.filter(p => !off.includes(p.cat)).sort((x, y) => x.ini.localeCompare(y.ini) || (x.rec ? 1 : 0) - (y.rec ? 1 : 0) || String(x.titulo).localeCompare(String(y.titulo)));
  }
  pzOpen(p, dia) { const c = this.cu(); if (!c || !c.admin) return;
    this.setState({ pzEdit: p ? { id: p.id, cat: p.cat, titulo: p.titulo, ini: p.ini, fim: p.fim !== p.ini ? p.fim : '', quem: p.quem, etapa: p.etapa, obs: p.obs, conf: false }
      : { cat: 'outro', titulo: '', ini: dia || this.state.day || TODAY, fim: '', quem: '', etapa: '', obs: '', conf: false } }); }
  async pzSave() {
    const e = this.state.pzEdit; if (!e) return;
    const titulo = (e.titulo || '').trim();
    if (!titulo) return this.notify('Escreva o que acontece nessa data.', true);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(e.ini || '')) return this.notify('Informe a data.', true);
    if (e.fim && e.fim < e.ini) return this.notify('A data final precisa ser depois da inicial.', true);
    const row = { categoria: PZ_FORM.includes(e.cat) ? e.cat : 'outro', titulo, data: e.ini, data_fim: e.fim || null, quem: (e.quem || '').trim() || null, etapa: (e.etapa || '').trim() || null, obs: (e.obs || '').trim() || null, atualizado_em: new Date().toISOString() };
    try { const q = e.id ? this.sb().from('prazos').update(row).eq('id', e.id) : this.sb().from('prazos').insert(row); const { error } = await q; if (error) throw error;
      const off = (this.state.pzOff || []).filter(x => x !== row.categoria); lsSet('hub-pz-off', off);
      this.setState({ pzEdit: null, pzOff: off, day: e.ini, ym: [+e.ini.slice(0, 4), +e.ini.slice(5, 7) - 1] }); await this.loadPrazos(); this.notify(e.id ? 'Prazo atualizado.' : 'Prazo inserido.'); }
    catch (x) { this.notify('Erro ao salvar o prazo: ' + errMsg(x), true); }
  }
  async pzDel() {
    const e = this.state.pzEdit; if (!e || !e.id) return;
    if (!e.conf) return this.setState({ pzEdit: { ...e, conf: true } });
    try { const { error } = await this.sb().from('prazos').delete().eq('id', e.id); if (error) throw error; this.setState({ pzEdit: null }); await this.loadPrazos(); this.notify('Prazo excluído.'); }
    catch (x) { this.notify('Erro ao excluir: ' + errMsg(x), true); }
  }
  bhEditor(area) { const c = this.cu(); return !!c && (this.state.bh.editores || []).some(r => r.area === area && String(r.nome_usuario).toLowerCase() === String(c.usuario).toLowerCase()); }
  async setBH(usuario, banco) {
    const k = usuario + '|' + banco, v = String((this.state.bhIn || {})[k] ?? '').trim();
    const min = v === '' || /^0+:?0*$/.test(v) ? 0 : bhParse(v);
    if (min == null || min < 0) return this.notify('Digite as horas só com números (ex.: 523 = 05:23). Os minutos vão até 59.', true);
    try {
      const { error } = await this.sb().rpc('agenda_bh_definir', { p_usuario: usuario, p_minutos: min, p_banco: banco });
      if (error) throw error;
      this.setState(st => { const b = { ...st.bhIn }; delete b[k]; return { bhIn: b }; });
      await this.loadBH(); this.notify('Bancão ' + banco + ' atualizado: ' + bhFmt(min) + '.');
    } catch (x) { this.notify('Erro ao salvar as horas: ' + errMsg(x), true); }
  }
  async setBHDate(area, data) {
    try { const c = this.cu(); const { error } = await this.sb().from('banco_horas_areas').update({ atualizado_ate: data || null, atualizado_por: c ? c.usuario : null, atualizado_em: new Date().toISOString() }).eq('area', area); if (error) throw error; await this.loadBH(); }
    catch (x) { this.notify('Erro ao salvar a data: ' + errMsg(x), true); }
  }
  superioresDe(usuario) { // chefes, chefes dos chefes e quem está no mesmo nível por substituição
    const h = this.state.hier || {}, out = new Set(), fila = [String(usuario || '').toLowerCase()];
    while (fila.length) (h[fila.shift()] || []).forEach(x => { if (!out.has(x)) { out.add(x); fila.push(x); } });
    return out;
  }
  async loadEvents() {
    const sb = this.sb(); if (!sb) return 'fail';
    // O Supabase devolve no máximo 1000 linhas por consulta: busca em páginas.
    const PAGE = 1000;
    const fetchAll = async () => {
      let all = [];
      for (let from = 0; ; from += PAGE) {
        const { data, error } = await sb.from('eventos').select('*').is('removido_em', null)
          .order('data', { ascending: true }).order('inicio', { ascending: true }).order('id', { ascending: true }).range(from, from + PAGE - 1);
        if (error) return { error };
        all = all.concat(data || []);
        if (!data || data.length < PAGE) break;
      }
      return { data: all };
    };
    let res = await fetchAll();
    if (res.error) { try { await sb.auth.refreshSession(); } catch (e) {} res = await fetchAll(); }
    if (res.error) {
      const er = res.error, auth = er.status === 401 || er.code === 'PGRST301' || /jwt/i.test(String(er.message || ''));
      console.warn('[Hub] Erro ao carregar eventos:', errMsg(er));
      if (!auth) this.notify('Não foi possível carregar os eventos. Atualize a página (F5) e tente de novo.', true);
      return auth ? 'auth' : 'fail';
    }
    const evsNew = res.data.map(rowToEv);
    this.setState({ events: evsNew });
    this.loadPresencaCounts();
    this.computeMyNext(evsNew);
    return 'ok';
  }
  async loadPresencaCounts() {
    try {
      const { data, error } = await this.sb().from('evento_presencas').select('evento_id,resposta,nome_usuario');
      if (error) throw error;
      const m = {}, quem = {}; (data || []).forEach(r => { if (r.resposta === 'confirmado') { m[r.evento_id] = (m[r.evento_id] || 0) + 1; (quem[r.evento_id] = quem[r.evento_id] || []).push(r.nome_usuario); } });
      this.setState({ presencaCounts: m, presencaQuem: quem });
    } catch (e) { console.warn('[Hub] Erro ao contar presenças:', errMsg(e)); }
  }
  // "Próximo evento" do início: o primeiro da agenda DE QUEM ESTÁ LOGADO (confirmou, ou é do público do evento e não recusou).
  // Eventos que exigem aprovação (folga semaninha) só entram quando a pessoa confirmou e o superior não recusou.
  async computeMyNext(evs, tent) {
    if (this._mnBusy) { this._mnAgain = evs || true; return; }
    const c = this.cu();
    if (!c) { if ((tent || 0) < 8) setTimeout(() => this.computeMyNext(evs, (tent || 0) + 1), 600); return; }
    this._mnBusy = true;
    try {
      const { data, error } = await this.sb().from('evento_presencas').select('evento_id,resposta,aprovacao').eq('nome_usuario', c.usuario); if (error) throw error;
      const resp = {}; (data || []).forEach(r => { resp[r.evento_id] = r; });
      const cand = (Array.isArray(evs) ? evs : this.state.events).filter(e => e.cat !== 'ferias' && e.end >= TODAY && e.status !== 'cancelado' && e.status !== 'concluido').sort((a, b) => (a.start || TODAY).localeCompare(b.start || TODAY));
      let pick = '', tries = 0;
      for (const e of cand) {
        const r = resp[e.id];
        if (r && r.resposta !== 'confirmado') continue;
        if (r && r.resposta === 'confirmado') { if (e.exige && r.aprovacao === 'recusada') continue; pick = e.id; break; }
        if (e.exige) continue;
        if (++tries > 20) break;
        if ((await this.publicoDoEvento(e.id)).includes(c.usuario)) { pick = e.id; break; }
      }
      this.setState({ myNextId: pick, myNextDone: true });
    } catch (e) { console.warn('[Hub] Erro ao calcular seu próximo evento:', errMsg(e)); }
    finally { this._mnBusy = false; if (this._mnAgain) { const a = this._mnAgain; this._mnAgain = null; this.computeMyNext(Array.isArray(a) ? a : undefined); } }
  }
  async loadPresencas(id) {
    try { const { data, error } = await this.sb().from('evento_presencas').select('nome_usuario,resposta,aprovacao').eq('evento_id', id); if (error) throw error; this.setState(s => ({ presencas: { ...s.presencas, [id]: data || [] } })); }
    catch (e) { console.warn('[Hub] Erro ao carregar presenças:', errMsg(e)); }
  }
  findUser(usuario) { const u = String(usuario || '').trim().toLowerCase(); return this.state.users.find(x => x.usuario.toLowerCase() === u); }
  async resumeSession(session) {
    try { await this.loadUsers(); } catch (e) { console.warn('[Hub] Erro ao carregar usuários:', errMsg(e)); }
    const sv = this.findUser(((session.user && session.user.email) || '').split('@')[0]);
    if (!sv) return;
    const st = await this.loadEvents();
    await this.loadOrgContacts();
    if (st === 'auth') { await this.sb().auth.signOut().catch(() => {}); this.setState({ lmsg: 'err:Sua sessão expirou. Entre novamente com seu usuário e senha.' }); return; }
    this.enter(sv);
  }
  async afterLogin(sv) {
    try { if (this.state.remember) localStorage.removeItem('hubscpma.noremember'); else { localStorage.setItem('hubscpma.noremember', '1'); sessionStorage.setItem('hubscpma.alive', '1'); } } catch (e) {}
    await this.loadEvents();
    await this.loadOrgContacts();
    this.enter(sv);
  }
  // Organograma e contatos (só para quem fez login): monta o ORG e preenche e-mail, celular e aniversário
  async loadOrgContacts() {
    try {
      const { data: org, error: eo } = await this.sb().from('organograma').select('id,superior_id,cargo,nome,foto,substitui,nota').order('ordem');
      if (eo) throw eo;
      ORG.length = 0; Object.keys(SUBSTITUI).forEach(k => delete SUBSTITUI[k]); SUBST_IDS.clear();
      (org || []).forEach(r => {
        ORG.push([r.id, r.superior_id, r.cargo || '', r.nome, '', '', r.foto && /^data:/.test(r.foto) ? blobUrl(r.foto) : (r.foto || ''), '']);
        if (r.substitui) { SUBSTITUI[r.substitui] = { por: r.id, nota: r.nota || '' }; SUBST_IDS.add(r.id); } });
    } catch (e) { console.warn('[Hub] Erro ao carregar o organograma:', errMsg(e)); }
    try {
      const { data, error } = await this.sb().from('organograma_contatos').select('org_id,email,telefone,aniversario');
      if (error) throw error;
      (data || []).forEach(r => { const o = ORG.find(x => x[0] === r.org_id); if (o) { o[4] = r.email || ''; o[5] = r.telefone || ''; o[7] = r.aniversario || ''; } });
      this.setState({ orgContactsAt: Date.now() });
    } catch (e) { console.warn('[Hub] Erro ao carregar contatos do organograma:', errMsg(e)); }
  }
  clearOrgContacts() { Object.keys(FOTO_SIG).forEach(k => delete FOTO_SIG[k]); ORG.length = 0; Object.keys(SUBSTITUI).forEach(k => delete SUBSTITUI[k]); SUBST_IDS.clear(); } // ao sair, nada do organograma fica na memória
  enter(sv) {
    this.setState({ me: sv, logged: true, view: 'inicio', lp: '', lp2: '', lstep: 'login', lmsg: '', busy: false, uSel: this.cu(sv).unit });
    this.postLogin(sv);
  }
  async postLogin(sv) {
    await this.loadFeriasScope(); // a tabela de aprovadores só é legível depois do login
    await this.loadBH();
    await this.loadSeiAcesso();
    await this.loadPrazos();
    await this.loadProfile(sv);
    await this.loadPublicProfiles();
    await this.loadNotifs(sv);
    await this.generateReminders(sv);
    this.subscribeRealtime();
  }
  subscribeRealtime() {
    const sb = this.sb(); if (!sb || this._rt) return;
    try {
      const reload = () => { clearTimeout(this._rtD); this._rtD = setTimeout(() => this.loadEvents(), 250); };
      this._rt = sb.channel('hub-scpma-rt')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'eventos' }, reload)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'evento_presencas' }, () => { this.loadPresencaCounts(); if (this.state.viewId) this.loadPresencas(this.state.viewId); })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'notificacoes' }, () => this.loadNotifs())
        .on('postgres_changes', { event: '*', schema: 'public', table: 'perfis' }, () => { clearTimeout(this._rtP); this._rtP = setTimeout(() => this.loadPublicProfiles(), 300); })
        .subscribe();
    } catch (e) { console.warn('[Hub] Realtime indisponível:', errMsg(e)); }
  }
  unsubscribeRealtime() { try { if (this._rt && this.sb()) this.sb().removeChannel(this._rt); } catch (e) {} this._rt = null; }

  // ===== Login =====
  async doLogin() {
    const s = this.state;
    if (s.busy) return;
    const lu = s.lu.trim().split('@')[0].toLowerCase();
    if (!lu) return this.setState({ lmsg: 'err:Informe seu usuário.' });
    if (s.connecting) return this.setState({ lmsg: 'err:Conectando ao banco de dados… aguarde alguns segundos e tente de novo.' });
    if (!s.online) return this.setState({ lmsg: 'err:' + (s.backendProblem || 'Sem conexão com o banco de dados.') + ' Verifique a internet/VPN e atualize a página (Ctrl+F5).' });
    const sb = this.sb();
    // A lista de usuários só é lida depois do login; antes, o banco responde apenas se este usuário existe
    let stt = null;
    try { const { data, error } = await sb.rpc('agenda_login_status', { p_usuario: lu }); if (error) throw error; stt = (data || [])[0] || null; }
    catch (e) { return this.setState({ lmsg: 'err:Erro ao verificar o usuário: ' + errMsg(e) }); }
    if (!stt || !stt.existe) return this.setState({ lmsg: 'err:Usuário não encontrado. Verifique com o administrador.' });
    const sv = { usuario: lu, senhaCriada: !!stt.senha_criada };
    const entrar = async () => {
      await this.loadUsers();
      const me = this.findUser(lu);
      if (!me) { await sb.auth.signOut().catch(() => {}); this.setState({ busy: false, lmsg: 'err:Não foi possível carregar seus dados de acesso. Tente novamente.' }); return false; }
      await this.afterLogin(me);
      return true;
    };
    if (!sv.senhaCriada && s.lstep !== 'create') return this.setState({ lstep: 'create', lp2: '', lmsg: 'ok:Primeiro acesso: escolha uma senha com pelo menos 8 caracteres, contendo letras e números, e repita-a para confirmar.' });
    if (s.lstep === 'create') {
      // Regras iguais às do Supabase Auth (mínimo 8, letras e números)
      if ((s.lp || '').length < 8 || !/[A-Za-z]/.test(s.lp) || !/\d/.test(s.lp)) return this.setState({ lmsg: 'err:A senha deve ter pelo menos 8 caracteres, com letras e números.' });
      if (s.lp !== s.lp2) return this.setState({ lmsg: 'err:As senhas não conferem.' });
      this.setState({ busy: true, lmsg: '' });
      try {
        const email = authEmail(sv.usuario);
        const { data, error } = await sb.auth.signUp({ email, password: s.lp, options: { data: { nome_usuario: sv.usuario } } });
        if (error) return this.setState({ busy: false, lmsg: 'err:' + (/password/i.test(error.message) ? 'Senha fora das regras: use pelo menos 8 caracteres, com letras e números.' : /database error|não autorizado/i.test(error.message) ? 'Este usuário não está autorizado a criar conta. Fale com um administrador.' : error.message) });
        try { await sb.from('usuarios_autorizados').update({ senha_criada: true }).eq('nome_usuario', sv.usuario); } catch (e) { console.warn('[Hub] senha_criada não atualizado:', e); }
        if (!data.session) {
          const r = await sb.auth.signInWithPassword({ email, password: s.lp });
          if (r.error) return this.setState({ busy: false, lmsg: 'err:Senha criada, mas o e-mail exige confirmação. Desative "Confirm email" no Supabase.' });
        }
        if (await entrar()) this.notify('Senha criada. Bem-vindo(a)!');
      } catch (e) { this.setState({ busy: false, lmsg: 'err:Erro ao criar senha: ' + errMsg(e) }); }
      return;
    }
    if (!s.lp) return this.setState({ lmsg: 'err:Informe sua senha.' });
    this.setState({ busy: true, lmsg: '' });
    try {
      const { error } = await sb.auth.signInWithPassword({ email: authEmail(sv.usuario), password: s.lp });
      if (error) return this.setState({ busy: false, lmsg: 'err:Senha incorreta.' });
      await entrar();
    } catch (e) { this.setState({ busy: false, lmsg: 'err:Erro ao entrar: ' + errMsg(e) }); }
  }
  doLogout() {
    this.unsubscribeRealtime();
    const sb = this.sb(); if (sb) sb.auth.signOut().catch(() => {});
    try { sessionStorage.removeItem('hubscpma.alive'); } catch (e) {}
    this.clearOrgContacts();
    this.setState({ logged: false, me: null, users: [], events: [], notifs: [], myNextId: '', myNextDone: false, lu: '', lp: '', lp2: '', lstep: 'login', lmsg: '', busy: false, modal: false, viewId: null, person: null, notifOpen: false, seiOk: false, seiEd: false, seiAc2: { ver: [], editar: [] }, seiList: [], seiLoaded: false, seiVer: null, seiEdit: null, seiImp: null });
  }

  // ===== Permissões =====
  cu(sv) {
    sv = sv || this.state.me;
    if (!sv) return null;
    const admin = sv.nivel === 'admin';
    const home = sv.acesso === 'Todas as unidades' ? ['scpma'] : sv.acesso.split(',').map(x => UNIT_BY_NAME[x.trim().toUpperCase()]).filter(Boolean);
    let editUnits;
    if (admin || sv.acesso === 'Todas as unidades') editUnits = 'all';
    else if (sv.nivel === 'viewer') editUnits = [];
    else {
      // Só o "hub" do grupo (SMA, SUPLAN) libera as gerências abaixo dele.
      const set = new Set(home);
      [['sma', 'gemonit', 'gappp'], ['suplan', 'geplan', 'gpmlp']].forEach(g => { if (set.has(g[0])) g.forEach(u => set.add(u)); });
      editUnits = [...set];
    }
    const feriasUnits = (this.state.feriasScope[String(sv.usuario).toLowerCase()] || []);
    const op = orgFor(sv.usuario, sv.nome);
    return { name: sv.nome, usuario: sv.usuario, admin, editUnits, feriasUnits, unit: home[0] || 'scpma', org: op || null,
      canCreate: editUnits === 'all' || editUnits.length > 0 };
  }
  canEdit(e) { const c = this.cu(); return !!c && (c.editUnits === 'all' || c.editUnits.includes(e.unit)); }
  // Aprovar/recusar férias: só quem está em aprovadores_ferias_escopo para a unidade (ser administrador não basta)
  canApprove(e) {
    const c = this.cu(); if (!c || e.cat !== 'ferias') return false;
    const n = String(e.resp || '').trim().toLowerCase(), unid = UNITS[e.unit][0];
    const p = n && this.state.users.find(x => String(x.nome || '').trim().toLowerCase() === n || String(x.nomeOrg || '').trim().toLowerCase() === n);
    if (p) return this.canApprovePessoa(p.usuario, unid);
    return c.feriasUnits.includes(unid) && n !== String(c.name || '').trim().toLowerCase();
  }

  // ===== Perfil =====
  async loadProfile(sv) {
    const c = this.cu(sv), o = c && c.org;
    const prof = { cargo: o ? o[2] : '', tel: o ? o[5] : '', bday: o ? o[7] : '', mat: '', pc: '', arm: '', cpf: '', foto: o ? o[6] : '' };
    this.setState({ prof, profSaved: '', myPat: null });
    if (c && c.admin) this.loadPatrimonio(c.usuario).then(myPat => this.setState({ myPat })).catch(e => console.warn('[Hub] Erro ao carregar patrimônio:', errMsg(e)));
    try {
      const { data: u } = await this.sb().auth.getUser(); if (!u || !u.user) return;
      const { data } = await this.sb().from('perfis').select('cargo,cpf,matricula,data_nascimento,nome_computador,armario,telefone,foto_url,atualizado_em').eq('id', u.user.id).maybeSingle();
      if (!data) return;
      const pick = (v, d) => (v != null && v !== '') ? v : d;
      this.setState({ prof: { cargo: pick(data.cargo, prof.cargo), tel: pick(data.telefone, prof.tel), bday: pick(data.data_nascimento, prof.bday), mat: pick(data.matricula, ''), pc: pick(data.nome_computador, ''), arm: pick(data.armario, ''), cpf: pick(data.cpf, ''), foto: pick(data.foto_url, prof.foto) },
        profSaved: (this.assinarFotos([data.foto_url]), data.atualizado_em) ? 'Última atualização: ' + new Date(data.atualizado_em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '' });
    } catch (e) { console.warn('[Hub] Erro ao carregar perfil:', errMsg(e)); }
  }
  async saveProfile(extra) {
    const c = this.cu(); if (!c) return;
    const p = this.state.prof;
    const row = { nome_completo: c.name, unidade_lotacao: UNITS[c.unit][0], email: c.org ? c.org[4] : '', cargo: p.cargo || '', telefone: p.tel || '', data_nascimento: p.bday || '', matricula: p.mat || '', nome_computador: p.pc || '', armario: p.arm || '', cpf: p.cpf || '', foto_url: storableUrl(p.foto), ...(extra || {}), atualizado_em: new Date().toISOString() };
    try {
      const { data: u } = await this.sb().auth.getUser(); if (!u || !u.user) throw new Error('sessão expirada');
      const { error } = await this.sb().from('perfis').upsert({ id: u.user.id, ...row }, { onConflict: 'id' });
      if (error) throw error;
      if (!extra && c.admin && this.state.myPat) await this.savePatrimonio(c.usuario, this.state.myPat);
      this.setState({ profSaved: 'Salvo agora · ' + new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) });
      this.loadPublicProfiles();
      if (!extra) this.notify('Perfil salvo.');
    } catch (e) { console.warn('[Hub] Erro ao salvar perfil:', e); this.notify('Erro ao salvar no banco: ' + errMsg(e), true); }
  }
  async uploadPhoto(file) {
    try {
      const { data: u } = await this.sb().auth.getUser(); if (!u || !u.user) throw new Error('sessão expirada');
      const path = u.user.id + '/avatar.' + ((file.name.split('.').pop() || 'jpg').toLowerCase());
      const { error } = await this.sb().storage.from('fotos-perfil').upload(path, file, { upsert: true, contentType: file.type });
      if (error) throw error;
      const { data: pub } = this.sb().storage.from('fotos-perfil').getPublicUrl(path);
      const url = pub && pub.publicUrl ? pub.publicUrl + '?t=' + Date.now() : '';
      if (url) { delete FOTO_SIG[path]; await this.assinarFotos([url]); this.setState(st => ({ prof: { ...st.prof, foto: url } })); await this.saveProfile({ foto_url: url }); this.notify('Foto atualizada.'); }
    } catch (e) { console.warn('[Hub] Upload de foto falhou:', e); this.notify('Não foi possível enviar a foto: ' + errMsg(e), true); }
  }
  // ===== Processos SEI =====
  async loadSeiAcesso() {
    try { const { data, error } = await this.sb().rpc('agenda_sei_acesso'); if (error) throw error;
      const ord = L => SEI_UNIDS.filter(u => (L || []).includes(u)).concat((L || []).filter(u => !SEI_UNIDS.includes(u)));
      const ver = ord(data && data.ver), editar = ord(data && data.editar);
      this.setState(st => ({ seiAc2: { ver, editar }, seiOk: ver.length > 0, seiEd: editar.length > 0, seiUn: ver.includes(st.seiUn) ? st.seiUn : (ver[0] || 'SMA') })); }
    catch (e) { console.warn('[Hub] Erro ao verificar acesso aos processos SEI:', errMsg(e)); this.setState({ seiOk: false, seiEd: false, seiAc2: { ver: [], editar: [] } }); }
  }
  seiPode(u) { return (this.state.seiAc2.editar || []).includes(u); }
  async loadSei() {
    try {
      const L = []; let de = 0;
      for (;;) { const { data, error } = await this.sb().from('processos_sei').select('*').order('id').range(de, de + 999); if (error) throw error; L.push(...(data || [])); if (!data || data.length < 1000) break; de += 1000; }
      this.setState({ seiList: L, seiLoaded: true });
    } catch (e) { console.warn('[Hub] Erro ao carregar processos SEI:', errMsg(e)); this.setState({ seiLoaded: true }); this.notify('Não foi possível carregar os processos: ' + errMsg(e), true); }
  }
  seiNovo() { const s = this.state, un = this.seiPode(s.seiUn) ? s.seiUn : (s.seiAc2.editar || [])[0]; if (!un) return;
    this.setState({ seiVer: null, seiEdit: { id: null, unidade: un, lista: seiSupM(un) ? s.seiLista : '', numero: '', entrada: todayIso(), assunto: '', interessado: '', prioridade: seiSupM(un) ? '' : 'Média', prazo: '', prazo_obs: '', saida: '', atribuido: '',
      status: seiSupM(un) ? 'Pendente' : 'Em Aberto', acompanhamento: '', o_que_fazer: '', observacao: '', bloco: '', sei_url: '', conf: false } }); }
  seiEditar(r) { if (!this.seiPode(r.unidade)) return; this.setState({ seiVer: null, seiEdit: { ...r, lista: r.lista || '', entrada: r.entrada || '', prazo: r.prazo || '', saida: r.saida || '', o_que_fazer: r.o_que_fazer || '', observacao: r.observacao || '', bloco: r.bloco || '', sei_url: r.sei_url || '', conf: false } }); }
  async seiSalvar() {
    const f = this.state.seiEdit; if (!f || this.state.seiBusy || !this.seiPode(f.unidade)) return;
    const numero = String(f.numero || '').trim(), assunto = String(f.assunto || '').trim(), sup = seiSupM(f.unidade), lista = sup ? (SEI_ABAS[f.lista] ? f.lista : 'Recebidos') : '';
    if (!numero) return this.notify('Informe o número do processo.', true);
    if (!assunto) return this.notify('Informe o assunto.', true);
    const url = toUrl(f.sei_url); if (String(f.sei_url || '').trim() && !url) return this.notify('O link do SEI precisa ser um endereço da internet (http:// ou https://).', true);
    const dup = this.state.seiList.find(r => r.unidade === f.unidade && (r.lista || '') === lista && r.numero === numero && r.id !== f.id);
    if (dup) return this.notify('Processo já existente na unidade (' + f.unidade + (lista ? ' · ' + lista : '') + ').', true);
    const status = sup ? (f.status === 'Concluído' ? 'Concluído' : 'Pendente') : (SEI_ORDEM.includes(f.status) ? f.status : 'Em Aberto');
    const row = { unidade: f.unidade, lista, numero, assunto, entrada: f.entrada || null, interessado: (f.interessado || '').trim(), prioridade: sup ? (f.prioridade || '') : (f.prioridade || ''), prazo: f.prazo || null, prazo_obs: f.prazo ? '' : (f.prazo_obs || '').trim(),
      saida: f.saida || null, atribuido: (f.atribuido || '').trim(), status, acompanhamento: (f.acompanhamento || '').trim(), o_que_fazer: (f.o_que_fazer || '').trim(), observacao: (f.observacao || '').trim(), bloco: (f.bloco || '').trim(), sei_url: url };
    this.setState({ seiBusy: true });
    try {
      const q = f.id ? this.sb().from('processos_sei').update(row).eq('id', f.id) : this.sb().from('processos_sei').insert(row);
      const { error } = await q; if (error) throw error;
      this.setState({ seiEdit: null, seiUn: f.unidade, ...(lista ? { seiLista: lista } : {}) }); await this.loadSei(); this.notify(f.id ? 'Processo atualizado.' : 'Processo cadastrado.');
    } catch (e) { console.warn('[Hub] Erro ao salvar processo:', e); this.notify('Não foi possível salvar: ' + errMsg(e), true); }
    this.setState({ seiBusy: false });
  }
  async seiExcluir() {
    const f = this.state.seiEdit; if (!f || !f.id || !this.seiPode(f.unidade)) return;
    if (!f.conf) return this.setState({ seiEdit: { ...f, conf: true } });
    try { const { error } = await this.sb().from('processos_sei').delete().eq('id', f.id); if (error) throw error;
      this.setState({ seiEdit: null }); await this.loadSei(); this.notify('Processo excluído.'); }
    catch (e) { this.notify('Não foi possível excluir: ' + errMsg(e), true); }
  }
  // Importar planilha (.xlsx, .xls ou .csv): lê, mostra o resumo e só grava depois da confirmação
  async seiLerPlanilha(file) {
    const imp = this.state.seiImp; if (!imp || !file) return;
    this.setState({ seiImp: { ...imp, lendo: true, res: null, erro: '', arquivo: file.name } });
    try {
      if (!window.XLSX) await carregarScript(XLSX_URL);
      const wb = XLSX.read(await file.arrayBuffer(), { type: 'array', cellDates: true });
      if (seiSupM(imp.unidade)) return this.seiLerSup(wb, imp);
      let melhor = null;
      wb.SheetNames.forEach(nome => {
        const linhas = XLSX.utils.sheet_to_json(wb.Sheets[nome], { header: 1, raw: true, defval: '' });
        for (let h = 0; h < Math.min(20, linhas.length); h++) {
          const col = {}, usados = new Set();
          linhas[h].forEach((c, i) => { const t = semAcento(c).replace(/\s+/g, ' ').trim(); if (!t) return;
            const m = SEI_CAMPOS.find(([k, re]) => !usados.has(k) && re.test(t)); if (m) { col[m[0]] = i; usados.add(m[0]); } });
          if (col.numero == null || (col.assunto == null && col.status == null)) continue;
          const nDados = linhas.length - h - 1;
          if (!melhor || nDados > melhor.linhas.length - melhor.h - 1) melhor = { nome, linhas, h, col, cab: linhas[h] };
          break;
        }
      });
      if (!melhor) throw new Error('Não encontrei as colunas. A planilha precisa ter, no cabeçalho, pelo menos "Processo" e "Assunto" (ou "Status").');
      const { linhas, h, col } = melhor, pega = (l, k) => col[k] == null ? '' : l[col[k]];
      const vistos = {}, semStatus = []; let repetidos = 0;
      linhas.slice(h + 1).forEach(l => {
        let n = pega(l, 'numero'); n = typeof n === 'number' ? n.toFixed(0) : String(n || '').trim();
        if (!/\d{5}/.test(n)) return;
        const prazoBruto = pega(l, 'prazo'), prazo = seiData(prazoBruto), saida = seiData(pega(l, 'saida'));
        let st = seiStatus(pega(l, 'status'), saida); if (!st) { semStatus.push(String(pega(l, 'status'))); st = 'Em Aberto'; }
        if (vistos[n]) repetidos++;
        vistos[n] = { unidade: imp.unidade, lista: '', numero: n, entrada: seiData(pega(l, 'entrada')) || null, assunto: String(pega(l, 'assunto') || '').trim(), interessado: String(pega(l, 'interessado') || '').trim(),
          prioridade: seiPrior(pega(l, 'prioridade')), prazo: prazo || null, prazo_obs: prazo ? '' : String(prazoBruto instanceof Date ? '' : prazoBruto || '').trim(), saida: saida || null,
          atribuido: String(pega(l, 'atribuido') || '').trim(), status: st, acompanhamento: String(pega(l, 'acompanhamento') || '').trim(), o_que_fazer: '', observacao: '', bloco: '' };
      });
      const rows = Object.values(vistos);
      if (!rows.length) throw new Error('Nenhum número de processo encontrado na coluna "' + melhor.cab[col.numero] + '".');
      const existentes = new Set(this.state.seiList.filter(r => r.unidade === imp.unidade && !r.lista).map(r => r.numero));
      const porSt = SEI_ORDEM.map(st => st + ': ' + rows.filter(r => r.status === st).length).join(' · ');
      const reconhecidas = Object.keys(SEI_ROTULO).filter(k => col[k] != null).map(k => SEI_ROTULO[k] + ' ← "' + String(melhor.cab[col[k]]).trim() + '"');
      const faltam = Object.keys(SEI_ROTULO).filter(k => col[k] == null).map(k => SEI_ROTULO[k]);
      this._seiRows = rows;
      this.setState(st => st.seiImp ? { seiImp: { ...st.seiImp, lendo: false, res: { total: rows.length, novos: rows.filter(r => !existentes.has(r.numero)).length, atualiza: rows.filter(r => existentes.has(r.numero)).length,
        porSt, reconhecidas, faltam, repetidos, semStatus: [...new Set(semStatus)].slice(0, 6), aba: melhor.nome } } } : null);
    } catch (e) { console.warn('[Hub] Erro ao ler planilha:', e); this._seiRows = null; this.setState(st => st.seiImp ? { seiImp: { ...st.seiImp, lendo: false, erro: errMsg(e) } } : null); }
  }
  // Modelo SUPLAN: uma aba "Recebidos" e outra "Emitidos" (ou tudo na lista escolhida); "xxx" vira vazio; coluna "Concluído?" = OK
  seiLerSup(wb, imp) {
    const blocos = [];
    wb.SheetNames.forEach(nome => {
      const t = semAcento(nome), listaAba = /receb/.test(t) ? 'Recebidos' : /emit/.test(t) ? 'Emitidos' : '';
      const linhas = XLSX.utils.sheet_to_json(wb.Sheets[nome], { header: 1, raw: true, defval: '' });
      for (let h = 0; h < Math.min(20, linhas.length); h++) {
        const col = {}, usados = new Set();
        linhas[h].forEach((c, i) => { const t = semAcento(c).replace(/\s+/g, ' ').trim(); if (!t) return;
          const m = SEI_CAMPOS_SUP.find(([k, re]) => !usados.has(k) && re.test(t)); if (m) { col[m[0]] = i; usados.add(m[0]); } });
        if (col.numero == null || col.assunto == null) continue;
        blocos.push({ nome, lista: listaAba, linhas, h, col, cab: linhas[h] }); break;
      }
    });
    const comLista = blocos.filter(b => b.lista), usar = comLista.length ? comLista : blocos.sort((a, b) => b.linhas.length - a.linhas.length).slice(0, 1);
    if (!usar.length) throw new Error('Não encontrei as colunas. A planilha precisa ter, no cabeçalho, pelo menos "Processo" e "Assunto".');
    const vistos = {}; let repetidos = 0; const cols = {};
    usar.forEach(b => { const lista = b.lista || (SEI_ABAS[imp.lista] ? imp.lista : 'Recebidos'), pega = (l, k) => b.col[k] == null ? '' : l[b.col[k]];
      Object.keys(b.col).forEach(k => { cols[k] = cols[k] || String(b.cab[b.col[k]]).trim(); });
      b.linhas.slice(b.h + 1).forEach(l => {
        let n = pega(l, 'numero'); n = typeof n === 'number' ? n.toFixed(0) : String(n || '').replace(/\s+/g, '').trim();
        if (!/\d{5}/.test(n)) return;
        const ok = semAcento(seiTxt(pega(l, 'ok'))), o = seiTxt(pega(l, 'o_que_fazer')), entrada = seiData(pega(l, 'entrada'));
        const key = lista + '|' + n; if (vistos[key]) repetidos++;
        vistos[key] = { unidade: imp.unidade, lista, numero: n, entrada: entrada || null, assunto: seiTxt(pega(l, 'assunto')), interessado: seiTxt(pega(l, 'interessado')), prioridade: '', prazo: null,
          prazo_obs: !entrada && /mes/.test(semAcento(o)) ? 'mensal' : '', saida: seiData(pega(l, 'saida')) || null, atribuido: seiTxt(pega(l, 'atribuido')),
          status: /^(ok|sim|s|x|conclu)/.test(ok) ? 'Concluído' : 'Pendente', acompanhamento: '', o_que_fazer: o, observacao: seiTxt(pega(l, 'observacao')), bloco: seiTxt(pega(l, 'bloco')) };
      }); });
    const rows = Object.values(vistos);
    if (!rows.length) throw new Error('Nenhum número de processo encontrado na planilha.');
    const existentes = new Set(this.state.seiList.filter(r => r.unidade === imp.unidade).map(r => (r.lista || '') + '|' + r.numero));
    const porSt = ['Recebidos', 'Emitidos'].map(li => li + ': ' + rows.filter(r => r.lista === li).length).join(' · ') + ' · Pendentes: ' + rows.filter(r => r.status === 'Pendente').length + ' · Concluídos: ' + rows.filter(r => r.status === 'Concluído').length;
    const reconhecidas = Object.keys(SEI_ROTULO_SUP).filter(k => cols[k]).map(k => SEI_ROTULO_SUP[k] + ' ← "' + cols[k] + '"');
    const faltam = Object.keys(SEI_ROTULO_SUP).filter(k => !cols[k]).map(k => SEI_ROTULO_SUP[k]);
    this._seiRows = rows;
    this.setState(st => st.seiImp ? { seiImp: { ...st.seiImp, lendo: false, res: { total: rows.length, novos: rows.filter(r => !existentes.has(r.lista + '|' + r.numero)).length, atualiza: rows.filter(r => existentes.has(r.lista + '|' + r.numero)).length,
      porSt, reconhecidas, faltam, repetidos, semStatus: [], aba: usar.map(b => b.nome).join('” e “') } } } : null);
  }
  async seiImportar() {
    const imp = this.state.seiImp, rows = this._seiRows; if (!this.seiPode(imp && imp.unidade) || !imp || !rows || !rows.length || this.state.seiBusy) return;
    this.setState({ seiBusy: true });
    try {
      for (let i = 0; i < rows.length; i += 200) {
        const { error } = await this.sb().from('processos_sei').upsert(rows.slice(i, i + 200), { onConflict: 'unidade,lista,numero' }); if (error) throw error;
      }
      this._seiRows = null; this.setState({ seiImp: null, seiUn: imp.unidade }); await this.loadSei();
      this.notify(rows.length + ' processo(s) da ' + imp.unidade + ' importado(s).');
    } catch (e) { console.warn('[Hub] Erro ao importar:', e); this.notify('Não foi possível importar: ' + errMsg(e), true); }
    this.setState({ seiBusy: false });
  }
  async baixarBackup() {
    if (this.state.bkBusy) return;
    this.setState({ bkBusy: true });
    try {
      const { data, error } = await this.sb().rpc('agenda_admin_backup'); if (error) throw error;
      const blob = new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'backup-hub-scpma-' + new Date().toISOString().slice(0, 10) + '.json';
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      this.notify('Backup baixado. Guarde o arquivo em local seguro: ele contém dados pessoais.');
    } catch (e) { console.warn('[Hub] Erro no backup:', e); this.notify('Não foi possível gerar o backup: ' + errMsg(e), true); }
    this.setState({ bkBusy: false });
  }
  async assinarFotos(urls) {
    const faltam = [...new Set((urls || []).map(fotoCaminho).filter(p => p && !FOTO_SIG[p]))];
    if (!faltam.length) return;
    try {
      const { data, error } = await this.sb().storage.from('fotos-perfil').createSignedUrls(faltam, 21600);
      if (error) throw error;
      (data || []).forEach(r => { if (r.signedUrl && r.path) FOTO_SIG[r.path] = r.signedUrl; });
      this.setState({ fotosV: Date.now() });
    } catch (e) { console.warn('[Hub] Erro ao carregar fotos:', errMsg(e)); }
  }
  async loadPublicProfiles() {
    try {
      const { data, error } = await this.sb().from('perfis_publicos').select('*');
      if (error) throw error;
      const map = {}, byUser = {}; (data || []).forEach(r => { const row = { ...r, data_nascimento: r.data_nascimento || r.aniversario || '' }; if (r.nome_completo) map[normName(r.nome_completo)] = row; if (r.nome_usuario) byUser[String(r.nome_usuario).toLowerCase()] = row; });
      this.setState({ publicProfiles: map, publicByUser: byUser }); this.assinarFotos((data || []).map(r => r.foto_url));
    } catch (e) { console.warn('[Hub] Erro ao carregar perfis públicos:', errMsg(e)); }
  }
  publicProfileFor(name) {
    const pp = this.state.publicProfiles, k = normName(name);
    if (pp[k]) return pp[k];
    const hit = Object.keys(pp).find(x => sameName(x, name));
    return hit ? pp[hit] : null;
  }

  // ===== Notificações =====
  async loadNotifs(sv) {
    const c = this.cu(sv); if (!c) return;
    try { const { data, error } = await this.sb().from('notificacoes').select('*').eq('dest_usuario', c.usuario).order('criada_em', { ascending: false }).limit(60); if (error) throw error; this.setState({ notifs: data || [] }); }
    catch (e) { console.warn('[Hub] Erro ao carregar notificações:', errMsg(e)); }
  }
  async pushNotif(dest, tipo, titulo, mensagem, eventoId) {
    try { await this.sb().from('notificacoes').insert({ dest_usuario: dest, evento_id: eventoId || null, tipo, titulo, mensagem: mensagem || null }); }
    catch (e) { console.warn('[Hub] Erro ao criar notificação:', errMsg(e)); }
  }
  async publicoDoEvento(id) {
    try { const { data, error } = await this.sb().rpc('agenda_publico_evento', { p_evento_id: id }); if (error) throw error; return (data || []).map(r => r.nome_usuario); }
    catch (e) { console.warn('[Hub] Erro ao resolver público:', errMsg(e)); return []; }
  }
  async generateReminders(sv) {
    const c = this.cu(sv); if (!c) return;
    const now = Date.now(), HORIZON = 30 * 864e5;
    const existing = new Set(this.state.notifs.filter(n => n.tipo === 'lembrete').map(n => n.evento_id));
    let created = 0;
    for (const e of this.state.events) {
      if (e.status === 'cancelado') continue;
      if (!(c.editUnits === 'all' || c.editUnits.includes(e.unit) || e.unit === c.unit || (e.resp && sameName(e.resp, c.name)))) continue;
      const ts = new Date(e.start + 'T' + (e.t1 || '00:00') + ':00').getTime();
      if (isNaN(ts) || ts < now || ts - now > HORIZON || existing.has(e.id)) continue;
      const d = ts - now, days = Math.max(1, Math.round(d / 864e5));
      const label = d <= 3600e3 ? 'em menos de 1 hora' : d <= 864e5 ? 'em menos de 24 horas' : d <= 2 * 864e5 ? 'amanhã' : 'em ' + days + ' dias';
      existing.add(e.id); created++;
      await this.pushNotif(c.usuario, 'lembrete', 'Lembrete: ' + e.title, 'Começa ' + label + ' — ' + longDate(e.start) + (e.t1 ? ' às ' + e.t1 : ''), e.id);
    }
    if (created) this.loadNotifs(sv);
  }
  async markAllRead() {
    const c = this.cu(); if (!c) return;
    this.setState(s => ({ notifs: s.notifs.map(n => ({ ...n, lida: true })) }));
    try { await this.sb().from('notificacoes').update({ lida: true }).eq('dest_usuario', c.usuario).eq('lida', false); } catch (e) {}
  }

  // ===== Eventos =====
  blank(d) { const c = this.cu() || {}; return { title: '', desc: '', unit: c.unit || 'scpma', cat: 'eventos', part: 'unidade', d1: d || TODAY, t1: '09:00', d2: d || TODAY, t2: '10:00', rep: 'nenhuma', resp: c.name || '', loc: '', prio: 'media', done: false, cancel: false, exige: false, convidados: [], pq: '' }; }
  download(name, text, type) { const b = new Blob([text], { type }); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click(); a.remove(); }
  openNew(d, cat) {
    const c = this.cu(); if (!c || !c.canCreate) return this.notify('Seu perfil é apenas de visualização.', true);
    const f = { ...this.blank(d) };
    if (cat === 'ferias') Object.assign(f, { cat: 'ferias', title: 'Férias — ' + c.name, t1: '', t2: '', prio: 'baixa' });
    this.setState({ modal: true, editId: null, viewId: null, err: false, files: [], f });
  }
  openEdit(e) {
    if (!this.canEdit(e)) return this.notify('Você não tem permissão para editar eventos desta unidade.', true);
    this._convOrig = [];
    this.setState({ modal: true, editId: e.id, viewId: null, err: false, files: [], f: { ...this.blank(), title: e.title, desc: e.desc || '', unit: e.unit, cat: e.cat, prio: e.prio || 'media', d1: e.start || TODAY, t1: e.t1 || '', d2: e.end, t2: e.t2 || '', loc: e.loc || '', resp: e.resp || e.person || '', rep: e.rep || 'nenhuma', part: e.part || 'unidade', exige: !!e.exige, done: e.status === 'concluido', cancel: e.status === 'cancelado' && e.cat !== 'ferias' } });
      // Pessoas escolhidas: carrega a lista salva do evento
    if (e.part === 'lista') this.sb().from('evento_convidados').select('nome_usuario').eq('evento_id', e.id).then(({ data }) => {
      const list = (data || []).map(r => r.nome_usuario); this._convOrig = list;
      this.setState(st => st.f && st.editId === e.id ? { f: { ...st.f, convidados: list } } : null);
    });
  }
  openView(e) { this.setState({ viewId: e.id }); this.loadPresencas(e.id); if (e.part === 'lista') this.loadConvidadosEv(e.id); }
  // Pessoas escolhidas do evento (aparecem na janela do evento, com a resposta de cada uma)
  async loadConvidadosEv(id) {
    try { const { data, error } = await this.sb().from('evento_convidados').select('nome_usuario').eq('evento_id', id); if (error) throw error; this.setState(st => ({ convEv: { ...st.convEv, [id]: (data || []).map(r => r.nome_usuario) } })); }
    catch (e) { console.warn('[Hub] Erro ao carregar participantes:', errMsg(e)); }
  }
  // Férias/licença: a pessoa é a do campo Responsável (ou do título "Férias — Nome")
  pessoaFerias(fm) { const nome = String(fm.resp || '').trim() || personFromTitle(fm.title || '');
    const u = nome && (this.state.users || []).find(x => sameName(x.nome, nome) || (x.nomeOrg && sameName(x.nomeOrg, nome)));
    return { nome, usuario: u ? u.usuario : '', nomeCad: u ? u.nome : '' }; }
  async saveEvent(keepOpen) {
    const s = this.state; let fm = s.f || this.blank();
    if (!fm.title.trim()) return this.setState({ err: true });
    if (s.saving) return;
    if (fm.cat === 'ferias') {
      const pf = this.pessoaFerias(fm);
      if (pf.usuario) fm = { ...fm, part: 'lista', convidados: [pf.usuario] };
      else if (!s.editId) return this.notify(pf.nome ? 'Não encontrei "' + pf.nome + '" entre os servidores do Hub. Escolha o nome na lista do campo Servidor(a).' : 'Informe o servidor(a) que vai sair de férias.', true);
    }
    if (fm.part === 'lista' && !(fm.convidados || []).length) return this.notify('Escolha ao menos uma pessoa em Participantes.', true);
    const editing = s.editId, prev = editing ? s.events.find(x => x.id === editing) : null, c = this.cu();
    if (!this.canEdit({ unit: fm.unit })) return this.notify('Você não pode criar ou editar eventos da unidade ' + UNITS[fm.unit][0] + '.', true);
    const sb = this.sb();
    this.setState({ saving: true });
    try {
      let eventId = editing, ids = editing ? [editing] : [];
      if (editing) {
        const { error } = await sb.from('eventos').update({ ...formToRow(fm, prev), atualizado_em: new Date().toISOString() }).eq('id', editing);
        if (error) throw error;
      } else {
        const { data: u } = await sb.auth.getUser();
        const uid = u && u.user ? u.user.id : null;
        const rows = recurrence(fm.d1, fm.d2, fm.rep).map(o => ({ ...formToRow({ ...fm, d1: o.d1, d2: o.d2 }, null), criado_por: uid }));
        const { data: ins, error } = await sb.from('eventos').insert(rows).select();
        if (error) throw error;
        eventId = ins[0].id; ids = ins.map(r => r.id);
      }
      await this.uploadAttachments(eventId, s.files.map(x => x.file).filter(Boolean));
      if (fm.part === 'lista') for (const id of ids) await this.syncConvidados(id, fm.convidados);
      // Público calculado no banco (agenda_publico_evento): unidade + grupo, todas as unidades ou pessoas escolhidas
      const novos = editing && fm.part === 'lista' ? fm.convidados.filter(u => !(this._convOrig || []).includes(u)) : [];
      try {
        const pub = await this.publicoDoEvento(eventId);
        for (const nome of pub) {
          if (c && nome === c.usuario) continue;
          if (editing && novos.includes(nome) && RSVP_CATS.includes(fm.cat)) await this.pushNotif(nome, 'convite', 'Confirme sua presença', 'Você foi adicionado(a) a "' + fm.title.trim() + '" — confirme sua presença', eventId);
          else if (!editing && RSVP_CATS.includes(fm.cat)) await this.pushNotif(nome, 'convite', 'Confirme sua presença', 'Você foi convidado(a) para "' + fm.title.trim() + '" — confirme sua presença', eventId);
          else if (editing) await this.pushNotif(nome, 'alteracao', 'Evento alterado', '"' + fm.title.trim() + '" foi atualizado', eventId);
        }
      } catch (e) { console.warn('[Hub] Notificações do evento falharam:', e); }
      await this.loadEvents();
      const d = dt(fm.d1);
      this.setState(st => ({ saving: false, modal: keepOpen, editId: null, files: [], f: keepOpen ? { ...fm, title: fm.title + ' (cópia)' } : null,
        // continua na mesma página; no calendário, vai para o mês do evento
        ...(st.view === 'agenda' && st.agTab === 'cal' ? { day: fm.d1, ym: [d.getFullYear(), d.getMonth()] } : {}) }));
      this.notify(editing ? 'Evento atualizado.' : 'Evento criado com sucesso.');
    } catch (e) { console.warn('[Hub] Erro ao salvar evento:', e); this.setState({ saving: false }); this.notify('Erro ao salvar: ' + errMsg(e), true); }
  }
  async uploadAttachments(eventId, files) {
    if (!eventId || !files.length) return;
    const sb = this.sb();
    for (const f of files) {
      try {
        const path = eventId + '/' + Date.now() + '-' + f.name;
        const up = await sb.storage.from(ANEXOS_BUCKET).upload(path, f, { upsert: false });
        if (up.error) { console.warn('[Hub] Upload de anexo falhou:', up.error.message); this.notify('Anexo "' + f.name + '" não foi enviado: ' + up.error.message, true); continue; }
        const pub = sb.storage.from(ANEXOS_BUCKET).getPublicUrl(path);
        await sb.from('anexos').insert({ evento_id: eventId, nome: f.name, caminho: path, url: pub.data ? pub.data.publicUrl : null });
      } catch (e) { console.warn('[Hub] Erro ao anexar arquivo:', e); }
    }
  }
  async syncConvidados(eventId, list) {
    try {
      await this.sb().from('evento_convidados').delete().eq('evento_id', eventId);
      if (list.length) { const { error } = await this.sb().from('evento_convidados').insert(list.map(n => ({ evento_id: eventId, nome_usuario: n }))); if (error) throw error; }
    } catch (e) { console.warn('[Hub] Erro ao salvar participantes:', errMsg(e)); }
  }
  async dup(e) {
    if (!this.canEdit(e)) return;
    try {
      const { data: u } = await this.sb().auth.getUser();
      const fm = { title: e.title + ' (cópia)', desc: e.desc, unit: e.unit, cat: e.cat, prio: e.prio, rep: 'nenhuma', d1: e.start, d2: e.end, t1: e.t1, t2: e.t2, loc: e.loc, resp: e.resp || e.person, part: e.part, exige: !!e.exige, done: e.status === 'concluido', cancel: e.status === 'cancelado' && e.cat !== 'ferias' };
      const { error } = await this.sb().from('eventos').insert({ ...formToRow(fm, e), criado_por: u && u.user ? u.user.id : null });
      if (error) throw error;
      await this.loadEvents(); this.setState({ viewId: null }); this.notify('Evento duplicado.');
    } catch (x) { console.warn('[Hub] Erro ao duplicar:', x); this.notify('Erro ao duplicar: ' + errMsg(x), true); }
  }
  async del(e) {
    if (!this.canEdit(e) || !confirm('Excluir "' + e.title + '"?')) return;
    try {
      const { error } = await this.sb().from('eventos').update({ removido_em: new Date().toISOString() }).eq('id', e.id);
      if (error) throw error;
      this.setState({ viewId: null }); await this.loadEvents(); this.notify('Evento excluído.');
    } catch (x) { console.warn('[Hub] Erro ao excluir:', x); this.notify('Erro ao excluir: ' + errMsg(x), true); }
  }
  async setFerias(e, fst) {
    if (!this.canApprove(e)) return;
    try {
      const { error } = await this.sb().from('eventos').update({ status: FST_UI[fst], atualizado_em: new Date().toISOString() }).eq('id', e.id);
      if (error) throw error;
      const alvo = this.state.users.find(u => sameName(u.nome, e.person || e.resp));
      if (alvo) await this.pushNotif(alvo.usuario, 'ferias', 'Férias ' + fst.toLowerCase(), 'Sua solicitação "' + e.title + '" foi ' + fst.toLowerCase() + '.', e.id);
      await this.loadEvents(); this.notify('Férias ' + fst.toLowerCase() + '.');
    } catch (x) { console.warn('[Hub] Erro ao atualizar férias:', x); this.notify('Erro ao atualizar férias: ' + errMsg(x), true); }
  }
  // Folga que exige aprovação: o superior (quem aprova férias da unidade da pessoa) decide por servidor
  // Regra (igual ao banco): aprova o chefe da pessoa (direto ou acima) ou quem tem a unidade dela no escopo;
  // ninguém aprova a si mesmo nem quem está acima dele ou no mesmo nível.
  canApprovePessoa(usuario, unidExtra) {
    const c = this.cu(), alvo = String(usuario || '').toLowerCase(), me = c ? String(c.usuario).toLowerCase() : '';
    if (!c || !alvo || alvo === me || this.superioresDe(me).has(alvo)) return false;
    const p = this.state.users.find(x => String(x.usuario).toLowerCase() === alvo);
    return this.superioresDe(alvo).has(me) || (!!p && !!p.unid && c.feriasUnits.includes(p.unid)) || (!!unidExtra && c.feriasUnits.includes(unidExtra));
  }
  async setAprovacao(e, usuario, decisao) {
    if (!this.canApprovePessoa(usuario)) return;
    try {
      const { error } = await this.sb().rpc('agenda_aprovar_presenca', { p_evento: e.id, p_usuario: usuario, p_decisao: decisao });
      if (error) throw error;
      await this.loadPresencas(e.id);
      const txt = decisao === 'aprovada' ? 'aprovada' : 'recusada';
      await this.pushNotif(usuario, 'ferias', 'Participação ' + txt, 'Sua participação em "' + e.title + '" foi ' + txt + '.', e.id);
      this.notify('Participação ' + txt + '.');
    } catch (x) { console.warn('[Hub] Erro ao decidir participação:', x); this.notify('Erro: ' + errMsg(x), true); }
  }
  async rsvp(e, resposta) {
    const c = this.cu(); if (!c) return;
    try {
      const { data: u } = await this.sb().auth.getUser();
      const { error } = await this.sb().from('evento_presencas').upsert({ evento_id: e.id, usuario_id: u.user.id, nome_usuario: c.usuario, resposta, respondido_em: new Date().toISOString() }, { onConflict: 'evento_id,usuario_id' });
      if (error) throw error;
      await this.loadPresencas(e.id); this.loadPresencaCounts(); this.computeMyNext();
      const alvo = e.resp ? this.state.users.find(x => sameName(x.nome, e.resp)) : null;
      if (alvo && alvo.usuario !== c.usuario) await this.pushNotif(alvo.usuario, 'presenca', resposta === 'confirmado' ? 'Presença confirmada' : 'Presença recusada', c.name + (resposta === 'confirmado' ? ' confirmou' : ' recusou') + ' presença em "' + e.title + '"', e.id);
      this.notify(resposta === 'confirmado' ? 'Presença confirmada.' : 'Presença recusada.');
    } catch (x) { console.warn('[Hub] Erro no RSVP:', x); this.notify('Erro ao registrar presença: ' + errMsg(x), true); }
  }

  // ===== Exportações (Excel = CSV que o Excel abre; PDF = página de impressão em tabela) =====
  exportCsv(name, head, rows) {
    const cell = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    this.download(name + '.csv', '﻿' + [head].concat(rows).map(r => r.map(cell).join(';')).join('\r\n'), 'text/csv;charset=utf-8');
  }
  exportPdf(title, sub, head, rows) {
    const esc = v => String(v == null ? '' : v).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
    const w = window.open('', '_blank');
    if (!w) return this.notify('O navegador bloqueou a janela do PDF. Permita pop-ups para este site.', true);
    w.document.write('<!doctype html><html><head><meta charset="utf-8"><title>' + esc(title) + '</title><style>body{font-family:Arial,sans-serif;margin:24px;color:#122019}h1{font-size:18px;margin:0 0 4px}p{margin:0 0 14px;color:#5f6b65;font-size:12px}table{border-collapse:collapse;width:100%;font-size:11px}th,td{border:1px solid #d5dcd8;padding:5px 7px;text-align:left;vertical-align:top}th{background:#0b3d7a;color:#fff}tr:nth-child(even) td{background:#f6f8f7}@page{size:landscape;margin:12mm}</style></head><body>'
      + '<h1>' + esc(title) + '</h1><p>' + esc(sub) + ' · ' + rows.length + ' registro(s) · Gerado em ' + new Date().toLocaleString('pt-BR') + ' · Hub SCPMA</p>'
      + '<table><thead><tr>' + head.map(h => '<th>' + esc(h) + '</th>').join('') + '</tr></thead><tbody>' + rows.map(r => '<tr>' + r.map(c => '<td>' + esc(c) + '</td>').join('') + '</tr>').join('') + '</tbody></table>'
      + '<script>window.onload=function(){setTimeout(function(){window.print()},250)}<\/script></body></html>');
    w.document.close();
  }

  // ===== Colegiados =====
  // ===== Portarias dos colegiados (aba Portarias em Colegiados) =====
  async loadColPortarias() {
    try { const { data, error } = await this.sb().from('colegiado_portarias').select('id,colegiado_id,nome,data,ementa,arquivo_caminho').order('data', { ascending: false, nullsFirst: false }).order('id', { ascending: false });
      if (error) throw error; this.setState({ cpList: data || [], cpLoaded: true }); }
    catch (e) { console.warn('[Hub] Erro ao carregar portarias dos colegiados:', errMsg(e)); this.setState({ cpLoaded: true }); }
  }
  cpOpen(p, colId) { this._cpFile = null;
    this.setState({ cpEdit: p ? { id: p.id, colegiado_id: p.colegiado_id ? String(p.colegiado_id) : '', nome: p.nome, data: p.data || '', ementa: p.ementa || '', arquivo_caminho: p.arquivo_caminho || '', fileName: '', conf: false }
      : { colegiado_id: colId ? String(colId) : '', nome: '', data: TODAY, ementa: '', arquivo_caminho: '', fileName: '', conf: false } }); }
  async cpAbrir(caminho) { // link temporário (5 min), gerado só para quem está logado
    if (!caminho) return;
    try { const { data, error } = await this.sb().storage.from(COLPORT_BUCKET).createSignedUrl(caminho, 300); if (error) throw error; window.open(data.signedUrl, '_blank', 'noopener'); }
    catch (x) { this.notify('Não foi possível abrir o PDF: ' + errMsg(x), true); }
  }
  async cpLer(f) {
    this.setState(st => ({ cpEdit: st.cpEdit && { ...st.cpEdit, lendo: 'Lendo o PDF…', lido: '' } }));
    try {
      const lib = await carregarPdfjs(); const doc = await lib.getDocument({ data: new Uint8Array(await f.arrayBuffer()) }).promise; let txt = '';
      for (let n = 1; n <= Math.min(3, doc.numPages); n++) txt += pdfPaginaTexto(await (await doc.getPage(n)).getTextContent()) + '\n';
      const r = portariaDoTexto(txt, [], { resumir: false }), alvo = semAcento(txt);
      const col = (this.state.colItens || []).map(c => ({ c, n: [c.sigla, c.nome].filter(x => x && String(x).trim().length >= 3).filter(x => new RegExp('(^|[^a-z0-9])' + semAcento(x).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '([^a-z0-9]|$)').test(alvo)).length })).filter(x => x.n).sort((a, b) => b.n - a.n)[0];
      this.setState(st => { const e = st.cpEdit; if (!e) return {}; const n = { ...e, lendo: '' };
        ['nome', 'data', 'ementa'].forEach(k => { if (r[k] && (!e.id || !String(e[k] || '').trim())) n[k] = r[k]; });
        if (col && !e.colegiado_id) n.colegiado_id = String(col.c.id);
        n.lido = !txt.trim() ? 'Não consegui ler o texto deste PDF (parece ser uma imagem escaneada). Preencha os campos abaixo.' : 'Preenchido a partir do PDF — confira antes de salvar.';
        return { cpEdit: n }; });
    } catch (x) { console.warn('[Hub] Erro ao ler o PDF:', x); this.setState(st => ({ cpEdit: st.cpEdit && { ...st.cpEdit, lendo: '', lido: 'Não consegui ler o PDF automaticamente. Preencha os campos abaixo.' } })); }
  }
  async cpSave() {
    const e = this.state.cpEdit; if (!e || this.state.cpBusy) return;
    const nome = (e.nome || '').trim(), f = this._cpFile;
    if (!e.colegiado_id) return this.notify('Escolha o colegiado.', true);
    if (!nome) return this.notify('Informe o número/nome da portaria.', true);
    if (f && (f.type !== 'application/pdf' && !/\.pdf$/i.test(f.name))) return this.notify('O arquivo precisa ser um PDF.', true);
    if (f && f.size > 20 * 1024 * 1024) return this.notify('O PDF passa de 20 MB.', true);
    this.setState({ cpBusy: true }); let novo = null;
    try {
      if (f) { const seguro = f.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9._-]+/g, '_');
        novo = e.colegiado_id + '/' + Date.now() + '-' + seguro;
        const up = await this.sb().storage.from(COLPORT_BUCKET).upload(novo, f, { upsert: false, contentType: 'application/pdf' }); if (up.error) throw up.error; }
      const row = { colegiado_id: +e.colegiado_id, nome, data: e.data || null, ementa: (e.ementa || '').trim() || null, arquivo_caminho: novo || e.arquivo_caminho || null, atualizado_em: new Date().toISOString() };
      const { error } = await (e.id ? this.sb().from('colegiado_portarias').update(row).eq('id', e.id) : this.sb().from('colegiado_portarias').insert(row));
      if (error) { if (novo) await this.sb().storage.from(COLPORT_BUCKET).remove([novo]); throw error; }
      if (e.arquivo_caminho && e.arquivo_caminho !== row.arquivo_caminho) await this.sb().storage.from(COLPORT_BUCKET).remove([e.arquivo_caminho]).catch(() => {});
      this._cpFile = null; this.setState({ cpEdit: null, cpBusy: false }); await this.loadColPortarias(); this.notify(e.id ? 'Portaria atualizada.' : 'Portaria adicionada.');
    } catch (x) { this.setState({ cpBusy: false }); this.notify('Erro ao salvar a portaria: ' + errMsg(x), true); }
  }
  async cpDel() {
    const e = this.state.cpEdit; if (!e || !e.id) return;
    if (!e.conf) return this.setState({ cpEdit: { ...e, conf: true } });
    try { const { error } = await this.sb().from('colegiado_portarias').delete().eq('id', e.id); if (error) throw error;
      if (e.arquivo_caminho) await this.sb().storage.from(COLPORT_BUCKET).remove([e.arquivo_caminho]).catch(() => {});
      this.setState({ cpEdit: null }); await this.loadColPortarias(); this.notify('Portaria excluída.'); }
    catch (x) { this.notify('Erro ao excluir: ' + errMsg(x), true); }
  }
  async loadColegiados() {
    try { const { data, error } = await this.sb().from('colegiados').select('*').order('ordem').order('id'); if (error) throw error; this.setState({ colItens: data || [], colLoaded: true }); }
    catch (e) { console.warn('[Hub] Erro ao carregar colegiados:', e); this.setState({ colLoaded: true }); this.notify('Não foi possível carregar os colegiados: ' + errMsg(e), true); }
  }
  async saveColegiado() {
    const it = this.state.colEdit; if (!it) return;
    if (!(it.nome || '').trim()) return this.notify('Informe o nome do colegiado.', true);
    const sei = toUrl(it.processo_sei);
    if ((it.processo_sei || '').trim() && !sei) return this.notify('O link do processo SEI precisa ser um endereço da internet (http:// ou https://).', true);
    const c = this.cu(), lines = v => String(v || '').split('\n').map(x => x.trim()).filter(Boolean).join('\n');
    const row = { nome: it.nome.trim(), sigla: (it.sigla || '').trim(), titulares: lines(it.titulares), suplentes: lines(it.suplentes), processo_sei: sei, observacoes: (it.observacoes || '').trim(),
      ordem: +it.ordem || ((this.state.colItens || []).length + 1), atualizado_em: new Date().toISOString(), atualizado_por: c ? c.usuario : null };
    try {
      const { error } = await (it.id ? this.sb().from('colegiados').update(row).eq('id', it.id) : this.sb().from('colegiados').insert(row));
      if (error) throw error;
      this.setState({ colEdit: null }); await this.loadColegiados(); this.notify(it.id ? 'Colegiado atualizado.' : 'Colegiado adicionado.');
    } catch (e) { console.warn('[Hub] Erro ao salvar colegiado:', e); this.notify('Erro ao salvar: ' + errMsg(e), true); }
  }
  async delColegiado(it) {
    if (!confirm('Excluir o colegiado "' + it.nome + '"?')) return;
    try { const { error } = await this.sb().from('colegiados').delete().eq('id', it.id); if (error) throw error; await this.loadColegiados(); this.notify('Colegiado excluído.'); }
    catch (e) { this.notify('Erro ao excluir: ' + errMsg(e), true); }
  }

  // ===== Documentos (aba em Usuários) — pastas e arquivos, só administradores =====
  async loadDocs() {
    try {
      const [p, a] = await Promise.all([this.sb().from('documentos_pastas').select('*').order('nome'), this.sb().from('documentos_arquivos').select('*').order('nome')]);
      if (p.error) throw p.error; if (a.error) throw a.error;
      this.setState({ docPastas: p.data || [], docArqs: a.data || [], docLoaded: true });
    } catch (e) { console.warn('[Hub] Erro ao carregar documentos:', e); this.setState({ docLoaded: true }); this.notify('Não foi possível carregar os documentos: ' + errMsg(e), true); }
  }
  async saveDocPasta() {
    const f = this.state.docFolderEdit; if (!f) return;
    const nome = (f.nome || '').trim(); if (!nome) return this.notify('Informe o nome da pasta.', true);
    const c = this.cu();
    try {
      const { error } = await (f.id ? this.sb().from('documentos_pastas').update({ nome }).eq('id', f.id) : this.sb().from('documentos_pastas').insert({ nome, pai_id: this.state.docPasta || null, criado_por: c ? c.usuario : null }));
      if (error) throw error;
      this.setState({ docFolderEdit: null }); await this.loadDocs(); this.notify(f.id ? 'Pasta renomeada.' : 'Pasta criada.');
    } catch (e) { console.warn('[Hub] Erro ao salvar pasta:', e); this.notify('Erro ao salvar a pasta: ' + errMsg(e), true); }
  }
  docDescendentes(id) { const ps = this.state.docPastas; const ids = [id]; for (let i = 0; i < ids.length; i++) ps.filter(p => p.pai_id === ids[i]).forEach(p => ids.push(p.id)); return ids; }
  async delDocPasta(p) {
    const ids = this.docDescendentes(p.id), arqs = this.state.docArqs.filter(a => ids.includes(a.pasta_id));
    if (!confirm('Excluir a pasta "' + p.nome + '"' + (ids.length > 1 ? ', as subpastas' : '') + (arqs.length ? ' e ' + arqs.length + ' item(ns)' : '') + '?\n\nIsso não pode ser desfeito.')) return;
    try {
      const comArquivo = arqs.filter(a => a.caminho);
      if (comArquivo.length) { const { error } = await this.sb().storage.from(DOCS_BUCKET).remove(comArquivo.map(a => a.caminho)); if (error) throw error; }
      const { error } = await this.sb().from('documentos_pastas').delete().eq('id', p.id); if (error) throw error;
      if (ids.includes(this.state.docPasta)) this.setState({ docPasta: p.pai_id || null });
      await this.loadDocs(); this.notify('Pasta excluída.');
    } catch (e) { console.warn('[Hub] Erro ao excluir pasta:', e); this.notify('Erro ao excluir a pasta: ' + errMsg(e), true); }
  }
  // ===== Portarias (publicadas automaticamente no portal do PPA) =====
  async loadPortarias() {
    try { const { data, error } = await this.sb().from('portarias').select('id,nome,data,orgao,ementa,arquivo_url,arquivo_caminho,publicado,criado_em').order('data', { ascending: false, nullsFirst: false }).order('id', { ascending: false });
      if (error) throw error; this.setState({ portList: data || [], portLoaded: true }); }
    catch (e) { console.warn('[Hub] Erro ao carregar portarias:', errMsg(e)); this.setState({ portLoaded: true }); }
  }
  portOpen(p) { this._portFile = null; this._portTxt = null;
    this.setState({ portEdit: p ? { id: p.id, nome: p.nome, data: p.data || '', orgao: p.orgao, ementa: p.ementa, arquivo_url: p.arquivo_url || '', arquivo_caminho: p.arquivo_caminho || '', publicado: p.publicado !== false, fileName: '', conf: false }
      : { nome: '', data: TODAY, orgao: '', ementa: '', arquivo_url: '', arquivo_caminho: '', publicado: true, fileName: '', conf: false } }); }
  async portLer(f) {
    this.setState(st => ({ portEdit: st.portEdit && { ...st.portEdit, lendo: 'Lendo o PDF…', lido: '' } }));
    try {
      const lib = await carregarPdfjs();
      const doc = await lib.getDocument({ data: new Uint8Array(await f.arrayBuffer()) }).promise; let txt = '';
      for (let n = 1; n <= Math.min(10, doc.numPages); n++) txt += pdfPaginaTexto(await (await doc.getPage(n)).getTextContent()) + '\n';
      this._portTxt = txt; this.portAplicar(false);
    } catch (x) { console.warn('[Hub] Erro ao ler o PDF:', x); this._portTxt = null; this.setState(st => ({ portEdit: st.portEdit && { ...st.portEdit, lendo: '', lido: 'Não consegui ler o PDF automaticamente. Preencha os campos abaixo.' } })); }
  }
  // preenche os campos com a portaria do PDF; se a pessoa informou o número, usa o trecho daquela portaria (e sobrescreve os campos)
  portAplicar(porNumero) {
    const txt = this._portTxt, e0 = this.state.portEdit; if (!e0 || txt == null) return;
    const ps = portariasDoPdf(txt), num = numPortaria(e0.numBusca), lista = ps.map(p => 'nº ' + p.num).join(', ');
    let trecho = txt, extra = '';
    if (num) { const p = ps.find(x => x.num === num);
      if (!p) return this.setState(st => ({ portEdit: st.portEdit && { ...st.portEdit, lendo: '', lido: 'Não encontrei a Portaria nº ' + num + ' neste PDF' + (ps.length ? ' (encontrei: ' + lista + ')' : '') + '. Confira o número.' } }));
      trecho = p.txt; }
    else if (ps.length > 1) { trecho = ps[0].txt; extra = ' Este PDF tem ' + ps.length + ' portarias (' + lista + ') e usei a primeira. Se for outra, informe o número no campo “Nº da portaria”.'; }
    const r = portariaDoTexto(trecho, [...new Set((this.state.portList || []).map(p => p.orgao))]);
    const achou = ['nome', 'data', 'orgao', 'ementa'].filter(k => r[k]), forcar = porNumero || !!num;
    this.setState(st => { const e = st.portEdit; if (!e) return {}; const n = { ...e, lendo: '' };
      achou.forEach(k => { if (forcar || !e.id || !String(e[k] || '').trim()) n[k] = r[k]; });
      n.lido = !txt.trim() ? 'Não consegui ler o texto deste PDF (parece ser uma imagem escaneada). Preencha os campos abaixo.'
        : extra ? extra.trim()
        : achou.length === 4 ? 'Preenchido a partir do PDF' + (num ? ' com a Portaria nº ' + num : '') + ' — confira antes de salvar.'
        : 'Preenchi o que encontrei no PDF; complete ' + ['nome', 'data', 'orgao', 'ementa'].filter(k => !r[k]).map(k => ({ nome: 'o nome', data: 'a data', orgao: 'o órgão', ementa: 'a ementa' })[k]).join(', ') + '.';
      return { portEdit: n }; });
  }
  async portSave() {
    const e = this.state.portEdit; if (!e || this.state.portBusy) return;
    const nome = (e.nome || '').trim(), orgao = (e.orgao || '').trim(), ementa = (e.ementa || '').trim(), f = this._portFile;
    if (!nome) return this.notify('Informe o nome da portaria (ex.: Portaria Economia nº 311, de 17 de novembro de 2026).', true);
    if (!orgao) return this.notify('Informe o órgão.', true);
    if (!ementa) return this.notify('Informe a ementa.', true);
    let url = (e.arquivo_url || '').trim();
    if (!f && !url) return this.notify('Anexe o PDF da portaria (ou informe o link dele).', true);
    if (!f && !/^https:\/\/\S+$/i.test(url)) return this.notify('O link do PDF precisa começar com https://', true);
    if (f && (f.type !== 'application/pdf' && !/\.pdf$/i.test(f.name))) return this.notify('O arquivo precisa ser um PDF.', true);
    if (f && f.size > 20 * 1024 * 1024) return this.notify('O PDF passa de 20 MB.', true);
    this.setState({ portBusy: true });
    let caminho = e.arquivo_caminho || null, novo = null;
    try {
      if (f) {
        const seguro = f.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9._-]+/g, '_');
        novo = (e.data || TODAY).slice(0, 4) + '/' + Date.now() + '-' + seguro;
        const up = await this.sb().storage.from(PORT_BUCKET).upload(novo, f, { upsert: false, contentType: 'application/pdf' });
        if (up.error) throw up.error;
        url = this.sb().storage.from(PORT_BUCKET).getPublicUrl(novo).data.publicUrl;
      }
      const row = { nome, data: e.data || null, orgao, ementa, arquivo_url: url, arquivo_caminho: novo || (f ? null : (url === e.arquivo_url ? caminho : null)), publicado: !!e.publicado, atualizado_em: new Date().toISOString() };
      const { error } = await (e.id ? this.sb().from('portarias').update(row).eq('id', e.id) : this.sb().from('portarias').insert(row));
      if (error) { if (novo) await this.sb().storage.from(PORT_BUCKET).remove([novo]); throw error; }
      if (caminho && caminho !== row.arquivo_caminho) await this.sb().storage.from(PORT_BUCKET).remove([caminho]).catch(() => {});
      this._portFile = null; this.setState({ portEdit: null, portBusy: false }); await this.loadPortarias();
      this.notify(row.publicado ? (e.id ? 'Portaria atualizada — o portal do PPA já mostra a mudança.' : 'Portaria publicada — já aparece no portal do PPA.') : 'Portaria salva sem publicar no portal.');
    } catch (x) { this.setState({ portBusy: false }); this.notify('Erro ao salvar a portaria: ' + errMsg(x), true); }
  }
  async portDel() {
    const e = this.state.portEdit; if (!e || !e.id) return;
    if (!e.conf) return this.setState({ portEdit: { ...e, conf: true } });
    try { const { error } = await this.sb().from('portarias').delete().eq('id', e.id); if (error) throw error;
      if (e.arquivo_caminho) await this.sb().storage.from(PORT_BUCKET).remove([e.arquivo_caminho]).catch(() => {});
      this.setState({ portEdit: null }); await this.loadPortarias(); this.notify('Portaria excluída — já saiu do portal do PPA.'); }
    catch (x) { this.notify('Erro ao excluir: ' + errMsg(x), true); }
  }
  async uploadDocs(files) {
    const c = this.cu(), pasta = this.state.docPasta || null;
    if (!files.length) return;
    this.setState({ docBusy: true });
    let ok = 0;
    for (const f of files) {
      if (f.size > 50 * 1024 * 1024) { this.notify('"' + f.name + '" passa de 50 MB e não foi enviado.', true); continue; }
      try {
        const seguro = f.name.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9._-]+/g, '_');
        const caminho = (pasta || 'raiz') + '/' + Date.now() + '-' + seguro;
        const up = await this.sb().storage.from(DOCS_BUCKET).upload(caminho, f, { upsert: false, contentType: f.type || 'application/octet-stream' });
        if (up.error) throw up.error;
        const { error } = await this.sb().from('documentos_arquivos').insert({ pasta_id: pasta, nome: f.name, caminho, tamanho: f.size, tipo: f.type || '', enviado_por: c ? c.usuario : null });
        if (error) { await this.sb().storage.from(DOCS_BUCKET).remove([caminho]); throw error; }
        ok++;
      } catch (e) { console.warn('[Hub] Erro ao enviar documento:', e); this.notify('Não foi possível enviar "' + f.name + '": ' + errMsg(e), true); }
    }
    this.setState({ docBusy: false }); await this.loadDocs();
    if (ok) this.notify(ok === 1 ? 'Documento enviado.' : ok + ' documentos enviados.');
  }
  async openDoc(a) {
    if (a.url) { window.open(a.url, '_blank', 'noopener'); return; }
    try {
      const { data, error } = await this.sb().storage.from(DOCS_BUCKET).createSignedUrl(a.caminho, 300);
      if (error) throw error;
      window.open(data.signedUrl, '_blank', 'noopener');
    } catch (e) { console.warn('[Hub] Erro ao abrir documento:', e); this.notify('Não foi possível abrir o documento: ' + errMsg(e), true); }
  }
  async saveDocArq() {
    const f = this.state.docFileEdit; if (!f) return;
    const nome = (f.nome || '').trim(); if (!nome) return this.notify('Informe o nome.', true);
    const upd = { nome, pasta_id: f.pasta_id ? +f.pasta_id : null };
    if (f.isLink) { const u = toUrl(f.url); if (!u) return this.notify('Informe um endereço válido (começando com http:// ou https://).', true); upd.url = u; }
    try {
      const { error } = await this.sb().from('documentos_arquivos').update(upd).eq('id', f.id); if (error) throw error;
      this.setState({ docFileEdit: null }); await this.loadDocs(); this.notify('Documento atualizado.');
    } catch (e) { this.notify('Erro ao salvar: ' + errMsg(e), true); }
  }
  async saveDocLink() {
    const f = this.state.docLinkEdit; if (!f) return;
    const url = toUrl(f.url), nome = (f.nome || '').trim() || (url ? url.replace(/^https?:\/\//, '').split('/')[0] : '');
    if (!url) return this.notify('Informe um endereço válido (começando com http:// ou https://).', true);
    const c = this.cu();
    try {
      const { error } = await this.sb().from('documentos_arquivos').insert({ pasta_id: this.state.docPasta || null, nome, url, caminho: '', tamanho: 0, tipo: 'link', enviado_por: c ? c.usuario : null });
      if (error) throw error;
      this.setState({ docLinkEdit: null }); await this.loadDocs(); this.notify('Link adicionado.');
    } catch (e) { console.warn('[Hub] Erro ao salvar link:', e); this.notify('Erro ao salvar o link: ' + errMsg(e), true); }
  }
  async delDocArq(a) {
    if (!confirm('Excluir ' + (a.url ? 'o link' : 'o documento') + ' "' + a.nome + '"?\n\nIsso não pode ser desfeito.')) return;
    try {
      if (a.caminho) { const r = await this.sb().storage.from(DOCS_BUCKET).remove([a.caminho]); if (r.error) throw r.error; }
      const { error } = await this.sb().from('documentos_arquivos').delete().eq('id', a.id); if (error) throw error;
      await this.loadDocs(); this.notify('Documento excluído.');
    } catch (e) { console.warn('[Hub] Erro ao excluir documento:', e); this.notify('Erro ao excluir: ' + errMsg(e), true); }
  }

  // ===== Patrimônio dos computadores (aba ASSPLAN) — só administradores =====
  async loadPatItens() {
    try { const { data, error } = await this.sb().from('patrimonio_itens').select('*').order('processo').order('setor').order('id'); if (error) throw error; this.setState({ patItens: data || [], patLoaded: true }); }
    catch (e) { console.warn('[Hub] Erro ao carregar patrimônio:', e); this.notify('Não foi possível carregar o patrimônio: ' + errMsg(e), true); }
  }
  async savePatItem() {
    const it = this.state.patEdit; if (!it) return;
    if (!(it.numero || '').trim()) return this.notify('Informe o número do patrimônio.', true);
    const c = this.cu();
    const row = { processo: (it.processo || '').trim(), setor: (it.setor || '').trim().toUpperCase(), equipamento: (it.equipamento || '').trim().toUpperCase(), numero: (it.numero || '').trim(), responsavel: (it.responsavel || '').trim(), observacao: (it.observacao || '').trim(), atualizado_em: new Date().toISOString(), atualizado_por: c ? c.usuario : null };
    try {
      const q = it.id ? this.sb().from('patrimonio_itens').update(row).eq('id', it.id) : this.sb().from('patrimonio_itens').insert(row);
      const { error } = await q; if (error) throw error;
      this.setState({ patEdit: null }); await this.loadPatItens(); this.notify(it.id ? 'Item atualizado.' : 'Item adicionado.');
    } catch (e) { console.warn('[Hub] Erro ao salvar patrimônio:', e); this.notify('Erro ao salvar: ' + errMsg(e), true); }
  }
  async delPatItem(it) {
    if (!confirm('Excluir o patrimônio ' + it.numero + ' (' + it.setor + ')?')) return;
    try { const { error } = await this.sb().from('patrimonio_itens').delete().eq('id', it.id); if (error) throw error; await this.loadPatItens(); this.notify('Item excluído.'); }
    catch (e) { this.notify('Erro ao excluir: ' + errMsg(e), true); }
  }

  // ===== Organograma: dados completos da pessoa para administradores =====
  async loadPersonAdmin(orgId) {
    const c = this.cu(); if (!c || !c.admin) return;
    const u = this.state.users.find(x => { const o = orgFor(x.usuario, x.nome); return o && o[0] === orgId; });
    if (!u) return this.setState(st => ({ personAdm: { ...st.personAdm, [orgId]: { semUsuario: true } } }));
    try {
      if (!this._contas) { const { data, error } = await this.sb().rpc('agenda_admin_contas'); if (error) throw error; this._contas = {}; (data || []).forEach(r => { this._contas[String(r.nome_usuario).toLowerCase()] = r.id; }); }
      const id = this._contas[u.usuario.toLowerCase()];
      let pf = null;
      if (id) { const { data } = await this.sb().from('perfis').select('cargo,cpf,matricula,nome_computador,armario,telefone,email,data_nascimento').eq('id', id).maybeSingle(); pf = data; }
      const pat = await this.loadPatrimonio(u.usuario);
      this.setState(st => ({ personAdm: { ...st.personAdm, [orgId]: { usuario: u.usuario, nivel: u.nivel, acesso: u.acesso, pf: pf || {}, pat } } }));
    } catch (e) { console.warn('[Hub] Erro ao carregar dados da pessoa:', errMsg(e)); }
  }

  // ===== Trocar a própria senha (Meu perfil) =====
  async changePassword() {
    const { np1, np2 } = this.state;
    if ((np1 || '').length < 8 || !/[A-Za-z]/.test(np1) || !/\d/.test(np1)) return this.notify('A nova senha deve ter pelo menos 8 caracteres, com letras e números.', true);
    if (np1 !== np2) return this.notify('As senhas não conferem.', true);
    this.setState({ pwBusy: true });
    try {
      const { error } = await this.sb().auth.updateUser({ password: np1 });
      if (error) throw error;
      this.setState({ np1: '', np2: '', pwBusy: false });
      this.notify('Senha alterada.');
    } catch (e) { this.setState({ pwBusy: false }); this.notify('Não foi possível alterar a senha: ' + (/same|different/i.test(errMsg(e)) ? 'a nova senha precisa ser diferente da atual.' : errMsg(e)), true); }
  }

  // ===== Administradores: dados de outras pessoas e patrimônio =====
  async loadPatrimonio(usuario) {
    const { data, error } = await this.sb().from('patrimonio').select('tem_patrimonio,patrimonio').eq('nome_usuario', usuario).maybeSingle();
    if (error) throw error;
    return { tem: !!(data && data.tem_patrimonio), num: (data && data.patrimonio) || '' };
  }
  async savePatrimonio(usuario, pat) {
    const c = this.cu();
    const { error } = await this.sb().from('patrimonio').upsert({ nome_usuario: usuario, tem_patrimonio: !!pat.tem, patrimonio: pat.num || '', atualizado_em: new Date().toISOString(), atualizado_por: c ? c.usuario : null }, { onConflict: 'nome_usuario' });
    if (error) throw error;
  }
  async openUserEdit(u) {
    const c = this.cu(); if (!c || !c.admin) return;
    const o = orgFor(u.usuario, u.nome), pub = this.state.publicByUser[u.usuario.toLowerCase()] || {};
    const base = { nome: u.nome, cargo: o ? o[2] : '', tel: o ? o[5] : '', email: o ? o[4] : '', bday: o ? o[7] : '', cpf: '', mat: '', pc: '', arm: '' };
    const foto0 = pub.foto_url || (o ? o[6] : '') || ''; this.assinarFotos([foto0]);
    this.setState({ uEdit: { usuario: u.usuario, nome: u.nome, acesso: u.acesso, loading: true, hasAccount: false, id: null, f: base, foto: foto0, pat: { tem: false, num: '' }, saving: false, uploading: false } });
    try {
      if (!this._contas) { const { data, error } = await this.sb().rpc('agenda_admin_contas'); if (error) throw error; this._contas = {}; (data || []).forEach(r => { this._contas[String(r.nome_usuario).toLowerCase()] = r.id; }); }
      const id = this._contas[u.usuario.toLowerCase()] || null;
      let f = base, foto = foto0;
      if (id) {
        const { data, error } = await this.sb().from('perfis').select('cargo,telefone,email,data_nascimento,cpf,matricula,nome_computador,armario,foto_url').eq('id', id).maybeSingle();
        if (error) throw error;
        const pick = (v, d) => (v != null && v !== '') ? v : d;
        if (data) { f = { nome: u.nome, cargo: pick(data.cargo, base.cargo), tel: pick(data.telefone, base.tel), email: pick(data.email, base.email), bday: pick(data.data_nascimento, base.bday), cpf: data.cpf || '', mat: data.matricula || '', pc: data.nome_computador || '', arm: data.armario || '' }; foto = pick(data.foto_url, foto0); this.assinarFotos([foto]); }
      }
      const pat = await this.loadPatrimonio(u.usuario);
      this.setState(st => st.uEdit && st.uEdit.usuario === u.usuario ? { uEdit: { ...st.uEdit, loading: false, hasAccount: !!id, id, f, foto, pat } } : null);
    } catch (e) { console.warn('[Hub] Erro ao abrir dados do usuário:', e); this.setState({ uEdit: null }); this.notify('Não foi possível abrir os dados: ' + errMsg(e), true); }
  }
  async uploadUserPhoto(file) {
    const ue = this.state.uEdit; if (!ue || !ue.id) return;
    this.setState({ uEdit: { ...ue, uploading: true } });
    try {
      const path = ue.id + '/avatar.' + ((file.name.split('.').pop() || 'jpg').toLowerCase());
      const { error } = await this.sb().storage.from('fotos-perfil').upload(path, file, { upsert: true, contentType: file.type });
      if (error) throw error;
      const { data: pub } = this.sb().storage.from('fotos-perfil').getPublicUrl(path);
      const url = pub && pub.publicUrl ? pub.publicUrl + '?t=' + Date.now() : '';
      delete FOTO_SIG[path]; await this.assinarFotos([url]);
      this.setState(st => st.uEdit ? { uEdit: { ...st.uEdit, foto: url, uploading: false } } : null);
    } catch (e) { console.warn('[Hub] Upload de foto falhou:', e); this.setState(st => st.uEdit ? { uEdit: { ...st.uEdit, uploading: false } } : null); this.notify('Não foi possível enviar a foto: ' + errMsg(e), true); }
  }
  async saveUserEdit() {
    const ue = this.state.uEdit; if (!ue || ue.saving || ue.uploading) return;
    const nome = (ue.f.nome || '').trim();
    if (nome.length < 3) return this.notify('Informe o nome completo.', true);
    this.setState({ uEdit: { ...ue, saving: true } });
    try {
      if (nome !== ue.nome) { const { error } = await this.sb().rpc('agenda_admin_set_nome', { p_usuario: ue.usuario, p_nome: nome }); if (error) throw error; }
      if (ue.hasAccount) {
        const f = ue.f;
        const { error } = await this.sb().from('perfis').upsert({ id: ue.id, nome_completo: nome, cargo: f.cargo || '', telefone: f.tel || '', email: f.email || '', data_nascimento: f.bday || '', cpf: f.cpf || '', matricula: f.mat || '', nome_computador: f.pc || '', armario: f.arm || '', foto_url: storableUrl(ue.foto), atualizado_em: new Date().toISOString() }, { onConflict: 'id' });
        if (error) throw error;
      }
      await this.savePatrimonio(ue.usuario, ue.pat);
      this.setState({ uEdit: null });
      await this.loadUsers();
      this.loadPublicProfiles();
      if (this.state.me && ue.usuario === this.state.me.usuario) this.loadProfile(this.state.me);
      this.notify('Dados de ' + nome.split(' ')[0] + ' salvos.');
    } catch (e) { console.warn('[Hub] Erro ao salvar dados do usuário:', e); this.setState(st => ({ uEdit: st.uEdit ? { ...st.uEdit, saving: false } : null })); this.notify('Erro ao salvar: ' + errMsg(e), true); }
  }

  // ===== Usuários (administração) =====
  async setNivel(usuario, nivel) {
    try {
      const { error } = await this.sb().rpc('agenda_admin_set_nivel', { p_usuario: usuario, p_nivel: nivel === 'admin' ? 'admin' : 'usuario' });
      if (error) throw error;
      await this.loadUsers(); this.notify('Nível de acesso atualizado.');
    } catch (e) { console.warn('[Hub] Erro ao atualizar nível:', e); this.notify('Erro ao atualizar nível: ' + errMsg(e), true); }
  }
  // Redefinir senha sem apagar a conta: o banco gera uma senha provisória (o perfil da pessoa é preservado)
  async resetPassword(usuario, nome) {
    if (!confirm('Redefinir a senha de ' + nome + '?\n\nSerá gerada uma senha provisória; a pessoa troca depois em "Meu perfil". Os dados do perfil são mantidos.')) return;
    try {
      const { data, error } = await this.sb().rpc('agenda_admin_reset_senha', { p_usuario: usuario });
      if (error) throw error;
      this.setState({ resetInfo: { nome, usuario, senha: data } });
    } catch (e) { console.warn('[Hub] Erro ao redefinir senha:', e); this.notify('Erro ao redefinir senha: ' + errMsg(e), true); }
  }
  renderVals() {
    const s = this.state, view = s.view;
    const set = o => () => this.setState(o);
    const prevent = fn => e => { e && e.preventDefault && e.preventDefault(); fn(); };
    const all = s.events;
    const eS = e => e.start || TODAY;
    const covers = (e, d) => eS(e) <= d && e.end >= d;
    const isFer = e => e.cat === 'ferias';
    const status = e => e.status === 'cancelado' ? 'cancelado' : e.status === 'concluido' ? 'concluido' : e.end < TODAY ? 'concluido' : covers(e, TODAY) ? 'em_andamento' : 'nao_iniciado';
    const evs = all.filter(e => !isFer(e)), fers = all.filter(e => isFer(e) && e.status !== 'cancelado');
    const catName = id => CATS.find(c => c[0] === id)[1];

    const me = this.cu();
    const myName = me ? me.name : '';
    // Dados do organograma, sobrepostos pelo perfil que cada servidor salvou (view perfis_publicos)
    // orgUser: pessoa do organograma -> usuário; orgNome: nome corrigido por um administrador
    const orgUser = {}, orgNome = {}; s.users.forEach(x => { const o = orgFor(x.usuario, x.nome); if (o && !orgUser[o[0]]) { orgUser[o[0]] = x.usuario.toLowerCase(); if (x.nomeOrg) orgNome[o[0]] = x.nomeOrg; } });
    const P = o => { const u = unitOf(o[0]), nm = orgNome[o[0]] || o[3]; const pf = (orgUser[o[0]] && s.publicByUser[orgUser[o[0]]]) || this.publicProfileFor(o[3]) || {};
      const img = fotoVer(pf.foto_url || o[6]), tel = pf.telefone || o[5], bday = /^\d{2}\/\d{2}/.test(pf.data_nascimento || '') ? pf.data_nascimento.slice(0, 5) : o[7];
      const sub = Object.values(SUBSTITUI).find(x => x.por === o[0]);
      return { id: o[0], name: nm, role: sub ? sub.nota : ((pf.cargo || '').trim() || o[2]), email: o[4], mailto: 'mailto:' + o[4], tel, img, hasImg: !!img, bgImg: img ? 'url("' + img + '")' : 'none', bday, d: bday, initials: ini(nm), unitId: u, unit: UNITS[u][0], color: UNITS[u][1], short: nm.split(' ').slice(0, 3).join(' '), open: () => { this.setState({ person: o[0] }); this.loadPersonAdmin(o[0]); }, hideImg }; };
    const people = ORG.map(P);
    const byId = id => people.find(p => p.id === id) || P([id, null, '', 'Carregando organograma', '', '', '', '']); // organograma só chega depois do login
    // chefia exibida (considera substituições cadastradas no organograma: quem responde pela chefia)
    const headOf = id => byId((SUBSTITUI[id] || {}).por || id);

    const goView = (v, extra) => prevent(() => this.setState({ view: v, rail: false, ...(extra || {}) }));
    const navDef = [
      ['', [['Início','ph-house',['inicio']],['Calendário','ph-calendar-blank',['agenda','cal']],['Unidades','ph-stack',['agenda','lista']]]],
      ['Pessoas', [['Central','ph-users-three',['pessoas','unidades']],['Colegiados','ph-users-four',['colegiados']]]],
      ['Gestão', [...(s.seiOk ? [['Processos SEI','ph-files',['sei']]] : []), ['Usuários','ph-user',['usuarios']]]],
      ['Atalhos externos', [['Portal SIPOFE','ph-monitor',null,'https://goiasgovbr.sharepoint.com/sites/SIPOFE'],['Conecta SIPOFE','ph-address-book',null,'https://sistemassub.github.io/contatossipofe/#home']]],
    ];
    const isOn = t => !!t && t[0] === view && (!t[1] || (view === 'agenda' ? (s.agTab === t[1] || (t[1] === 'lista' && s.agTab === 'unidade')) : true));
    const navGroups = navDef.map(([label, items], gi) => ({ label: label || ' ', pt: gi ? '10px' : '0', labelOp: s.rail && label ? 1 : 0,
      items: items.map(([lb, ic, t, url]) => { const on = isOn(t); return { label: lb, icon: 'ph-duotone ' + ic, href: url || '#', target: url ? '_blank' : '_self',
        go: t ? goView(t[0], t[1] ? (t[0] === 'agenda' ? { agTab: t[1] } : { pTab: t[1] }) : {}) : () => {}, bg: on ? '#f5c518' : 'transparent', color: on ? '#0b3d7a' : '#c9d8ec' }; }) }));
    const v = { colegiados: view === 'colegiados', inicio: view === 'inicio', agenda: view === 'agenda', pessoas: view === 'pessoas', relatorios: view === 'relatorios', usuarios: view === 'usuarios', sei: view === 'sei' && s.seiOk, ferias: view === 'ferias', perfil: view === 'perfil' };

    const firstNames = us => us.map(x => { const n = (s.users.find(y => y.usuario === x) || { nome: x }).nome.split(' '); return n[0] + (n.length > 1 ? ' ' + n[n.length - 1] : ''); });
    const evRow = e => { const st = ST[status(e)]; const u = UNITS[e.unit]; const canEdit = this.canEdit(e); const qc = (s.presencaQuem || {})[e.id] || [];
      return { id: e.id, title: e.title, t1: e.t1 || 'Dia todo', t2: e.t2 || '', icon: 'ph-duotone ' + CAT_ICON[e.cat], color: u[1], unit: u[0], cat: catName(e.cat),
        loc: e.loc || '', hasLoc: !!e.loc, resp: e.resp || e.person || '', hasResp: !!(e.resp || e.person), fst: e.fst || '', hasFst: !!e.fst, fstBg: e.fst ? FST[e.fst][0] : '', fstFg: e.fst ? FST[e.fst][1] : '',
        st: st[0], stBg: st[1], stFg: st[2], meta: [u[0], catName(e.cat), e.loc || e.person || ''].filter(Boolean).join(' · '), tag: e.fst || st[0], tagBg: e.fst ? FST[e.fst][0] : st[1], tagFg: e.fst ? FST[e.fst][1] : st[2], view: () => this.openView(e), edit: () => this.openEdit(e), dup: () => this.dup(e), del: () => this.del(e), canEdit,
        hasConf: qc.length > 0, conf: 'Confirmaram: ' + firstNames(qc).join(', ') }; };
    const groupBy = (list, asc = true) => { const mp = {}; list.forEach(e => { const k = eS(e); (mp[k] = mp[k] || []).push(e); });
      return Object.keys(mp).sort((a, b) => asc ? a.localeCompare(b) : b.localeCompare(a)).map(k => ({ label: longDate(k), wd: WDF[dt(k).getDay()], rows: mp[k].sort((a, b) => (a.t1 || '').localeCompare(b.t1 || '')).map(evRow) })); };

    // ---------- Início
    const ferNow = fers.filter(e => covers(e, TODAY));
    const nextE = s.myNextDone ? (evs.find(e => e.id === s.myNextId) || null) : null;
    const todayEv = evs.filter(e => covers(e, TODAY)).length;
    const hl = todayEv ? { pre: 'Você tem ', main: todayEv + (todayEv > 1 ? ' compromissos' : ' compromisso'), post: ' hoje.' }
      : { pre: 'Agenda livre hoje. ', main: nextE ? nextE.title : '', post: nextE ? ' ' + (eS(nextE) <= TODAY ? 'está em andamento' : rel(diff(TODAY, eS(nextE)))) + '.' : '' };
    const nextEv = nextE ? { title: nextE.title, meta: WD[dt(eS(nextE)).getDay()] + ', ' + dm(eS(nextE)) + (nextE.end > eS(nextE) ? ' – ' + dm(nextE.end) : '') + (nextE.t1 ? ' · ' + nextE.t1 + '–' + nextE.t2 : '') + (nextE.loc ? ' · ' + nextE.loc : ''), rel: eS(nextE) <= TODAY ? 'em andamento' : rel(diff(TODAY, eS(nextE))), dot: ' · ' } : { title: s.myNextDone ? 'Nenhum evento na sua agenda' : 'Carregando…', meta: s.myNextDone ? 'Confirme presença nos eventos para vê-los aqui' : '', rel: '', dot: '' };
    const upcoming = all.filter(e => e.start && e.start >= TODAY && status(e) !== 'cancelado').sort((a, b) => a.start.localeCompare(b.start)).slice(0, 5).map((e, i) => { const hot = i === 0;
      return { dow: WD[dt(e.start).getDay()], dm: dm(e.start), day: e.start.slice(8, 10), mon: MONTHS[+e.start.slice(5, 7) - 1].slice(0, 3), title: e.title, unit: UNITS[e.unit][0], color: hot ? '#fff' : UNITS[e.unit][1],
        range: e.end !== e.start ? 'até ' + dm(e.end) : (e.t1 ? e.t1 + '–' + e.t2 : 'Dia todo'), rel: rel(diff(TODAY, e.start)),
        bg: hot ? '#1f9d4c' : '#fff', fg: hot ? '#fff' : '#122019', border: hot ? '#1f9d4c' : '#e4e8e6', sub: hot ? '#dcf2e3' : '#7a867f' }; });
    const ferRow = e => { const now = covers(e, TODAY); return { name: e.person || e.title, unit: UNITS[e.unit][0], kind: e.kind || 'Férias',
      period: e.start ? (e.start === e.end ? dm(e.start) : dm(e.start) + ' – ' + dm(e.end)) : 'até ' + dm(e.end), rel: now ? 'agora' : rel(diff(TODAY, e.start)),
      badgeBg: now ? '#fdf1c4' : '#e7eef8', badgeFg: now ? '#7a5d00' : '#0b4f9c' }; };
    const ferSorted = fers.filter(e => e.end >= TODAY).sort((a, b) => eS(a).localeCompare(eS(b)));
    const feriasRows = ferSorted.slice(0, 6).map(ferRow);
    // Visão geral: quem está de férias hoje (até quando) e as próximas
    const ferHoje = ferNow.slice().sort((a, b) => a.end.localeCompare(b.end)).map(e => ({ name: e.person || e.title, unit: UNITS[e.unit][0], color: UNITS[e.unit][1], kind: e.kind || 'Férias',
      until: 'até ' + dm(e.end) + (e.end.slice(0, 4) !== TODAY.slice(0, 4) ? '/' + e.end.slice(0, 4) : ''), volta: 'volta ' + rel(diff(TODAY, addDays(e.end, 1))) }));
    const ferProx = ferSorted.filter(e => !covers(e, TODAY)).slice(0, 4).map(ferRow);
    const links = [['SIPOFE','Portal da Rede de Planejamento (SharePoint)','ph-share-network','#1f9d4c','#fff','https://goiasgovbr.sharepoint.com/sites/SIPOFE'],['Projetos SCPMA','Acompanhamento dos projetos da SCPMA','ph-kanban','#0b4f9c','#fff','https://projetoscpma.netlify.app/'],['Portal do Aluno','Cursos e capacitações','ph-graduation-cap','#f5c518','#0b3d7a','https://sgc.escoladegoverno.go.gov.br/'],['SEI','Sistema Eletrônico de Informações','ph-files','#0b3d7a','#fff','https://sei.go.gov.br/']]
      .map(([name, desc, ic, bg, fg, url]) => ({ name, desc: url ? desc : desc + ' · link em breve', icon: 'ph-duotone ' + ic, bg, fg, url, hasUrl: !!url, noUrl: !url }));
    const curMon = TODAY.slice(5, 7), curMonName = MONTHS[+curMon - 1];
    const aniv = people.filter(p => p.bday && p.bday.slice(3, 5) === curMon).sort((a, b) => a.bday.localeCompare(b.bday));

    // ---------- Agenda
    const agT = { cal: ['Calendário', 'Navegue pelos meses e visualizações'], lista: ['Unidades', 'Compromissos de todas as unidades — busque e filtre na lista'], unidade: ['Unidades', 'Selecione uma unidade para visualizar sua agenda'] };
    const ag = { title: agT[s.agTab][0], sub: agT[s.agTab][1], isCal: s.agTab === 'cal', isLista: s.agTab === 'lista', isUnidade: s.agTab === 'unidade',
      tabs: [['cal','Calendário','ph-calendar-blank'],['lista','Unidades','ph-stack']].map(([id, name, ic]) => { const on = s.agTab === id || (id === 'lista' && s.agTab === 'unidade'); return { name, icon: 'ph-duotone ' + ic, pick: set({ agTab: id }), bg: on ? '#1f9d4c' : 'transparent', fg: on ? '#fff' : '#3d4943', fw: on ? '600' : '500' }; }),
      isUni: s.agTab === 'lista' || s.agTab === 'unidade',
      formatos: [['lista','Lista','ph-list-bullets'],['unidade','Por unidade','ph-stack']].map(([id, name, ic]) => { const on = s.agTab === id; return { name, icon: 'ph-duotone ' + ic, pick: set({ agTab: id }), bg: on ? '#fff' : 'transparent', fg: on ? '#0b3d7a' : '#7a867f', sh: on ? '0 1px 3px #0b2b5524' : 'none', fw: on ? '600' : '500' }; }) };
    const [y, m] = s.ym;
    const unitOk = (e, arr) => !arr.length || arr.includes(e.unit);
    const calAll = all.filter(e => unitOk(e, s.calUnits));
    const toggle = (key, id) => () => this.setState(st => { const a = st[key]; return { [key]: a.includes(id) ? a.filter(x => x !== id) : a.concat(id) }; });
    const chipsFor = key => Object.entries(UNITS).map(([id, [name, color]]) => { const on = s[key].includes(id); return { name, color, pick: toggle(key, id), bg: on ? '#e7eef8' : 'transparent', fg: on ? '#0b3d7a' : '#5f6b65', fw: on ? '600' : '500' }; });
    const off = (new Date(y, m, 1).getDay() + 6) % 7, nd = new Date(y, m + 1, 0).getDate();
    // ---------- Prazos e datas (camada própria, separada dos eventos)
    const pf = s.pfUtil !== false, pzOffL = s.pzOff || [], ferOn = !pzOffL.includes('fer'), meAdm = !!(this.cu() && this.cu().admin);
    const pzC = c => PZ_CATS[c] || PZ_CATS.outro;
    const pzMonth = this.prazosEntre(iso(y, m, 1), iso(y, m, nd)), pzOn = (list, d) => list.filter(p => p.ini <= d && p.fim >= d);
    const goDay = d => () => this.setState({ day: d, ym: [+d.slice(0, 4), +d.slice(5, 7) - 1], calMode: 'mes', agTab: 'cal', view: 'agenda' });
    const pzPer = p => p.fim !== p.ini ? 'De ' + dm(p.ini) + ' a ' + dm(p.fim) : '';
    const pzItem = (p, d) => ({ tag: pzC(p.cat)[0], titulo: p.titulo, color: pzC(p.cat)[1], per: pzPer(p), hasPer: p.fim !== p.ini, quem: p.quem || '', hasQuem: !!p.quem,
      etapa: p.etapa || '', hasEtapa: !!p.etapa, obs: p.obs || '', hasObs: !!p.obs, canEdit: meAdm && !p.rec, edit: () => this.pzOpen(p), go: goDay(d || p.ini) });
    const diaInfo = d => { const w = dt(d).getDay(), f = feriado(d), u = ordemUtil(d, pf);
      if (u) return { txt: u + 'º dia útil do mês' + (f ? ' · ' + f.nome + ' (ponto facultativo)' : ''), util: true };
      if (w === 0 || w === 6) return { txt: 'Fim de semana' + (f ? ' · ' + f.nome : ''), util: false };
      return { txt: (f.tipo === 'facultativo' ? 'Ponto facultativo · ' : 'Feriado · ') + f.nome, util: false }; };
    const cells = [];
    for (let i = 0; i < off; i++) cells.push({ n: '', ev: [], vis: 'hidden', bg: 'transparent', outline: 'none', numBg: 'transparent', numFg: '#122019', pick: () => {} });
    for (let n = 1; n <= nd; n++) {
      const d = iso(y, m, n), wk = (off + n - 1) % 7 >= 5;
      const list = calAll.filter(e => !isFer(e) && covers(e, d)).map(e => ({ title: e.title, color: UNITS[e.unit][1], icon: 'ph-fill ph-circle' }))
        .concat(calAll.filter(e => isFer(e) && e.status !== 'cancelado' && covers(e, d)).map(e => ({ title: (e.person || e.title).split(' ')[0] + ' — ' + (e.kind || 'Férias').toLowerCase(), color: UNITS[e.unit][1], icon: 'ph-fill ph-umbrella' })));
      // prazos de vários dias: só no início, no fim, nas segundas e no dia 1º (o painel do dia mostra todos os dias)
      const items = list.concat(pzOn(pzMonth, d).filter(p => p.ini === p.fim || d === p.ini || d === p.fim || dt(d).getDay() === 1 || n === 1)
        .map(p => ({ title: (p.ini !== p.fim && d === p.fim ? 'Fim: ' : '') + p.titulo + (p.ini !== p.fim ? ' (até ' + dm(p.fim) + ')' : ''), color: pzC(p.cat)[1], icon: 'ph-fill ph-flag' })));
      const shown = items.length <= 4 ? items : items.slice(0, 3).concat({ title: '+' + (items.length - 3) + ' mais', color: 'transparent', icon: 'ph-fill ph-circle' });
      const fe = feriado(d), du = ordemUtil(d, pf), ferDia = fe && naoUtil(d, pf) && !wk;
      cells.push({ n, ev: shown, vis: 'visible', pick: set({ day: d }), bg: ferDia ? '#f1f3f6' : wk ? '#f6f8f7' : '#fff', outline: d === s.day ? '2px solid #0b4f9c' : 'none',
        du: du ? du + 'º útil' : (fe && ferOn ? fe.nome + (fe.tipo === 'facultativo' ? ' · pf' : '') : ''), duFg: du ? '#9aa5a0' : '#667085', duTitle: fe ? fe.nome + (fe.tipo === 'facultativo' ? ' (ponto facultativo)' : '') : '',
        numBg: d === TODAY ? '#1f9d4c' : 'transparent', numFg: d === TODAY ? '#fff' : wk ? '#7a867f' : '#122019' });
    }
    const selEv = calAll.filter(e => !isFer(e) && covers(e, s.day)).map(e => ({ title: e.title, time: e.t1 ? e.t1 + '–' + e.t2 : 'Dia todo', unit: UNITS[e.unit][0], color: UNITS[e.unit][1], loc: e.loc || '—', view: () => this.openView(e) }));
    const selFer = calAll.filter(e => isFer(e) && e.status !== 'cancelado' && covers(e, s.day)).map(e => ({ name: e.person || e.title, unit: UNITS[e.unit][0], until: (e.kind || 'Férias') + ' até ' + dm(e.end) + (e.end.slice(0, 4) !== s.day.slice(0, 4) ? '/' + e.end.slice(0, 4) : '') }));
    const sd = dt(s.day);
    const selPz = pzOn(this.prazosEntre(s.day, s.day), s.day).map(p => pzItem(p, s.day)), selInfo = diaInfo(s.day);
    const proxPz = this.prazosEntre(addDays(s.day, 1), addDays(s.day, 14)).filter(p => p.ini > s.day).slice(0, 8).map(p => ({ d: dm(p.ini), wd: WD[dt(p.ini).getDay()], titulo: p.titulo, sub: pzC(p.cat)[0] + (p.quem ? ' · ' + p.quem : ''), color: pzC(p.cat)[1], go: goDay(p.ini) }));
    const sel = { n: sd.getDate(), label: s.day === TODAY ? 'Hoje' : WDF[sd.getDay()], sub: 'de ' + MONTHS[sd.getMonth()].toLowerCase() + ' · ' + (selEv.length === 1 ? '1 evento' : selEv.length + ' eventos'), ev: selEv, empty: !selEv.length && !selPz.length, fer: selFer, hasFer: selFer.length > 0,
      status: selInfo.txt, stBg: selInfo.util ? '#1f9d4c33' : '#ffffff1f', stFg: selInfo.util ? '#bdf0cc' : '#c9d8ec',
      pz: selPz, hasPz: selPz.length > 0, canAddPz: meAdm, addPz: () => this.pzOpen(null, s.day), prox: proxPz, hasProx: proxPz.length > 0, proxTit: s.day === TODAY ? 'Prazos nos próximos 14 dias' : 'Prazos nos 14 dias após ' + dm(s.day) };
    const shift = k => () => { if (s.calMode === 'semana') { const nx = addDays(s.day, 7 * k), d = dt(nx); this.setState({ day: nx, ym: [d.getFullYear(), d.getMonth()] }); } else { const d = new Date(y, m + k, 1); this.setState({ ym: [d.getFullYear(), d.getMonth()], day: isoOf(d) }); } };
    const monday = addDays(s.day, -((sd.getDay() + 6) % 7)), sunday = addDays(monday, 6), pzWeek = this.prazosEntre(monday, sunday);
    const week = [0,1,2,3,4,5,6].map(i => { const d = addDays(monday, i), t = d === TODAY;
      const ev = calAll.filter(e => covers(e, d)).sort((a, b) => (a.t1 || '').localeCompare(b.t1 || '')).map(e => ({ title: e.title, time: e.t1 ? e.t1 + '–' + e.t2 : 'Dia todo', color: UNITS[e.unit][1], unit: UNITS[e.unit][0], view: () => this.openView(e), bg: t ? '#fff' : UNITS[e.unit][1] + '1f' }))
        .concat(pzOn(pzWeek, d).map(p => ({ title: p.titulo, time: 'Prazo', color: pzC(p.cat)[1], unit: pzC(p.cat)[0], view: goDay(d), bg: t ? '#fff' : pzC(p.cat)[2] })));
      const fw = feriado(d), uw = ordemUtil(d, pf);
      return { dow: WD[dt(d).getDay()].toUpperCase(), num: +d.slice(8, 10), ev, empty: !ev.length, du: uw ? uw + 'º útil' : (fw && ferOn ? fw.nome : ''), bg: t ? '#1f9d4c' : '#fff', fg: t ? '#fff' : '#122019', sub: t ? '#dcf2e3' : '#7a867f', border: t ? '#1f9d4c' : '#e4e8e6' }; });
    const weekTitle = (+monday.slice(8, 10)) + (monday.slice(5, 7) !== sunday.slice(5, 7) ? ' de ' + MONTHS[+monday.slice(5, 7) - 1].toLowerCase() : '') + ' – ' + (+sunday.slice(8, 10)) + ' de ' + MONTHS[+sunday.slice(5, 7) - 1].toLowerCase();
    const mS = iso(y, m, 1), mE = iso(y, m, nd);
    const inMonth = e => eS(e) <= mE && e.end >= mS;
    const agendaGroups = (() => { const mp = {}; const add = (k, r) => { (mp[k] = mp[k] || []).push(r); };
      calAll.filter(inMonth).forEach(e => add(eS(e), Object.assign(evRow(e), { ord: 0 })));
      pzMonth.forEach(p => add(p.ini < mS ? mS : p.ini, { ord: 1, view: goDay(p.ini < mS ? mS : p.ini), color: pzC(p.cat)[1], t1: p.fim !== p.ini ? 'até ' + dm(p.fim) : 'Prazo', title: p.titulo,
        meta: [pzC(p.cat)[0], p.etapa, p.quem, p.obs].filter(Boolean).join(' · '), hasConf: false, conf: '', tag: p.rec ? 'Recorrente' : 'Prazo', tagBg: pzC(p.cat)[2], tagFg: pzC(p.cat)[3] }));
      if (ferOn) for (let i = 1; i <= nd; i++) { const k = iso(y, m, i), f = feriado(k); if (f) add(k, { ord: 2, view: goDay(k), color: PZ_CATS.fer[1], t1: 'Dia todo', title: f.nome + (f.tipo === 'facultativo' ? ' (ponto facultativo)' : f.tipo === 'municipal' ? ' (Goiânia)' : ''), meta: 'Feriado', hasConf: false, conf: '', tag: f.tipo === 'facultativo' ? 'Ponto facultativo' : 'Feriado', tagBg: PZ_CATS.fer[2], tagFg: PZ_CATS.fer[3] }); }
      return Object.keys(mp).sort().map(k => ({ label: longDate(k), wd: WDF[dt(k).getDay()] + (ordemUtil(k, pf) ? ' · ' + ordemUtil(k, pf) + 'º dia útil' : ''), rows: mp[k].sort((a, b) => a.ord - b.ord || String(a.t1).localeCompare(String(b.t1))) })); })();
    const tlRows = Object.entries(UNITS).filter(([id]) => !s.calUnits.length || s.calUnits.includes(id)).map(([id, [name, color]]) => { const lanes = [];
      const bars = calAll.filter(e => e.unit === id && inMonth(e)).sort((a, b) => eS(a).localeCompare(eS(b))).map(e => {
        const a = eS(e) < mS ? 1 : +eS(e).slice(8, 10), b = e.end > mE ? nd : +e.end.slice(8, 10);
        let lane = lanes.findIndex(l => l < a); if (lane < 0) { lane = lanes.length; lanes.push(b); } else lanes[lane] = b;
        return { title: e.title, col: a + ' / ' + (b + 1), row: String(lane + 1), bg: color, fg: '#fff', opacity: isFer(e) ? '0.75' : '1', view: () => this.openView(e) }; });
      return { name, color, bars, minH: Math.max(1, lanes.length) * 30 + 'px' }; });
    if (pzMonth.length) { const lanes = [];
      const bars = pzMonth.map(p => { const a = p.ini < mS ? 1 : +p.ini.slice(8, 10), b = p.fim > mE ? nd : +p.fim.slice(8, 10);
        let lane = lanes.findIndex(l => l < a); if (lane < 0) { lane = lanes.length; lanes.push(b); } else lanes[lane] = b;
        return { title: p.titulo, col: a + ' / ' + (b + 1), row: String(lane + 1), bg: pzC(p.cat)[1], fg: p.cat === 'mensal' ? '#1d1a00' : '#fff', opacity: '1', view: goDay(p.ini < mS ? mS : p.ini) }; });
      tlRows.unshift({ name: 'Prazos', color: '#0b3d7a', bars, minH: Math.max(1, lanes.length) * 30 + 'px' }); }
    const tlDays = Array.from({ length: nd }, (_, i) => { const d = iso(y, m, i + 1); return { n: i + 1, fg: d === TODAY ? '#fff' : ((off + i) % 7 >= 5 ? '#9aa5a0' : '#3d4943'), bg: d === TODAY ? '#1f9d4c' : 'transparent' }; });
    const cal = { title: s.calMode === 'semana' ? weekTitle : MONTHS[m] + ' de ' + y, m: String(m), y: String(y),
      months: MONTHS.map((n, i) => ({ v: String(i), n })), years: [...new Set([y - 1, y, y + 1].concat(all.map(e => +String(e.start || '').slice(0, 4)).filter(Boolean)))].sort().map(String).map(x => ({ v: x, n: x })),
      setMonth: e => { const mm = +e.target.value; this.setState({ ym: [y, mm], day: iso(y, mm, 1) }); }, setYear: e => { const yy = +e.target.value; this.setState({ ym: [yy, m], day: iso(yy, m, 1) }); },
      modes: [['mes','Mês','ph-calendar-blank'],['semana','Semana','ph-columns'],['agenda','Agenda','ph-list-dashes'],['timeline','Linha do tempo','ph-chart-bar-horizontal']].map(([id, name, ic]) => { const on = s.calMode === id; return { name, icon: 'ph-duotone ' + ic, pick: set({ calMode: id }), bg: on ? '#fff' : 'transparent', fg: on ? '#0b3d7a' : '#7a867f', sh: on ? '0 1px 3px #0b2b5524' : 'none', fw: on ? '600' : '500' }; }),
      isMes: s.calMode === 'mes', isSemana: s.calMode === 'semana', isAgenda: s.calMode === 'agenda', isTl: s.calMode === 'timeline',
      cells, week, agendaGroups, agendaEmpty: !agendaGroups.length, tlRows, tlDays,
      tiles: (() => { const fut = this.prazosEntre(TODAY, addDays(TODAY, 120)).filter(p => p.ini >= TODAY);
        return [['Monitoramento mensal', p => p.cat === 'mensal' && p.rec], ['Monitoramento dos indicadores', p => p.cat === 'ind' && p.rec], ['Próximo marco', p => !p.rec]].map(([rot, f]) => { const p = fut.find(f);
          if (!p) return { rot, has: false, none: true, txt: 'Sem datas futuras', mon: '', day: '', rel: '', color: '#98A2B3', fg: '#fff', go: () => {} };
          return { rot, has: true, none: false, mon: MONTHS[+p.ini.slice(5, 7) - 1].slice(0, 3).toUpperCase(), day: +p.ini.slice(8, 10), color: pzC(p.cat)[1], fg: p.cat === 'mensal' ? '#1d1a00' : '#fff',
            txt: p.rec ? WDF[dt(p.ini).getDay()] + ' · ' + ordemUtil(p.ini, pf) + 'º dia útil' : p.titulo, rel: rel(diff(TODAY, p.ini)), go: goDay(p.ini) }; }); })(), tlCols: 'repeat(' + nd + ',minmax(0,1fr))', units: chipsFor('calUnits') };

    let from = s.from, to = s.to;
    const [ly, lm] = s.lym;
    if (s.per === 'mes') { from = iso(ly, lm, 1); to = iso(ly, lm, new Date(ly, lm + 1, 0).getDate()); }
    if (s.per === 'prox') { from = TODAY; to = addDays(TODAY, 30); }
    if (s.per === 'todos') { from = ''; to = ''; }
    const lq = (s.lq || '').trim().toLowerCase();
    const base = all.filter(e => (!from || e.end >= from) && (!to || eS(e) <= to) && (s.fCat === 'all' || e.cat === s.fCat) && (s.fFst === 'all' || e.fst === s.fFst) && (s.fPrio === 'all' || e.prio === s.fPrio) && unitOk(e, s.lUnits) && (!lq || (e.title + ' ' + (e.loc || '') + ' ' + (e.resp || '') + ' ' + (e.person || '')).toLowerCase().includes(lq)));
    const lf = base.filter(e => s.fSt === 'all' || status(e) === s.fSt);
    const onSel = k => e => { const val = e.target.value; this.setState({ [k]: val }); };
    const evHead = ['Data início', 'Data fim', 'Horário', 'Título', 'Unidade', 'Categoria', 'Status', 'Local', 'Responsável', 'Confirmaram'];
    const evRowsX = list => list.map(e => [e.start ? dm(e.start) + '/' + e.start.slice(0, 4) : '', dm(e.end) + '/' + e.end.slice(0, 4), e.t1 ? e.t1 + '-' + e.t2 : 'Dia todo', e.title, UNITS[e.unit][0], catName(e.cat), e.fst ? 'Férias ' + e.fst.toLowerCase() : ST[status(e)][0], e.loc || '', e.resp || e.person || '', firstNames((s.presencaQuem || {})[e.id] || []).join(', ')]);
    const csv = () => { this.exportCsv('eventos-scpma', evHead, evRowsX(lf)); this.setState({ expOpen: false }); };
    const ics = () => { const fx = (d, t) => d.replace(/-/g, '') + (t ? 'T' + t.replace(':', '') + '00' : '');
      const lines = ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Hub SCPMA//PT'];
      lf.forEach(e => lines.push('BEGIN:VEVENT', 'UID:' + e.id + '@hubscpma', e.t1 ? 'DTSTART:' + fx(eS(e), e.t1) : 'DTSTART;VALUE=DATE:' + fx(eS(e)), e.t2 ? 'DTEND:' + fx(e.end, e.t2) : 'DTEND;VALUE=DATE:' + fx(addDays(e.end, 1)), 'SUMMARY:' + e.title, 'LOCATION:' + (e.loc || ''), 'END:VEVENT'));
      lines.push('END:VCALENDAR'); this.download('eventos-scpma.ics', lines.join('\r\n'), 'text/calendar'); this.setState({ expOpen: false }); };
    const catOptsF = [{ v: 'all', n: 'Todas' }].concat(CATS.map(([x, n]) => ({ v: x, n })));
    const active = [];
    if (s.fCat !== 'all') active.push({ label: catName(s.fCat), remove: set({ fCat: 'all' }) });
    if (s.fPrio !== 'all') active.push({ label: 'Prioridade ' + PRIO.find(p => p[0] === s.fPrio)[1].toLowerCase(), remove: set({ fPrio: 'all' }) });
    if (s.per !== 'mes') active.push({ label: s.per === 'todos' ? 'Todos os períodos' : s.per === 'prox' ? 'Próximos 30 dias' : 'Período personalizado', remove: set({ per: 'mes' }) });
    if (s.fSt !== 'all') active.push({ label: ST[s.fSt][0], remove: set({ fSt: 'all' }) });
    if (s.fFst !== 'all') active.push({ label: 'Férias ' + s.fFst.toLowerCase(), remove: set({ fFst: 'all' }) });
    s.lUnits.forEach(id => active.push({ label: UNITS[id][0], remove: () => this.setState(st => ({ lUnits: st.lUnits.filter(x => x !== id) })) }));
    const stCount = k => base.filter(e => k === 'all' || status(e) === k).length;
    const lista = { q: s.lq || '', setQ: e => this.setState({ lq: e.target.value }), from, to, fCat: s.fCat, fFst: s.fFst, fPrio: s.fPrio, isCustom: s.per === 'custom',
      pers: [['mes','Mês selecionado'],['todos','Todos'],['prox','Próximos 30 dias'],['custom','Personalizado']].map(([id, name]) => { const on = s.per === id; return { name, pick: set({ per: id }), bg: on ? '#fff' : 'transparent', fg: on ? '#0b3d7a' : '#5f6b65', sh: on ? '0 1px 3px #0b2b551f' : 'none' }; }),
      catOpts: catOptsF, fstOpts: [{ v: 'all', n: 'Todas' }].concat(Object.keys(FST).map(x => ({ v: x, n: x }))), prioOpts: [{ v: 'all', n: 'Todas' }].concat(PRIO.map(([x, n]) => ({ v: x, n }))),
      setFrom: onSel('from'), setTo: onSel('to'), setCat: onSel('fCat'), setFst: onSel('fFst'), setPrio: onSel('fPrio'),
      units: Object.entries(UNITS).map(([id, [name, color]]) => { const on = s.lUnits.includes(id); return { name, color, pick: toggle('lUnits', id), bg: on ? '#e7eef8' : '#fff', fg: on ? '#0b3d7a' : '#3d4943', fw: on ? '600' : '500', border: on ? '#0b4f9c' : '#e4e8e6' }; }),
      clear: set({ fCat: 'all', fFst: 'all', fPrio: 'all', lUnits: [], fSt: 'all', per: 'mes' }),
      // navegação por mês da lista
      isMonth: s.per === 'mes', monthTitle: s.per === 'mes' ? MONTHS[lm] + ' de ' + ly : s.per === 'todos' ? 'Todos os períodos' : s.per === 'prox' ? 'Próximos 30 dias' : 'Período personalizado',
      prevM: () => this.setState(st => { const d = new Date(st.lym[0], st.lym[1] - 1, 1); return { per: 'mes', lym: [d.getFullYear(), d.getMonth()] }; }),
      nextM: () => this.setState(st => { const d = new Date(st.lym[0], st.lym[1] + 1, 1); return { per: 'mes', lym: [d.getFullYear(), d.getMonth()] }; }),
      thisM: () => this.setState({ per: 'mes', lym: [+TODAY.slice(0, 4), +TODAY.slice(5, 7) - 1] }),
      lm: String(lm), ly: String(ly), setLm: e => { const v = +e.target.value; this.setState(st => ({ per: 'mes', lym: [st.lym[0], v] })); }, setLy: e => { const v = +e.target.value; this.setState(st => ({ per: 'mes', lym: [v, st.lym[1]] })); },
      monthOpts: MONTHS.map((n, i) => ({ v: String(i), n })), yearOpts: [...new Set([ly - 1, ly, ly + 1, +TODAY.slice(0, 4)].concat(all.map(e => +String(e.start || '').slice(0, 4)).filter(Boolean)))].sort().map(x => ({ v: String(x), n: String(x) })),
      showAll: set({ per: 'todos' }),
      per: s.per, setPer: onSel('per'), perOpts: [['mes','Mês selecionado'],['todos','Todos'],['prox','Próximos 30 dias'],['custom','Personalizado']].map(([v, n]) => ({ v, n })),
      fSt: s.fSt, setSt: onSel('fSt'), stOpts: [{ v: 'all', n: 'Todos' }].concat(Object.entries(ST).map(([x, a]) => ({ v: x, n: a[0] }))),
      sort: s.asc ? 'asc' : 'desc', setSort: e => this.setState({ asc: e.target.value === 'asc' }), sortOpts: [{ v: 'asc', n: 'Mais antigos primeiro' }, { v: 'desc', n: 'Mais recentes primeiro' }],
      summary: lf.length + (lf.length === 1 ? ' evento' : ' eventos') + ' · ' + lf.filter(e => status(e) === 'em_andamento').length + ' em andamento',
      filtOpen: !!s.filtOpen, expOpen: !!s.expOpen, toggleFilt: () => this.setState(st => ({ filtOpen: !st.filtOpen, expOpen: false })), toggleExp: () => this.setState(st => ({ expOpen: !st.expOpen, filtOpen: false })),
      filtBg: active.length ? '#eaf6ee' : '#fff', filtBorder: active.length ? '#1f9d4c' : '#e4e8e6', active, hasActive: active.length > 0, activeCount: active.length, n: lf.length,
      stTabs: [['all','Todos'],['em_andamento','Em andamento'],['nao_iniciado','Não iniciados'],['concluido','Concluídos']].map(([id, name]) => { const on = s.fSt === id; return { name, n: stCount(id), pick: set({ fSt: id }), bg: on ? '#1f9d4c' : 'transparent', fg: on ? '#fff' : '#3d4943', cBg: on ? '#ffffff33' : '#e4e8e6', cFg: on ? '#fff' : '#3d4943' }; }),
      sortLabel: s.asc ? 'Mais antigos primeiro' : 'Mais recentes primeiro', toggleSort: set({ asc: !s.asc }),
      groups: groupBy(lf, s.asc), empty: !lf.length, csv, ics, print: () => { this.setState({ expOpen: false }); this.exportPdf('Eventos — Hub SCPMA', lista.monthTitle || '', evHead, evRowsX(lf)); } };
    const uWhen = s.uWhen || 'prox';
    const inUnit = e => s.uSel === 'all' || e.unit === s.uSel;
    const whenOk = e => uWhen === 'todos' || (uWhen === 'prox' ? e.end >= TODAY : e.end < TODAY);
    const uq = (s.uq || '').trim().toLowerCase();
    const uBase = all.filter(e => inUnit(e) && whenOk(e) && (!uq || (e.title + ' ' + (e.loc || '') + ' ' + (e.resp || '') + ' ' + (e.person || '')).toLowerCase().includes(uq)));
    const ul = uBase.filter(e => s.uCat === 'all' || e.cat === s.uCat);
    const selColor = s.uSel === 'all' ? '#0b3d7a' : UNITS[s.uSel][1];
    const headP = headOf(s.uSel === 'all' ? 1 : UNIT_HEAD[s.uSel]);
    const uAll = all.filter(inUnit);
    const porUnidade = { color: selColor, sigla: s.uSel === 'all' ? 'Todas as unidades' : UNITS[s.uSel][0], full: s.uSel === 'all' ? 'Subsecretaria de Planejamento, Monitoramento e Avaliação' : UNIT_FULL[s.uSel], head: headP,
      stats: [{ v: uAll.length, l: 'compromissos' }, { v: uAll.filter(e => !isFer(e) && e.end >= TODAY).length, l: 'eventos a seguir' }, { v: uAll.filter(e => isFer(e) && e.end >= TODAY).length, l: 'férias e licenças' }],
      list: [['all','Todas','#0b3d7a']].concat(Object.entries(UNITS).map(([id, [n, c]]) => [id, n, c])).map(([id, name, color]) => { const on = s.uSel === id; const n = all.filter(e => id === 'all' || e.unit === id).length;
        return { name, color, pick: set({ uSel: id, uCat: 'all' }), bg: on ? color : '#fff', fg: on ? '#fff' : '#122019', sub: on ? '#ffffffcc' : '#7a867f', border: on ? color : '#e4e8e6', count: n === 1 ? '1 compromisso' : n + ' compromissos', mine: !!me && id === me.unit, mineBg: on ? '#ffffff33' : '#dcf2e3', mineFg: on ? '#fff' : '#146c35' }; }),
      cats: [['all','Todas','ph-squares-four']].concat(CATS.map(([id, n]) => [id, n, CAT_ICON[id]])).map(([id, name, ic]) => ({ id, name, icon: 'ph-duotone ' + ic, n: id === 'all' ? uBase.length : uBase.filter(e => e.cat === id).length })).filter(c => c.id === 'all' || c.n > 0)
        .map(c => { const on = s.uCat === c.id; return { ...c, pick: set({ uCat: c.id }), bg: on ? '#122019' : '#fff', fg: on ? '#fff' : '#122019', border: on ? '#122019' : '#e4e8e6' }; }),
      whens: [['prox','Próximos'],['pass','Realizados'],['todos','Todos']].map(([id, name]) => { const on = uWhen === id; return { name, pick: set({ uWhen: id }), bg: on ? '#fff' : 'transparent', fg: on ? '#0b3d7a' : '#5f6b65', sh: on ? '0 1px 3px #0b2b551f' : 'none' }; }),
      groups: groupBy(ul, uWhen !== 'pass'), empty: !ul.length };

    // ---------- Pessoas
    const peT = { unidades: ['Servidores e unidades', 'Quem é quem na SCPMA — unidades, chefias e contatos'], diretorio: ['Diretório', people.length + ' servidores na SCPMA'], org: ['Organograma', 'Subsecretaria de Planejamento, Monitoramento e Avaliação · clique em um nome para ver os dados'] };
    const octS = TODAY.slice(0, 8) + '01', octE = addDays(iso(+TODAY.slice(0, 4), +curMon, 1), -1);
    const q = s.q.trim().toLowerCase();
    const dU = s.dUnits || [];
    const plist = people.filter(p => (!dU.length || dU.includes(p.unitId)) && (!q || (p.name + ' ' + p.role + ' ' + p.unit).toLowerCase().includes(q)))
      .slice().sort((a, b) => a.name.localeCompare(b.name, 'pt', { sensitivity: 'base' })); // ordem alfabética (primeiro nome)
    const kids = id => ORG.filter(o => o[1] === id && !SUBST_IDS.has(o[0])).sort((x, z) => x[3].localeCompare(z[3], 'pt'));
    const brs = kids(1); const staffB = brs.find(b => !kids(b[0]).some(c => kids(c[0]).length)) || [0];
    const org = { top: byId(1), staff: { head: byId(staffB[0]), members: kids(staffB[0]).map(o => byId(o[0])) },
      branches: brs.filter(b => b !== staffB).map(b => { const ch = kids(b[0]); const hp = headOf(b[0]);
        return { head: hp, unit: hp.unit, color: hp.color, assessores: ch.filter(c => !kids(c[0]).length).map(o => byId(o[0])), hasAss: ch.some(c => !kids(c[0]).length),
          groups: ch.filter(c => kids(c[0]).length).map(g => { const gp = byId(g[0]); return { head: gp, unit: gp.unit, color: gp.color, members: kids(g[0]).map(o => byId(o[0])) }; }) }; }) };
    const pe = { title: 'Central', sub: peT[s.pTab][1], isUnidades: s.pTab === 'unidades', isDir: s.pTab === 'diretorio', isOrg: s.pTab === 'org', total: people.length,
      tabs: [['unidades','Unidades','ph-buildings'],['org','Organograma','ph-tree-structure'],['diretorio','Diretório','ph-address-book']].map(([id, name, ic]) => { const on = s.pTab === id; return { name, icon: 'ph-duotone ' + ic, pick: set({ pTab: id }), bg: on ? '#1f9d4c' : 'transparent', fg: on ? '#fff' : '#3d4943', fw: on ? '600' : '500' }; }),
      unitCards: Object.entries(UNITS).map(([id, [sigla, color]]) => { const ps = people.filter(p => p.unitId === id); const hd = headOf(UNIT_HEAD[id]); const ue = evs.filter(e => e.unit === id);
        return { sigla, color, full: UNIT_FULL[id], avs: ps.slice(0, 5), hasMore: ps.length > 5, more: '+' + (ps.length - 5), head: hd.name, n: ps.length,
          oct: ue.filter(e => eS(e) <= octE && e.end >= octS).length, next: ue.filter(e => eS(e) >= TODAY && eS(e) <= octE).length, open: set({ pTab: 'diretorio', dUnits: [id], q: '' }) }; }),
      tree: (() => { const card = id => { const ps = people.filter(p => p.unitId === id); return { sigla: UNITS[id][0], color: UNITS[id][1], fg: id === 'suplan' ? '#0b2b55' : '#fff', full: UNIT_FULL[id], head: headOf(UNIT_HEAD[id]), avs: ps.filter(p => p.id !== UNIT_HEAD[id]).slice(0, 4), nLabel: ps.length + (ps.length === 1 ? ' pessoa' : ' pessoas'), open: set({ pTab: 'diretorio', dUnits: [id], q: '' }) }; };
        return { top: card('scpma'), branches: [{ main: card('sma'), subs: [card('gappp'), card('gemonit')] }, { main: card('suplan'), subs: [card('geplan'), card('gpmlp')] }] }; })(),
      chips: [['all','Todas','#9aa5a0']].concat(Object.entries(UNITS).map(([id, [n, c]]) => [id, n, c])).map(([id, name, color]) => { const on = s.unitF === id; return { name, color, pick: set({ unitF: id }), bg: on ? '#0b3d7a' : '#fff', fg: on ? '#fff' : '#122019', border: on ? '#0b3d7a' : '#e4e8e6' }; }),
      excel: () => this.exportCsv('servidores-scpma', ['Nome', 'Cargo', 'Unidade', 'E-mail', 'Telefone', 'Aniversário'], plist.map(x => [x.name, x.role, x.unit, x.email, x.tel, x.bday])),
      pdf: () => this.exportPdf('Servidores — Hub SCPMA', 'Diretório', ['Nome', 'Cargo', 'Unidade', 'E-mail', 'Telefone', 'Aniversário'], plist.map(x => [x.name, x.role, x.unit, x.email, x.tel, x.bday])),
      list: plist, none: !plist.length, openDir: prevent(() => this.setState({ pTab: 'diretorio', dUnits: [] })) };
    const pp = s.person ? byId(s.person) : null;
    const same = (a, b) => { const x = a.split(' '), z = b.split(' '); return a === b || (x[0] === z[0] && x[x.length - 1] === z[z.length - 1]); };
    const pFer = pp ? fers.filter(e => e.person && e.end >= TODAY && same(e.person, pp.name)).map(e => ({ title: e.kind || 'Férias', range: e.start ? (e.start === e.end ? dm(e.start) : dm(e.start) + ' – ' + dm(e.end)) : 'até ' + dm(e.end) })) : [];
    const isAdmV = !!(me && me.admin), pa = pp && isAdmV ? (s.personAdm[pp.id] || null) : null;
    const admRows = pa && !pa.semUsuario ? [['Usuário', pa.usuario], ['Nível', pa.nivel === 'admin' ? 'Administrador' : 'Editor'], ['Acesso', pa.acesso], ['CPF', pa.pf.cpf], ['Matrícula', pa.pf.matricula], ['Computador', pa.pf.nome_computador], ['Armário', pa.pf.armario],
      ['Patrimônio', pa.pat && (pa.pat.tem || pa.pat.num) ? (pa.pat.num || 'Sim') : 'Não']].map(([l, v]) => ({ l, v: v || '—' })) : [];
    const pm = pp ? { ...pp, unitFull: UNIT_FULL[pp.unitId], hasTel: !!pp.tel, bdayL: bdayLong(pp.bday), hasBday: !!pp.bday, fer: pFer, hasFer: pFer.length > 0,
      isAdm: isAdmV, admLoading: isAdmV && !pa, admRows, hasAdm: admRows.length > 0, admNone: !!(pa && pa.semUsuario) } : { bgImg: 'none' };


    // ---------- Colegiados
    if (s.logged && view === 'colegiados' && !s.cpLoaded && !this._cpLoading) { this._cpLoading = true; this.loadColPortarias().finally(() => { this._cpLoading = false; }); }
    if (s.logged && view === 'colegiados' && !s.colLoaded && !this._colLoading) { this._colLoading = true; this.loadColegiados().finally(() => { this._colLoading = false; }); }
    const splitP = v => String(v || '').split('\n').map(x => x.trim()).filter(Boolean);
    const personOf = n => people.find(p => sameName(p.name, n)) || people.find(p => { const a = normName(p.name).split(' '), b = normName(n).split(' '); return a[0] === b[0] && b.includes(a[a.length - 1]); }) || null;
    const chip = (n, papel) => { const p = personOf(n); return { nome: n, papel, initials: ini(n.length > 3 ? n : n + ' x'), bgImg: p && p.img ? 'url("' + p.img + '")' : 'none', color: p ? p.color : '#9aa5a0', unit: p ? p.unit : '', hasUnit: !!p, open: p ? p.open : () => {} }; };
    const isMe = n => !!me && sameName(n, me.name);
    const cq = normName(s.colQ || ''), cpes = s.colPessoa || '';
    const colAll = (s.colItens || []).map(it => ({ ...it, tit: splitP(it.titulares), sup: splitP(it.suplentes) }));
    const pessoasCol = {}; colAll.forEach(it => it.tit.concat(it.sup).forEach(n => { const k = normName(n); pessoasCol[k] = pessoasCol[k] || { nome: n, t: 0, s: 0 }; }));
    colAll.forEach(it => { it.tit.forEach(n => pessoasCol[normName(n)].t++); it.sup.forEach(n => pessoasCol[normName(n)].s++); });
    const colList = colAll.filter(it => (!cq || normName([it.nome, it.sigla, it.titulares, it.suplentes, it.observacoes].join(' ')).includes(cq))
      && (!cpes || it.tit.concat(it.sup).some(n => normName(n) === cpes)) && (!s.colMine || it.tit.concat(it.sup).some(isMe)));
    const colHead = ['Colegiado', 'Sigla', 'Titular(es)', 'Suplente(s)', 'Processo SEI', 'Observações'];
    const colRowsX = () => colList.map(it => [it.nome, it.sigla, it.tit.join(' / '), it.sup.join(' / '), it.processo_sei, it.observacoes]);
    const setCe = k => e => { const v = e.target.value; this.setState(st => ({ colEdit: { ...st.colEdit, [k]: v } })); };
    const mineN = colAll.filter(it => it.tit.concat(it.sup).some(isMe)).length;
    const cpN = {}; (s.cpList || []).forEach(p => { cpN[p.colegiado_id] = (cpN[p.colegiado_id] || 0) + 1; });
    const colNome = id => { const c = (s.colItens || []).find(x => +x.id === +id); return c ? (c.sigla ? c.sigla + ' — ' : '') + c.nome : 'Colegiado não informado'; };
    const cpq = semAcento((s.cpQ || '').trim());
    const cpRows = (s.cpList || []).filter(p => (!s.cpCol || String(p.colegiado_id) === String(s.cpCol)) && (!cpq || semAcento(p.nome + ' ' + (p.ementa || '') + ' ' + colNome(p.colegiado_id)).includes(cpq)))
      .map(p => ({ nome: p.nome, abrir: () => this.cpAbrir(p.arquivo_caminho), hasUrl: !!p.arquivo_caminho, noUrl: !p.arquivo_caminho, data: p.data ? p.data.split('-').reverse().join('/') : '', hasData: !!p.data, col: colNome(p.colegiado_id), ementa: p.ementa || '', hasEm: !!p.ementa, edit: () => this.cpOpen(p) }));
    const col = { loading: !s.colLoaded, empty: s.colLoaded && !colList.length, isAdm: !!(me && me.admin),
      tabs: [['lista', 'Colegiados', 'ph-users-four'], ['portarias', 'Portarias', 'ph-scroll']].map(([id, name, ic]) => { const on = (s.colTab || 'lista') === id; return { name: name + (id === 'portarias' && (s.cpList || []).length ? ' (' + s.cpList.length + ')' : ''), icon: 'ph-duotone ' + ic, pick: set({ colTab: id }), bg: on ? '#1f9d4c' : 'transparent', fg: on ? '#fff' : '#3d4943', fw: on ? '600' : '500' }; }),
      isLista: (s.colTab || 'lista') === 'lista', isPort: s.colTab === 'portarias',
      cp: { list: cpRows, empty: s.cpLoaded && !cpRows.length, loading: !s.cpLoaded, q: s.cpQ || '', setQ: e => this.setState({ cpQ: e.target.value }), filtro: s.cpCol || '', setFiltro: e => this.setState({ cpCol: e.target.value }),
        opts: [{ v: '', n: 'Todos os colegiados' }].concat((s.colItens || []).map(c => ({ v: String(c.id), n: (c.sigla ? c.sigla + ' — ' : '') + c.nome }))), novo: () => this.cpOpen(null, s.cpCol || ''),
        resumo: (s.cpList || []).length + ' portaria(s) de ' + Object.keys(cpN).filter(k => k !== 'null').length + ' colegiado(s)' },
      summary: colAll.length + ' colegiados · ' + Object.keys(pessoasCol).length + ' servidores representando a SCPMA',
      stats: [{ v: colAll.length, l: 'colegiados' }, { v: Object.keys(pessoasCol).length, l: 'servidores' }, { v: colAll.filter(it => it.processo_sei).length, l: 'com processo SEI' }, { v: colAll.filter(it => !it.tit.length).length, l: 'sem titular definido' }],
      q: s.colQ || '', setQ: e => this.setState({ colQ: e.target.value }),
      mine: { label: 'Só os meus (' + mineN + ')', bg: s.colMine ? '#0b3d7a' : '#fff', fg: s.colMine ? '#fff' : '#122019', border: s.colMine ? '#0b3d7a' : '#e4e8e6', pick: () => this.setState(st => ({ colMine: !st.colMine })) },
      filtering: !!cpes, filtName: cpes ? (pessoasCol[cpes] || { nome: '' }).nome : '', clearP: () => this.setState({ colPessoa: '' }),
      count: colList.length === colAll.length ? colAll.length + ' colegiados' : colList.length + ' de ' + colAll.length + ' colegiados',
      people: Object.entries(pessoasCol).map(([k, v]) => ({ k, ...v, n: v.t + v.s })).sort((a, b) => b.n - a.n || a.nome.localeCompare(b.nome, 'pt')).map(v => { const c = chip(v.nome); const on = cpes === v.k;
        return { ...c, det: (v.t ? v.t + ' titular' : '') + (v.t && v.s ? ' · ' : '') + (v.s ? v.s + ' suplente' : ''), n: v.n, bg: on ? '#e7eef8' : 'transparent', border: on ? '#0b4f9c' : 'transparent', pick: () => this.setState({ colPessoa: on ? '' : v.k }) }; }),
      list: colList.map(it => { const nPort = cpN[it.id] || 0, verPort = () => this.setState({ colTab: 'portarias', cpCol: String(it.id), cpQ: '' }); const mine = it.tit.concat(it.sup).some(isMe), proc = (String(it.processo_sei).match(/id_procedimento=(\d+)/) || [])[1] || '';
        return { ...it, hasSigla: !!it.sigla, mark: it.sigla || it.nome.split(' ').filter(w => w.length > 3).slice(0, 2).map(w => w[0]).join('').toUpperCase(),
          tits: it.tit.map(n => chip(n, 'Titular')), sups: it.sup.map(n => chip(n, 'Suplente')), noTit: !it.tit.length, noSup: !it.sup.length,
          hasPort: nPort > 0, portTxt: nPort === 1 ? '1 portaria' : nPort + ' portarias', verPort,
          hasSei: !!storableUrl(it.processo_sei), sei: storableUrl(it.processo_sei), seiLabel: proc ? 'Processo SEI · procedimento ' + proc : 'Abrir no SEI', noSei: !it.processo_sei,
          hasObs: !!it.observacoes, border: mine ? '#f5c518' : '#e4e8e6', mine, edit: () => this.setState({ colEdit: { ...it } }), del: () => this.delColegiado(it) }; }),
      excel: () => this.exportCsv('colegiados-scpma', colHead, colRowsX()), pdf: () => this.exportPdf('Colegiados — Hub SCPMA', 'Representações da SCPMA', colHead, colRowsX()),
      add: () => this.setState({ colEdit: { nome: '', sigla: '', titulares: '', suplentes: '', processo_sei: '', observacoes: '', ordem: colAll.length + 1 } }),
      editing: !!s.colEdit, e: s.colEdit || {}, editTitle: s.colEdit && s.colEdit.id ? 'Editar colegiado' : 'Novo colegiado',
      set: ['nome', 'sigla', 'titulares', 'suplentes', 'processo_sei', 'observacoes', 'ordem'].reduce((o, k) => (o[k] = setCe(k), o), {}),
      save: () => this.saveColegiado(), cancel: () => this.setState({ colEdit: null }) };

    // ---------- Relatórios / Usuários / Férias / Perfil
    const bars = (rows, color) => { const mx = Math.max(1, ...rows.map(r => r[1])); return rows.sort((a, b) => b[1] - a[1]).map(([label, value, c]) => ({ label, value, w: Math.round(value / mx * 100) + '%', color: c || color })); };
    const nAdm = s.users.filter(u => u.nivel === 'admin').length;
    const rc = s.relCat || 'all';
    const rEv = rc === 'ferias' ? all.filter(isFer) : evs.filter(e => rc === 'all' || e.cat === rc);
    const donut = (title, rows) => { rows = rows.filter(r => r[1]); const tot = rows.reduce((t, r) => t + r[1], 0); let acc = 0;
      const grad = tot ? 'conic-gradient(' + rows.map(([, v, c]) => { const a0 = acc / tot * 360; acc += v; return c + ' ' + a0 + 'deg ' + (acc / tot * 360) + 'deg'; }).join(',') + ')' : '#e4e8e6';
      return { title, total: tot, grad, empty: !tot, rows: rows.map(([label, value, color]) => ({ label, value, color, pct: Math.round(value / tot * 100) + '%' })) }; };
    const CATC = { eventos: '#0b4f9c', cursos: '#1f9d4c', workshop: '#f5c518', oficinas: '#5b8fd6', monitoramento: '#0f7a5c', relatorio: '#c99a00', indicadores: '#7cc576' };
    const STC = { nao_iniciado: '#9aa5a0', em_andamento: '#f5c518', concluido: '#1f9d4c', cancelado: '#d64545' };
    const inOct = e => eS(e) <= octE && e.end >= octS;
    const nCanc = rEv.filter(e => status(e) === 'cancelado').length;
    const relV = { excel: () => this.exportCsv('relatorio-eventos', evHead, evRowsX(rEv)), pdf: () => this.exportPdf('Relatório de eventos — Hub SCPMA', rc === 'all' ? 'Todas as categorias' : catName(rc), evHead, evRowsX(rEv)),
      period: curMonName.toLowerCase() + ' de ' + TODAY.slice(0, 4),
      // abas fixas: Todos, Eventos, Cursos e Férias
      cats: [['all', 'Todos'], ['eventos', 'Eventos'], ['cursos', 'Cursos'], ['ferias', 'Férias']].map(([id, name]) => { const on = rc === id; return { name, pick: set({ relCat: id }), bg: on ? '#fff' : 'transparent', fg: on ? '#0b3d7a' : '#5f6b65', sh: on ? '0 1px 3px #0b2b5524' : 'none', fw: on ? '600' : '500' }; }),
      ferN: ferNow.length, ferUnit: ferNow.length === 1 ? 'servidor' : 'servidores', ferNone: !ferNow.length,
      ferList: ferNow.map(e => ({ name: e.person || e.title, kind: e.kind || 'Férias', until: dm(e.end), color: UNITS[e.unit][1] })),
      kpis: [
        { label: 'Eventos no mês', value: rEv.filter(inOct).length, sub: curMonName + ' de ' + TODAY.slice(0, 4), icon: 'ph-duotone ph-calendar-blank', color: '#0b4f9c' },
        { label: 'Concluídos', value: rEv.filter(e => status(e) === 'concluido').length, sub: 'Em todo o período', icon: 'ph-duotone ph-check-circle', color: '#1f9d4c' },
        { label: 'A realizar', value: rEv.filter(e => ['nao_iniciado', 'em_andamento'].includes(status(e))).length, sub: 'Não iniciados + em andamento', icon: 'ph-duotone ph-clock', color: '#c99a00' },
        { label: 'Cancelados', value: nCanc, sub: nCanc ? 'Requerem atenção' : 'Nenhum no período', icon: 'ph-duotone ph-warning-circle', color: '#d64545' } ],
      donuts: [
        donut('Por status', Object.keys(ST).map(k => [ST[k][0], rEv.filter(e => status(e) === k).length, STC[k]])),
        rc === 'ferias' ? donut('Por situação', [['Solicitada', '#f5c518'], ['Aprovada', '#1f9d4c'], ['Recusada', '#d64545'], ['Cancelada', '#9aa5a0']].map(([k, c]) => [k, rEv.filter(e => (e.fst || 'Solicitada') === k).length, c]))
          : donut('Por categoria', CATS.filter(c => c[0] !== 'ferias').map(([id, n]) => [n, rEv.filter(e => e.cat === id).length, CATC[id]])),
        donut('Por unidade', Object.entries(UNITS).map(([id, [n, c]]) => [n, rEv.filter(e => e.unit === id).length, c])) ],
      next: rEv.filter(e => eS(e) >= TODAY && status(e) !== 'cancelado').sort((x, y) => eS(x).localeCompare(eS(y))).slice(0, 4).map(e => ({ title: e.title, d: +eS(e).slice(8, 10), mon: MONTHS[+eS(e).slice(5, 7) - 1].slice(0, 3).toUpperCase(), meta: (e.t1 ? e.t1 + '–' + e.t2 : 'Dia todo') + ' · ' + UNITS[e.unit][0], color: UNITS[e.unit][1], view: () => this.openView(e) })),
      canc: rEv.filter(e => status(e) === 'cancelado').map(e => ({ title: e.title, meta: longDate(eS(e)) + ' · ' + UNITS[e.unit][0], view: () => this.openView(e) })) };
    relV.nextNone = !relV.next.length; relV.cancNone = !relV.canc.length;
    const NV = { admin: ['Administrador', '#0b3d7a', '#fff'], editor: ['Editor', '#e7eef8', '#0b4f9c'], viewer: ['Visualizador', '#f2f5f4', '#3d4943'] };
    const unitColor = n => (Object.values(UNITS).find(u => u[0] === n) || [n, '#9aa5a0'])[1];
    const UL = s.users;
    const isAdmin = !!(me && me.admin);
    const scopeOf = u => { const sc = s.feriasScope[u.toLowerCase()] || []; return sc.length >= 7 ? 'Todas as unidades' : sc.join(', '); };
    // aba Documentos (pastas e PDFs) — só administradores
    if (isAdmin && s.view === 'usuarios' && s.usrTab === 'docs' && !s.docLoaded && !this._docLoading) { this._docLoading = true; this.loadDocs().finally(() => { this._docLoading = false; }); }
    const dq = normName(s.docQ || ''), dp = s.docPasta;
    const fmtSize = n => n >= 1048576 ? (n / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
    const fmtDate = d => d ? new Date(d).toLocaleDateString('pt-BR') : '';
    const pathOf = id => { const out = []; let cur = s.docPastas.find(x => x.id === id); while (cur) { out.unshift(cur); cur = s.docPastas.find(x => x.id === cur.pai_id); } return out; };
    const cnt = id => { const ids = this.docDescendentes(id); return s.docArqs.filter(a => ids.includes(a.pasta_id)).length; };
    const folderRow = p => ({ nome: p.nome, n: cnt(p.id) + (cnt(p.id) === 1 ? ' arquivo' : ' arquivos'), sub: s.docPastas.filter(x => x.pai_id === p.id).length, open: () => this.setState({ docPasta: p.id, docQ: '' }),
      rename: () => this.setState({ docFolderEdit: { id: p.id, nome: p.nome } }), del: () => this.delDocPasta(p) });
    const fileRow = a => { const ext = (a.nome.split('.').pop() || '').toLowerCase(); const pdf = ext === 'pdf', lnk = !!a.url;
      return { nome: a.nome, info: (lnk ? a.url.replace(/^https?:\/\//, '').replace(/\/$/, '') : fmtSize(a.tamanho)) + ' · ' + fmtDate(a.criado_em) + (a.enviado_por ? ' · ' + a.enviado_por : ''), icon: 'ph-duotone ' + (lnk ? 'ph-link' : pdf ? 'ph-file-pdf' : /^(png|jpe?g)$/.test(ext) ? 'ph-file-image' : /^(xlsx?|csv)$/.test(ext) ? 'ph-file-xls' : /^docx?$/.test(ext) ? 'ph-file-doc' : 'ph-file'), color: lnk ? '#0b4f9c' : pdf ? '#b42318' : /^(xlsx?|csv)$/.test(ext) ? '#1f9d4c' : '#0b4f9c', isLink: lnk,
        pasta: a.pasta_id ? (s.docPastas.find(x => x.id === a.pasta_id) || { nome: '' }).nome : 'Raiz', open: () => this.openDoc(a), edit: () => this.setState({ docFileEdit: { id: a.id, nome: a.nome, pasta_id: a.pasta_id ? String(a.pasta_id) : '', isLink: lnk, url: a.url || '' } }), del: () => this.delDocArq(a) }; };
    const searching = !!dq;
    const docFolders = searching ? [] : s.docPastas.filter(x => (x.pai_id || null) === (dp || null)).map(folderRow);
    const docFiles = (searching ? s.docArqs.filter(a => normName(a.nome + ' ' + (a.url || '')).includes(dq)) : s.docArqs.filter(a => (a.pasta_id || null) === (dp || null))).map(fileRow);
    const crumbs = [{ nome: 'Documentos e projetos', go: () => this.setState({ docPasta: null, docQ: '' }), last: !dp }].concat(pathOf(dp).map((x, i, arr) => ({ nome: x.nome, go: () => this.setState({ docPasta: x.id, docQ: '' }), last: i === arr.length - 1 })));
    const docs = { loading: !s.docLoaded, busy: s.docBusy, q: s.docQ || '', setQ: e => this.setState({ docQ: e.target.value }), crumbs, searching, atRoot: !dp,
      folders: docFolders, files: docFiles, hasFolders: docFolders.length > 0, hasFiles: docFiles.length > 0, empty: s.docLoaded && !docFolders.length && !docFiles.length,
      emptyMsg: searching ? 'Nada encontrado.' : 'Esta pasta está vazia. Envie arquivos, adicione um link ou crie uma subpasta.',
      summary: s.docArqs.length + (s.docArqs.length === 1 ? ' item' : ' itens') + ' · ' + s.docPastas.length + (s.docPastas.length === 1 ? ' pasta' : ' pastas'),
      newFolder: () => this.setState({ docFolderEdit: { nome: '' } }), pick: e => { const fs = Array.from(e.target.files || []); e.target.value = ''; this.uploadDocs(fs); },
      folderEditing: !!s.docFolderEdit, fe: s.docFolderEdit || {}, folderTitle: s.docFolderEdit && s.docFolderEdit.id ? 'Renomear pasta' : 'Nova pasta' + (dp ? ' em "' + (pathOf(dp).slice(-1)[0] || { nome: '' }).nome + '"' : ''),
      setFolderNome: e => { const v = e.target.value; this.setState(st => ({ docFolderEdit: { ...st.docFolderEdit, nome: v } })); }, saveFolder: () => this.saveDocPasta(), cancelFolder: () => this.setState({ docFolderEdit: null }),
      newLink: () => this.setState({ docLinkEdit: { nome: '', url: '' } }), linkEditing: !!s.docLinkEdit, le: s.docLinkEdit || {},
      setLinkNome: e => { const v = e.target.value; this.setState(st => ({ docLinkEdit: { ...st.docLinkEdit, nome: v } })); }, setLinkUrl: e => { const v = e.target.value; this.setState(st => ({ docLinkEdit: { ...st.docLinkEdit, url: v } })); },
      saveLink: () => this.saveDocLink(), cancelLink: () => this.setState({ docLinkEdit: null }),
      setFileUrl: e => { const v = e.target.value; this.setState(st => ({ docFileEdit: { ...st.docFileEdit, url: v } })); },
      fileEditing: !!s.docFileEdit, fi: s.docFileEdit || {}, fiIsLink: !!(s.docFileEdit && s.docFileEdit.isLink), setFileNome: e => { const v = e.target.value; this.setState(st => ({ docFileEdit: { ...st.docFileEdit, nome: v } })); }, setFilePasta: e => { const v = e.target.value; this.setState(st => ({ docFileEdit: { ...st.docFileEdit, pasta_id: v } })); },
      uploadLabel: s.docBusy ? 'Enviando…' : 'Enviar arquivos',
      folderOpts: [{ v: '', n: 'Raiz (sem pasta)' }].concat(s.docPastas.map(x => ({ v: String(x.id), n: pathOf(x.id).map(y => y.nome).join(' / ') })).sort((a, b) => a.n.localeCompare(b.n, 'pt'))),
      saveFile: () => this.saveDocArq(), cancelFile: () => this.setState({ docFileEdit: null }) };
    // aba ASSPLAN (patrimônio dos computadores) — só administradores
    if (isAdmin && s.view === 'usuarios' && s.usrTab === 'portarias' && !s.portLoaded && !this._portLoading) { this._portLoading = true; this.loadPortarias().finally(() => { this._portLoading = false; }); }
    if (isAdmin && s.view === 'usuarios' && s.usrTab === 'assplan' && !s.patLoaded && !this._patLoading) { this._patLoading = true; this.loadPatItens().finally(() => { this._patLoading = false; }); }
    const pq = normName(s.patQ || '');
    const patList = (s.patItens || []).filter(it => !pq || normName([it.processo, it.setor, it.equipamento, it.numero, it.responsavel, it.observacao].join(' ')).includes(pq));
    const patHead = ['Processo', 'Setor', 'Equipamento', 'Nº patrimônio', 'Responsável', 'Observação'];
    const patRowsX = () => patList.map(it => [it.processo, it.setor, it.equipamento, it.numero, it.responsavel, it.observacao]);
    const procs = [...new Set(patList.map(it => it.processo || '(sem processo)'))];
    const setPe = k => e => { const v = e.target.value; this.setState(st => ({ patEdit: { ...st.patEdit, [k]: v } })); };
    const assplan = { q: s.patQ || '', setQ: e => this.setState({ patQ: e.target.value }), loading: !s.patLoaded, empty: s.patLoaded && !patList.length,
      summary: patList.length + (patList.length === 1 ? ' item' : ' itens') + ' · ' + procs.length + (procs.length === 1 ? ' processo' : ' processos'),
      groups: procs.map(pr => ({ processo: pr, n: patList.filter(it => (it.processo || '(sem processo)') === pr).length,
        items: patList.filter(it => (it.processo || '(sem processo)') === pr).map(it => ({ ...it, resp: it.responsavel || '—', obs: it.observacao || '', hasObs: !!it.observacao,
          edit: () => this.setState({ patEdit: { ...it } }), del: () => this.delPatItem(it) })) })),
      add: () => this.setState({ patEdit: { processo: (patList[0] && patList[0].processo) || '', setor: '', equipamento: '', numero: '', responsavel: '', observacao: '' } }),
      excel: () => this.exportCsv('patrimonio-computadores', patHead, patRowsX()), pdf: () => this.exportPdf('Patrimônio dos computadores — ASSPLAN', 'Hub SCPMA', patHead, patRowsX()),
      editing: !!s.patEdit, e: s.patEdit || {}, editTitle: s.patEdit && s.patEdit.id ? 'Editar item' : 'Novo item',
      set: ['processo', 'setor', 'equipamento', 'numero', 'responsavel', 'observacao'].reduce((o, k) => (o[k] = setPe(k), o), {}),
      save: () => this.savePatItem(), cancel: () => this.setState({ patEdit: null }) };
    const bhMine = BH_AREAS.filter(a => this.bhEditor(a[0]));
    const bhCan = bhMine.length > 0, bhLanc = (s.bh && s.bh.lanc) || [];
    const fmtDia = d => d ? d.split('-').reverse().join('/') : '';
    const bh = { areas: bhMine.map(([id, nome, unids]) => {
      const pessoas = s.users.filter(u => unids.includes(String(u.unid || '').toUpperCase())).slice().sort((a, b) => a.nome.localeCompare(b.nome, 'pt'));
      const at = (s.bh.areas || {})[id] || {}, open = s.bhOpen === id;
      const somaDe = (u, b) => bhLanc.filter(r => String(r.nome_usuario).toLowerCase() === String(u).toLowerCase() && (!b || (r.banco || '52h') === b)).reduce((t, r) => t + r.minutos, 0);
      const rows = pessoas.map(u => { const tot = somaDe(u.usuario);
        const campo = b => { const k = u.usuario + '|' + b, cur = somaDe(u.usuario, b), edit = (s.bhIn || {})[k] != null;
          return { label: 'Bancão ' + b, val: edit ? s.bhIn[k] : (cur ? bhFmt(cur).replace(/h$/, '') : ''),
            setVal: e => { const v = bhMask(e.target.value); e.target.value = v; this.setState(st => ({ bhIn: { ...st.bhIn, [k]: v } })); },
            key: e => { if (e.key === 'Enter') this.setBH(u.usuario, b); }, save: () => this.setBH(u.usuario, b),
            btnBg: edit ? '#1f9d4c' : '#e4e8e6', btnFg: edit ? '#fff' : '#5f6b65' }; };
        return { nome: u.nome, unid: u.unid, total: bhFmt(tot), tBg: tot ? '#e7eef8' : '#f2f5f4', tFg: tot ? '#0b3d7a' : '#7a867f', b52: campo('52h'), b8: campo('8h') }; });
      const tot = pessoas.reduce((t, u) => t + somaDe(u.usuario), 0);
      return { id, nome, open, notOpen: !open, toggle: () => this.setState({ bhOpen: open ? '' : id }), rows, n: pessoas.length + ' pessoas · total ' + bhFmt(tot),
        ate: at.atualizado_ate || '', ateTxt: at.atualizado_ate ? 'Atualizado até ' + fmtDia(at.atualizado_ate) : 'Data de atualização não informada',
        setAte: e => this.setBHDate(id, e.target.value), chev: open ? 'ph-bold ph-caret-up' : 'ph-bold ph-caret-down' }; }) };
    const usrHead = ['Nome', 'Usuário', 'Acesso às unidades', 'Nível', 'Aprova férias'];
    const usr = { summary: UL.length + ' usuários · ' + nAdm + ' administradores' + (isAdmin ? ' · clique no nome para ver e editar os dados' : ''), isAdmin, notAdmin: !isAdmin,
      isUsers: !(isAdmin && (s.usrTab === 'assplan' || s.usrTab === 'docs' || s.usrTab === 'portarias')) && !(bhCan && s.usrTab === 'bh'),
      isPort: isAdmin && s.usrTab === 'portarias', port: (() => { const q = (s.portQ || '').trim().toLowerCase(), L = s.portList || [];
        const list = L.filter(p => !q || (p.nome + ' ' + p.orgao + ' ' + p.ementa).toLowerCase().includes(q)).map(p => ({ nome: p.nome, orgao: p.orgao, ementa: p.ementa, url: p.arquivo_url || '', hasUrl: !!p.arquivo_url,
          data: p.data ? p.data.split('-').reverse().join('/') : '', st: p.publicado ? 'No portal' : 'Oculta', stBg: p.publicado ? '#dcf2e3' : '#f2f5f4', stFg: p.publicado ? '#146c35' : '#5f6b65', edit: () => this.portOpen(p) }));
        return { list, empty: s.portLoaded && !list.length, loading: !s.portLoaded, q: s.portQ || '', setQ: e => this.setState({ portQ: e.target.value }),
          summary: L.filter(p => p.publicado).length + ' no portal do PPA' + (L.some(p => !p.publicado) ? ' · ' + L.filter(p => !p.publicado).length + ' oculta(s)' : ''), novo: () => this.portOpen(null), portal: PORTAL_PPA }; })(), isAssplan: isAdmin && s.usrTab === 'assplan', isDocs: isAdmin && s.usrTab === 'docs', assplan, docs,
      isBH: bhCan && s.usrTab === 'bh', bh, backup: () => this.baixarBackup(), bkTxt: s.bkBusy ? 'Gerando…' : 'Backup', isAdminU: isAdmin, showTabs: isAdmin || bhCan,
      tabsTop: [['usuarios', 'Usuários', 'ph-users'], ...(isAdmin ? [['assplan', 'Patrimônios', 'ph-laptop'], ['portarias', 'Portarias', 'ph-scroll'], ['docs', 'Documentos e projetos', 'ph-folders']] : []), ...(bhCan ? [['bh', 'Banco de horas', 'ph-clock-countdown']] : [])].map(([id, name, ic]) => { const on = (s.usrTab || 'usuarios') === id; return { name, icon: 'ph-duotone ' + ic, pick: () => this.setState({ usrTab: id }), bg: on ? '#1f9d4c' : 'transparent', fg: on ? '#fff' : '#3d4943', fw: on ? '600' : '500' }; }), cursor: isAdmin ? 'pointer' : 'default', nameColor: isAdmin ? '#0b4f9c' : '#122019', openTitle: isAdmin ? 'Ver e editar dados' : '',
      tabs: [['all', 'Todos'], ['admin', 'Administradores'], ['editor', 'Editores']].map(([id, name]) => { const on = s.nivelF === id; return { name, count: id === 'all' ? UL.length : UL.filter(u => u.nivel === id).length, pick: set({ nivelF: id }), bg: on ? '#fff' : 'transparent', fg: on ? '#0b3d7a' : '#5f6b65' }; }),
      list: UL.filter(u => (s.nivelF === 'all' || u.nivel === s.nivelF) && (!(s.usrQ || '').trim() || (u.nome + ' ' + u.usuario).toLowerCase().includes(s.usrQ.trim().toLowerCase())) && (!(s.usrUnits || []).length || u.acesso === 'Todas as unidades' || s.usrUnits.some(id => u.acesso.split(', ').includes(UNITS[id][0])))).slice().sort((a, b) => a.nome.localeCompare(b.nome, 'pt')).map(({ nome, usuario, acesso, nivel, senhaCriada }) => ({ nome, usuario, initials: ini(nome), photoBg: (() => { const pub = s.publicByUser[usuario.toLowerCase()], o = orgFor(usuario, nome), f = fotoVer((pub && pub.foto_url) || (o && o[6]) || ''); return f ? 'url("' + f + '")' : 'none'; })(), avBg: me && usuario === me.usuario ? '#f5c518' : '#e7eef8',
        aprova: scopeOf(usuario) ? 'Aprova férias: ' + scopeOf(usuario) : '', acesso: acesso === 'Todas as unidades' ? [{ name: 'Todas as unidades', color: '#1f9d4c' }] : acesso.split(', ').map(n => ({ name: n, color: unitColor(n) })),
        nivel: NV[nivel][0], nBg: NV[nivel][1], nFg: NV[nivel][2], nivelId: nivel, senha: senhaCriada ? 'Senha criada' : 'Sem senha (primeiro acesso)',
        setNivel: e => this.setNivel(usuario, e.target.value), reset: () => this.resetPassword(usuario, nome), canReset: isAdmin && senhaCriada, open: () => this.openUserEdit({ usuario, nome, acesso }) })) };
    const ferHead = ['Servidor', 'Unidade', 'Tipo', 'Início', 'Fim', 'Dias', 'Situação'];
    const ferRowsX = () => ferSorted.map(e => [e.person || e.title, UNITS[e.unit][0], e.kind || 'Férias', e.start ? dm(e.start) + '/' + e.start.slice(0, 4) : '', dm(e.end) + '/' + e.end.slice(0, 4), e.start ? diff(e.start, e.end) + 1 : '', e.fst || '']);
    const fer = { excel: () => this.exportCsv('ferias-scpma', ferHead, ferRowsX()), pdf: () => this.exportPdf('Férias e licenças — Hub SCPMA', 'Programadas e em andamento', ferHead, ferRowsX()),
      summary: ferNow.length + ' em férias ou licença hoje · ' + (ferSorted.length - ferNow.length) + ' programadas',
      list: ferSorted.map(e => { const now = covers(e, TODAY); const o = people.find(p => e.person && same(e.person, p.name)); const r = ferRow(e); const days = e.start ? diff(e.start, e.end) + 1 : null;
        return { ...r, initials: ini(e.person || e.title), role: o ? o.role : '', status: e.fst || (now ? 'Em andamento' : 'Programada'),
          rel: now ? 'volta em ' + dm(addDays(e.end, 1)) : (days === 1 ? '1 dia' : days + ' dias') + ' · ' + r.rel,
          bg: now ? '#0b3d7a' : '#f6f8f7', fg: now ? '#fff' : '#122019', sub: now ? '#c9d8ec' : '#5f6b65',
          badgeBg: now ? '#f5c518' : (e.fst ? FST[e.fst][0] : '#dcf2e3'), badgeFg: now ? '#0b2b55' : (e.fst ? FST[e.fst][1] : '#146c35'), avBg: now ? '#ffffff22' : '#e7eef8', avFg: now ? '#fff' : '#0b4f9c' }; }) };
    const pr = s.prof; const filled = [1, pr.cargo, 1, 1, pr.tel, pr.bday, pr.mat, pr.pc, pr.arm, pr.cpf].filter(Boolean).length; const pctP = Math.round(filled / 10 * 100);
    const missing = [!pr.tel && 'telefone', !pr.bday && 'aniversário', !pr.pc && 'computador', !pr.arm && 'armário', !pr.cpf && 'CPF', !pr.mat && 'matrícula'].filter(Boolean);
    const prof = { ...pr, pct: pctP, pctW: pctP + '%', hint: missing.length ? 'Falta: ' + missing.join(', ') + '.' : 'Perfil completo.', saved: s.profSaved || 'Alterações ainda não salvas nesta sessão.' };
    const setProf = {}; ['cargo', 'tel', 'bday', 'mat', 'pc', 'arm', 'cpf'].forEach(k => setProf[k] = e => { const val = e.target.value; this.setState(st => ({ prof: { ...st.prof, [k]: val } })); });

    // ---------- Modais
    const fm = s.f || this.blank();
    const setF = {}; Object.keys(fm).forEach(k => setF[k] = e => { const val = e.target.value; this.setState(st => ({ f: { ...(st.f || this.blank()), [k]: val }, err: false })); });
    const open = (d, cat) => () => this.openNew(d, cat);
    const save = keepOpen => () => this.saveEvent(keepOpen);
    const ve = s.viewId ? all.find(e => e.id === s.viewId) : null;
    const vm = ve ? (() => { const r = evRow(ve);
      const pres = s.presencas[ve.id] || [], mine = me ? pres.find(p => p.nome_usuario === me.usuario) : null;
      const going = mine && mine.resposta === 'confirmado', notGoing = mine && mine.resposta !== 'confirmado';
      const nConf = s.presencaCounts[ve.id] || 0;
      const canApprove = this.canApprove(ve) && ve.fst === 'Solicitada';
      return { ...r, range: ve.start ? (ve.start === ve.end ? WDF[dt(ve.start).getDay()] + ', ' + longDate(ve.start) : longDate(ve.start) + ' – ' + longDate(ve.end)) : 'Até ' + longDate(ve.end), time: ve.t1 ? ve.t1 + ' – ' + ve.t2 : 'Dia todo',
        desc: ve.desc || '', hasDesc: !!ve.desc, noEdit: !r.canEdit,
        canApprove, approve: () => this.setFerias(ve, 'Aprovada'), refuse: () => this.setFerias(ve, 'Recusada'),
        ...(() => { // participantes: lista escolhida (com resposta de cada um) ou, nos demais eventos, quem já respondeu
          const nomeDe = u => (s.users.find(x => x.usuario === u) || { nome: u }).nome;
          const R = { confirmado: ['Vai participar', '#dcf2e3', '#146c35'], recusado: ['Não vai', '#fbe1e1', '#b42318'], '': ['Aguardando resposta', '#f2f5f4', '#5f6b65'] };
          const resp = u => { const p = pres.find(x => x.nome_usuario === u); return p ? (p.resposta === 'confirmado' ? 'confirmado' : 'recusado') : ''; };
          const lista = ve.part === 'lista' ? (s.convEv[ve.id] || []) : pres.map(p => p.nome_usuario);
          const parts = lista.map(u => ({ u, nome: nomeDe(u), r: resp(u) })).sort((a, b) => ['confirmado', '', 'recusado'].indexOf(a.r) - ['confirmado', '', 'recusado'].indexOf(b.r) || a.nome.localeCompare(b.nome, 'pt'))
            .map(p => { const ap = ve.exige && p.r === 'confirmado' ? ((pres.find(x => x.nome_usuario === p.u) || {}).aprovacao || 'pendente') : '', A = { pendente: ['Aguardando aprovação', '#fdf1c4', '#7a5d00'], aprovada: ['Aprovada', '#dcf2e3', '#146c35'], recusada: ['Recusada', '#fbe1e1', '#b42318'] };
              return { nome: p.nome, label: ap ? 'Vai participar' : R[p.r][0], bg: R[p.r][1], fg: R[p.r][2], hasAp: !!ap, apLabel: ap ? A[ap][0] : '', apBg: ap ? A[ap][1] : '', apFg: ap ? A[ap][2] : '',
                canDecide: ap === 'pendente' && this.canApprovePessoa(p.u), ok: () => this.setAprovacao(ve, p.u, 'aprovada'), no: () => this.setAprovacao(ve, p.u, 'recusada') }; });
          const nSim = parts.filter(p => p.label === R.confirmado[0]).length;
          const nAp = ve.exige ? parts.filter(p => p.apLabel === 'Aprovada').length : 0;
          return { parts, hasParts: parts.length > 0, partsTitle: ve.part === 'lista' ? 'Participantes (' + nSim + ' de ' + parts.length + ' confirmados' + (ve.exige ? ', ' + nAp + ' aprovados' : '') + ')' : 'Respostas' }; })(),
        hasRsvp: RSVP_CATS.includes(ve.cat) && status(ve) !== 'cancelado' && status(ve) !== 'concluido',
        myAprov: (() => { if (!ve.exige || !mine || mine.resposta !== 'confirmado') return ''; const a = mine.aprovacao || 'pendente'; return a === 'aprovada' ? 'Sua participação foi aprovada pelo seu superior.' : a === 'recusada' ? 'Sua participação foi recusada pelo seu superior.' : 'Sua participação aguarda a aprovação do seu superior.'; })(),
        rsvpCount: (() => { const ns = pres.filter(p => p.resposta === 'confirmado').map(p => (s.users.find(x => x.usuario === p.nome_usuario) || { nome: p.nome_usuario }).nome); return ns.length ? 'Confirmaram (' + ns.length + '): ' + ns.join(', ') : 'Ninguém confirmou ainda.'; })(),
        rsvpYes: () => { this.setState({ rsvpEdit: '' }); this.rsvp(ve, 'confirmado'); }, rsvpNo: () => { this.setState({ rsvpEdit: '' }); this.rsvp(ve, 'recusado'); },
        rsvpAsk: !mine || s.rsvpEdit === ve.id, rsvpDone: !!mine && s.rsvpEdit !== ve.id,
        rsvpMine: mine ? (going ? 'Você vai participar.' : 'Você não vai participar.') : '',
        rsvpChange: () => this.setState({ rsvpEdit: ve.id }),
        yesBg: going ? '#1f9d4c' : '#fff', yesFg: going ? '#fff' : '#146c35', noBg: notGoing ? '#b42318' : '#fff', noFg: notGoing ? '#fff' : '#b42318' }; })() : {};

    const fo = s.fo || '';
    const tog = k => () => this.setState(st => ({ fo: st.fo === k ? '' : k, filtOpen: false, expOpen: false }));
    const pickUnits = key => Object.entries(UNITS).map(([id, [name, color]]) => { const arr = s[key] || []; const on = arr.includes(id); return { name, color, pick: () => this.setState(st => { const a = st[key] || []; return { [key]: a.includes(id) ? a.filter(x => x !== id) : a.concat(id) }; }), bg: on ? '#e7eef8' : '#fff', fg: on ? '#0b3d7a' : '#3d4943', fw: on ? '600' : '500', border: on ? '#0b4f9c' : '#e4e8e6' }; });
    const unitChips = key => (s[key] || []).map(id => ({ label: UNITS[id][0], remove: () => this.setState(st => ({ [key]: (st[key] || []).filter(x => x !== id) })) }));
    const fWrap = (k, active, extra) => ({ open: fo === k, toggle: tog(k), active, hasActive: active.length > 0, activeCount: active.length, bg: active.length ? '#eaf6ee' : '#fff', border: active.length ? '#1f9d4c' : '#e4e8e6', ...extra });
    const pzSetOff = v => { lsSet('hub-pz-off', v); this.setState({ pzOff: v }); }, pfSet = v => { lsSet('hub-pz-pf', v); this.setState({ pfUtil: v }); };
    const calActive = unitChips('calUnits');
    (s.pzOff || []).forEach(c => calActive.push({ label: 'Oculto: ' + PZ_CATS[c][0], remove: () => pzSetOff((s.pzOff || []).filter(x => x !== c)) }));
    if (s.pfUtil === false) calActive.push({ label: 'Pontos facultativos contam como dias úteis', remove: () => pfSet(true) });
    const calF = fWrap('cal', calActive, { units: pickUnits('calUnits'), clear: () => { this.setState({ calUnits: [] }); pzSetOff([]); pfSet(true); }, summary: 'Exibindo',
      pz: Object.entries(PZ_CATS).map(([id, c]) => { const on = !(s.pzOff || []).includes(id); return { name: c[0], color: c[1], pick: () => pzSetOff(on ? (s.pzOff || []).concat(id) : (s.pzOff || []).filter(x => x !== id)),
        border: on ? c[1] : '#e4e8e6', bg: on ? c[2] : 'transparent', fg: on ? c[3] : '#7a867f', fw: on ? '600' : '500' }; }),
      pf: s.pfUtil !== false, setPf: e => pfSet(!!e.target.checked) });
    const uniActive = [];
    if ((s.uWhen || 'prox') !== 'prox') uniActive.push({ label: s.uWhen === 'pass' ? 'Realizados' : 'Todos os períodos', remove: set({ uWhen: 'prox' }) });
    if (s.uCat !== 'all') uniActive.push({ label: catName(s.uCat), remove: set({ uCat: 'all' }) });
    const uniF = fWrap('uni', uniActive, { q: s.uq || '', setQ: e => this.setState({ uq: e.target.value }), when: s.uWhen || 'prox', setWhen: e => this.setState({ uWhen: e.target.value }),
      whenOpts: [{ v: 'prox', n: 'Próximos' }, { v: 'pass', n: 'Realizados' }, { v: 'todos', n: 'Todos' }], cat: s.uCat, setCat: e => this.setState({ uCat: e.target.value }),
      catOpts: [{ v: 'all', n: 'Todas' }].concat(CATS.map(([x, n]) => ({ v: x, n }))), clear: set({ uWhen: 'prox', uCat: 'all', uq: '' }),
      summary: ul.length + (ul.length === 1 ? ' compromisso' : ' compromissos') + ((s.uWhen || 'prox') === 'prox' ? ' a seguir' : '') });
    const dirF = fWrap('dir', unitChips('dUnits'), { q: s.q, setQ: e => this.setState({ q: e.target.value }), units: pickUnits('dUnits'), clear: set({ dUnits: [], q: '' }),
      summary: plist.length + (plist.length === 1 ? ' pessoa' : ' pessoas') });
    const usrRowsX = () => usr.list.map(u => [u.nome, u.usuario, u.acesso.map(a => a.name).join(', '), u.nivel, u.aprova.replace('Aprova férias: ', '')]);
    usr.excel = () => this.exportCsv('usuarios-hub-scpma', usrHead, usrRowsX()); usr.pdf = () => this.exportPdf('Usuários — Hub SCPMA', 'Lista de usuários', usrHead, usrRowsX());
    const usrActive = unitChips('usrUnits'); if (s.nivelF !== 'all') usrActive.unshift({ label: s.nivelF === 'admin' ? 'Administradores' : 'Editores', remove: set({ nivelF: 'all' }) });
    const usrF = fWrap('usr', usrActive, { q: s.usrQ || '', setQ: e => this.setState({ usrQ: e.target.value }), nivel: s.nivelF, setNivel: e => this.setState({ nivelF: e.target.value }),
      nivelOpts: [{ v: 'all', n: 'Todos' }, { v: 'admin', n: 'Administradores' }, { v: 'editor', n: 'Editores' }], units: pickUnits('usrUnits'), clear: set({ nivelF: 'all', usrUnits: [], usrQ: '' }),
      summary: usr.list.length + ' de ' + UL.length + ' usuários' });

    const isCreate = s.lstep === 'create';
    const myOrg = me && me.org ? byId(me.org[0]) : null;
    const photo = fotoVer(s.prof.foto || '');
    const hr = new Date().getHours();
    const unread = s.notifs.filter(n => !n.lida).length;
    const NI = { lembrete: 'ph-alarm', convite: 'ph-envelope-open', alteracao: 'ph-pencil-simple', presenca: 'ph-check-circle', ferias: 'ph-umbrella' };
    const notifList = s.notifs.slice(0, 30).map(n => ({ title: n.titulo || '', msg: n.mensagem || '', hasMsg: !!n.mensagem, icon: 'ph-duotone ' + (NI[n.tipo] || 'ph-bell'),
      when: (n.criada_em ? new Date(n.criada_em).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '') + (n.remetente && n.remetente !== n.dest_usuario ? ' · enviada por ' + (((s.users || []).find(u => u.usuario === n.remetente) || {}).nome || n.remetente) : ''), bg: n.lida ? '#fff' : '#f2f7fd',
      open: () => { const ev = n.evento_id ? all.find(e => e.id === n.evento_id) : null; this.setState({ notifOpen: false }); if (ev) this.openView(ev); } }));
    const NIV = { admin: 'Administrador(a)', editor: 'Editor(a)', viewer: 'Visualizador(a)' };
    const ueS = s.uEdit;
    const setUe = (grp, k) => e => { const val = e.target.type === 'checkbox' ? e.target.checked : e.target.value; this.setState(st => st.uEdit ? { uEdit: { ...st.uEdit, [grp]: { ...st.uEdit[grp], [k]: val } } } : null); };
    const ue = ueS ? { ...ueS, initials: ini(ueS.nome), loadingTxt: ueS.loading ? 'Carregando…' : '', ready: !ueS.loading, noAccount: !ueS.loading && !ueS.hasAccount, showFields: !ueS.loading && ueS.hasAccount, saveBtn: ueS.saving ? 'Salvando…' : 'Salvar',
      fotoBg: fotoVer(ueS.foto) ? 'url("' + fotoVer(ueS.foto) + '")' : 'none', hasFoto: !!ueS.foto && !ueS.loading && ueS.hasAccount, canPhoto: !ueS.loading && ueS.hasAccount, fotoTxt: ueS.uploading ? 'Enviando…' : 'Trocar foto',
      pickFoto: e => { const file = e.target.files && e.target.files[0]; e.target.value = ''; if (file) this.uploadUserPhoto(file); }, removeFoto: () => this.setState(st => st.uEdit ? { uEdit: { ...st.uEdit, foto: '' } } : null),
      set: ['nome', 'cargo', 'tel', 'email', 'bday', 'cpf', 'mat', 'pc', 'arm'].reduce((o, k) => (o[k] = setUe('f', k), o), {}), setPatTem: setUe('pat', 'tem'), setPatNum: setUe('pat', 'num'),
      save: () => this.saveUserEdit(), close: () => this.setState({ uEdit: null }) } : { f: {}, pat: {}, set: {} };
    // ===== Processos SEI =====
    if (s.seiOk && s.view === 'sei' && !s.seiLoaded && !this._seiLoading) { this._seiLoading = true; this.loadSei().finally(() => { this._seiLoading = false; }); }
    const seiV = (() => {
      const all = s.seiList || [], ver = (s.seiAc2 && s.seiAc2.ver) || [], un = ver.includes(s.seiUn) ? s.seiUn : (ver[0] || s.seiUn), pode = this.seiPode(un);
      const tabs = ver.map(u => { const on = u === un, n = all.filter(r => r.unidade === u).length; return { name: u, n: n ? String(n) : 'vazia', pick: () => this.setState({ seiUn: u, seiAc: '', seiAt: '', seiBl: '', seiOnde: '', seiStOpen: false }), bg: on ? '#1f9d4c' : 'transparent', fg: on ? '#fff' : '#3d4943', fw: on ? '600' : '500', nBg: on ? '#ffffff33' : '#e4e8e6' }; });
      const importar = () => { this._seiRows = null; this.setState({ seiImp: { unidade: un, lista: s.seiLista, lendo: false, res: null, erro: '', arquivo: '' } }); };
      if (seiSupM(un)) {
        const li = SEI_ABAS[s.seiLista] ? s.seiLista : 'Recebidos', ab = SEI_ABAS[li], U = all.filter(r => r.unidade === un), D = U.filter(r => r.lista === li);
        const pend = r => r.status !== 'Concluído', aqui = r => new RegExp('^' + un + '\\b').test(r.atribuido || '');
        const q = semAcento((s.seiQ || '').trim()), sit = s.seiSit || '';
        const valor = (r, k) => k === 'status' ? (pend(r) ? 0 : 1) : ['entrada', 'saida'].includes(k) ? (r[k] || (s.seiDir > 0 ? '9999' : '0000')) : semAcento(r[k]);
        const L = D.filter(r => sit !== 'nenhum' && (!sit || (sit === 'Pendente' ? pend(r) : !pend(r))) && (!s.seiOnde || (s.seiOnde === 'aqui' ? aqui(r) : !aqui(r)))
          && (!q || semAcento([r.numero, r.assunto, r.interessado, r.atribuido, r.o_que_fazer, r.observacao, r.bloco].join(' ')).includes(q)) && (!s.seiAt || r.atribuido === s.seiAt) && (!s.seiBl || r.bloco === s.seiBl))
          .sort((a, b) => { const x = valor(a, s.seiSort), y = valor(b, s.seiSort); return (x < y ? -1 : x > y ? 1 : 0) * s.seiDir || String(b.entrada || '').localeCompare(String(a.entrada || '')); });
        const P = D.filter(pend), uniq = k => [...new Set(D.map(r => r[k]).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt'));
        const nP = U.filter(r => r.lista === 'Recebidos' && pend(r)).length, nE = U.filter(r => r.lista === 'Emitidos' && pend(r)).length, tot = nP + nE;
        const head = ['Processo', 'Assunto', 'Interessado/demandante', ab[1], 'O que fazer?', 'Atribuído / encaminhado à', 'Data de envio', 'Observação', 'Bloco interno', 'Concluído?', 'Lista', 'Unidade'];
        const linhas = () => L.map(r => [r.numero, r.assunto, r.interessado, seiFd(r.entrada, true) || r.prazo_obs, r.o_que_fazer, r.atribuido, seiFd(r.saida, true), r.observacao, r.bloco, pend(r) ? '' : 'OK', r.lista, r.unidade]);
        const chips = [s.seiQ && 'busca “' + s.seiQ.trim() + '”', s.seiAt && 'atribuído: ' + s.seiAt, s.seiBl && 'bloco: ' + s.seiBl, s.seiOnde && (s.seiOnde === 'aqui' ? 'pendentes na ' + un : 'pendentes em outras gerências')].filter(Boolean);
        const filtroTxt = [li, sit ? (sit === 'Pendente' ? 'pendentes' : sit === 'nenhum' ? 'nenhuma situação' : 'concluídos') : 'todas as situações', ...chips].join(' · ');
        const cols = [['assunto', 'Processo e assunto'], ['entrada', ab[0]], ['o_que_fazer', 'O que fazer?'], ['observacao', 'Observações'], ['atribuido', 'Atribuído / encaminhado à'], ['saida', 'Data envio'], ['bloco', 'Bloco interno'], ['status', 'Concluído?']];
        const pad = () => this.setState({ seiSit: 'Pendente', seiOnde: '', seiQ: '', seiAt: '', seiBl: '' });
        return { sup: true, sma: false, tabs, loading: !s.seiLoaded,
          summary: un + ' · ' + tot + ' processo' + (tot === 1 ? '' : 's') + ' pendente' + (tot === 1 ? '' : 's') + ' · ' + nP + ' recebido' + (nP === 1 ? '' : 's') + ' e ' + nE + ' emitido' + (nE === 1 ? '' : 's'),
          subs: Object.keys(SEI_ABAS).map(k => { const on = k === li, n = U.filter(r => r.lista === k && pend(r)).length; return { name: k, n: String(n), t: SEI_ABAS[k][3], pick: () => this.setState({ seiLista: k, seiAt: '', seiBl: '', seiOnde: '' }), bg: on ? '#0b3d7a' : '#fff', fg: on ? '#fff' : '#3d4943', bd: on ? '#0b3d7a' : '#e4e8e6', nBg: on ? '#ffffff33' : '#fdf1c4', nFg: on ? '#fff' : '#7a5d00' }; }),
          stats: [[P.length, 'pendentes', 'em ' + li.toLowerCase(), 'ph-hourglass-medium', '#d4a800', 'Pendente', ''], [P.filter(aqui).length, 'pendentes na ' + un, 'atribuídos à própria unidade', 'ph-buildings', '#0b4f9c', 'Pendente', 'aqui'],
            [P.filter(r => !aqui(r)).length, 'pendentes em outras gerências', 'encaminhados a outras unidades', 'ph-arrow-square-out', '#00739e', 'Pendente', 'fora'], [D.length - P.length, 'concluídos', 'de ' + D.length + ' no total', 'ph-check-circle', '#57a832', 'Concluído', '']]
            .map(([v, l, t, ic, c, si, on]) => ({ v: String(v), l, t, icon: 'ph-duotone ' + ic, c, pick: () => this.setState({ seiSit: si, seiOnde: on }) })),
          q: s.seiQ, setQ: e => this.setState({ seiQ: e.target.value }),
          stOpen: !!s.seiStOpen, toggleSt: () => this.setState({ seiStOpen: !s.seiStOpen }), closeSt: () => this.setState({ seiStOpen: false }),
          stLbl: 'Situação: ' + (!sit ? 'todas' : sit === 'nenhum' ? 'nenhuma' : sit === 'Pendente' ? 'Pendente' : 'Concluído (OK)'), stAll: !sit, nTotal: String(D.length),
          setAll: e => { const v = e.target.checked; this.setState({ seiSit: v ? '' : 'nenhum', seiOnde: '' }); },
          stOpts: [['Pendente', P.length], ['Concluído', D.length - P.length]].map(([st, n]) => { const on = !sit || sit === st;
            return { st: st === 'Concluído' ? 'Concluído (OK)' : st, n: String(n), on, c: SEI_SS[st][0], set: e => { const v = e.target.checked, outro = st === 'Pendente' ? 'Concluído' : 'Pendente', outroOn = !sit || sit === outro;
              this.setState({ seiSit: v ? (outroOn ? '' : st) : (outroOn ? outro : 'nenhum'), seiOnde: v ? s.seiOnde : '' }); } }; }),
          at: s.seiAt, setAt: e => this.setState({ seiAt: e.target.value }), ats: uniq('atribuido').map(a => ({ a })), bl: s.seiBl, setBl: e => this.setState({ seiBl: e.target.value }), bls: uniq('bloco').map(a => ({ a })),
          cols: cols.map(([k, l]) => { const on = s.seiSort === k; return { l, ar: on ? (s.seiDir > 0 ? '▲' : '▼') : '↕', arOp: on ? 1 : 0.35, cls: ['saida', 'bloco', 'observacao'].includes(k) ? 'hub-sei-hm' : '', pick: () => this.setState({ seiSort: k, seiDir: on ? -s.seiDir : (['entrada', 'saida'].includes(k) ? -1 : 1) }) }; }),
          list: L.map(r => { const done = !pend(r), c = SEI_SS[done ? 'Concluído' : 'Pendente'];
            return { numero: r.numero, assunto: r.assunto || '(sem assunto)', interessado: r.interessado, hasInt: !!r.interessado, entrada: seiFd(r.entrada) || r.prazo_obs || '—', saida: seiFd(r.saida) || '—',
              o: r.o_que_fazer || '—', hasObs: !!r.observacao, obs: r.observacao, obsCol: r.observacao || '—', atribuido: r.atribuido || '—', bloco: r.bloco || '—', ok: done ? 'OK' : '—', c: c[0], okBg: done ? c[1] : 'transparent', okFg: done ? c[2] : '#b6bfba',
              txt: done ? '#7a867f' : '#122019', fw: done ? '500' : '600', open: () => this.setState({ seiVer: r.id }),
              copy: e => { e && e.stopPropagation && e.stopPropagation(); try { navigator.clipboard.writeText(r.numero).then(() => this.notify('Número copiado: ' + r.numero), () => this.notify('Não foi possível copiar.', true)); } catch (x) { this.notify('Não foi possível copiar.', true); } } }; }),
          empty: !!s.seiLoaded && !L.length, emptyTxt: D.length ? 'Nenhum processo com esses filtros.' : 'Nenhum processo em ' + li + ' da ' + un + ' ainda.' + (pode ? ' Use “Importar planilha” ou “Novo processo”.' : ''),
          info: L.length + ' de ' + D.length + ' processos', chips: chips.map(t => ({ t })), canReset: chips.length > 0 || sit !== 'Pendente', reset: pad,
          hidHint: sit === 'Pendente' && D.length > P.length, hidTxt: (D.length - P.length) + ' concluídos ocultos · mostrar todos', showAll: () => this.setState({ seiSit: '', seiOnde: '' }),
          excel: () => this.exportCsv('processos-sei-' + un.toLowerCase() + '-' + li.toLowerCase() + '-' + todayIso(), head, linhas()),
          pdf: () => this.exportPdf('Processos SEI — ' + un + ' · ' + li, filtroTxt, [head[0], head[1], head[3], head[4], head[7], head[5], head[6], head[8], head[9]], linhas().map(x => [x[0], x[1], x[3], x[4], x[7], x[5], x[6], x[8], x[9]])),
          pode, soVer: !pode, novo: () => this.seiNovo(), importar,
          acs: [], prs: [] };
      }
      const D = all.filter(r => r.unidade === un), cnt = st => D.filter(r => r.status === st).length;
      const q = semAcento((s.seiQ || '').trim()), stSet = new Set(s.seiSt || []);
      const valor = (r, k) => k === 'status' ? SEI_ORDEM.indexOf(r.status) : k === 'prioridade' ? ({ 'Alta': 0, 'Média': 1, 'Baixa': 2 }[r.prioridade] ?? 9)
        : ['entrada', 'prazo', 'saida'].includes(k) ? (r[k] || (s.seiDir > 0 ? '9999' : '0000')) : semAcento(r[k]);
      const L = D.filter(r => (s.seiLate ? seiAtrasado(r) : stSet.has(r.status)) && (!q || semAcento([r.numero, r.assunto, r.interessado, r.atribuido, r.acompanhamento].join(' ')).includes(q))
        && (!s.seiPr || r.prioridade === s.seiPr) && (!s.seiAc || r.acompanhamento === s.seiAc))
        .sort((a, b) => { const x = valor(a, s.seiSort), y = valor(b, s.seiSort); return (x < y ? -1 : x > y ? 1 : 0) * s.seiDir || String(b.entrada || '').localeCompare(String(a.entrada || '')); });
      const abertos = cnt('Atividade') + cnt('Em Aberto'), nLate = D.filter(seiAtrasado).length;
      const acs = [...new Set(D.map(r => r.acompanhamento).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt'));
      const pad = () => this.setState({ seiSt: SEI_ORDEM.slice(0, 3), seiLate: false, seiQ: '', seiPr: '', seiAc: '' });
      const head = ['Processo', 'Assunto', 'Interessado', 'Entrada', 'Prazo', 'Saída', 'Prioridade', 'Atribuído', 'Status', 'Acompanhamento especial', 'Unidade'];
      const linhas = () => L.map(r => [r.numero, r.assunto, r.interessado, seiFd(r.entrada, true), seiFd(r.prazo, true) || r.prazo_obs, seiFd(r.saida, true), r.prioridade, r.atribuido, r.status, r.acompanhamento, r.unidade]);
      const filtroTxt = [s.seiLate ? 'prazo vencido' : (stSet.size === 4 ? 'todos os status' : [...stSet].join(', ')), s.seiQ && 'busca "' + s.seiQ.trim() + '"', s.seiPr && 'prioridade ' + s.seiPr, s.seiAc].filter(Boolean).join(' · ');
      const chips = [s.seiQ && 'busca “' + s.seiQ.trim() + '”', s.seiPr && 'prioridade ' + s.seiPr, s.seiAc, s.seiLate && 'prazo vencido'].filter(Boolean);
      const cols = [['assunto', 'Processo e assunto'], ['entrada', 'Entrada'], ['prazo', 'Prazo'], ['saida', 'Saída'], ['prioridade', 'Prioridade'], ['atribuido', 'Atribuído'], ['status', 'Status'], ['acompanhamento', 'Acompanhamento']];
      const quick = [[SEI_ORDEM.slice(0, 2), false], [['Monitorar'], false], [[], true], [['Concluído'], false]];
      return {
        loading: !s.seiLoaded, summary: un + ' · ' + abertos + ' processo' + (abertos === 1 ? '' : 's') + ' aberto' + (abertos === 1 ? '' : 's') + ' · ' + cnt('Monitorar') + ' em monitoramento',
        tabs, sup: false, sma: true, subs: [],
        stats: [[abertos, 'processos abertos', 'Atividade + Em aberto', 'ph-folder-open', '#e02424'], [cnt('Monitorar'), 'em monitoramento', '', 'ph-eye', '#00b0f0'], [nLate, 'com prazo vencido', 'abertos ou em monitoramento', 'ph-alarm', '#b42318'], [cnt('Concluído'), 'concluídos', 'de ' + D.length + ' no total', 'ph-check-circle', '#122019']]
          .map(([v, l, t, ic, c], i) => ({ v: String(v), l, t, icon: 'ph-duotone ' + ic, c, pick: () => this.setState({ seiSt: quick[i][0], seiLate: quick[i][1] }) })),
        q: s.seiQ, setQ: e => this.setState({ seiQ: e.target.value }), pr: s.seiPr, setPr: e => this.setState({ seiPr: e.target.value }), ac: s.seiAc, setAc: e => this.setState({ seiAc: e.target.value }),
        acs: acs.map(a => ({ a, sel: a === s.seiAc })), prs: ['Alta', 'Média', 'Baixa'].map(p => ({ p, sel: p === s.seiPr })), noPr: !s.seiPr, noAc: !s.seiAc,
        stOpen: !!s.seiStOpen, toggleSt: () => this.setState({ seiStOpen: !s.seiStOpen }), closeSt: () => this.setState({ seiStOpen: false }),
        stLbl: s.seiLate ? 'Status: prazo vencido' : stSet.size === 4 ? 'Status: todos' : stSet.size ? 'Status: ' + stSet.size + ' de 4' : 'Status: nenhum',
        stAll: stSet.size === 4 && !s.seiLate, setAll: e => { const v = e.target.checked; this.setState({ seiSt: v ? SEI_ORDEM.slice() : [], seiLate: false }); }, nTotal: String(D.length),
        stOpts: SEI_ORDEM.map(st => ({ st, n: String(cnt(st)), on: stSet.has(st) && !s.seiLate, c: SEI_ST[st][0], set: e => { const v = e.target.checked; this.setState(x => { const n = new Set(x.seiLate ? [] : x.seiSt); v ? n.add(st) : n.delete(st); return { seiSt: SEI_ORDEM.filter(k => n.has(k)), seiLate: false }; }); } })),
        cols: cols.map(([k, l]) => { const on = s.seiSort === k; return { l, ar: on ? (s.seiDir > 0 ? '▲' : '▼') : '↕', arOp: on ? 1 : 0.35, cls: ['saida', 'atribuido', 'acompanhamento'].includes(k) ? 'hub-sei-hm' : '', pick: () => this.setState({ seiSort: k, seiDir: on ? -s.seiDir : (['entrada', 'prazo', 'saida'].includes(k) ? -1 : 1) }) }; }),
        list: L.map(r => { const c = SEI_ST[r.status] || SEI_ST['Concluído'], late = seiAtrasado(r), done = !seiAberto(r);
          return { numero: r.numero, assunto: r.assunto || '(sem assunto)', interessado: r.interessado, hasInt: !!r.interessado, entrada: seiFd(r.entrada) || '—', prazo: seiFd(r.prazo) || r.prazo_obs || '—', saida: seiFd(r.saida) || '—',
            prioridade: r.prioridade || '—', prC: SEI_PR[r.prioridade] || '#5f6b65', atribuido: r.atribuido || '—', status: r.status, c: c[0], stBg: c[1], stFg: c[2], ac: r.acompanhamento || '—',
            late, prazoC: late ? '#b42318' : 'inherit', prazoW: late ? '600' : '400', txt: done ? '#7a867f' : '#122019', fw: done ? '500' : '600',
            open: () => this.setState({ seiVer: r.id }),
            copy: e => { e && e.stopPropagation && e.stopPropagation(); try { navigator.clipboard.writeText(r.numero).then(() => this.notify('Número copiado: ' + r.numero), () => this.notify('Não foi possível copiar.', true)); } catch (x) { this.notify('Não foi possível copiar.', true); } } }; }),
        empty: !!s.seiLoaded && !L.length, emptyTxt: D.length ? 'Nenhum processo com esses filtros.' : 'Nenhum processo da ' + un + ' ainda.' + (pode ? ' Use “Importar planilha” ou “Novo processo”.' : ''),
        info: L.length + ' de ' + D.length + ' processos', chips: chips.map(t => ({ t })), canReset: chips.length > 0 || stSet.size !== 3 || s.seiSt.includes('Concluído') || !!s.seiLate, reset: pad,
        hidHint: !stSet.has('Concluído') && !s.seiLate && cnt('Concluído') > 0, hidTxt: cnt('Concluído') + ' concluídos ocultos · mostrar todos', showAll: () => this.setState({ seiSt: SEI_ORDEM.slice(), seiLate: false }),
        excel: () => this.exportCsv('processos-sei-' + un.toLowerCase() + '-' + todayIso(), head, linhas()),
        pdf: () => this.exportPdf('Processos SEI — ' + un, filtroTxt, head.slice(0, 10), linhas().map(x => x.slice(0, 10))),
        pode, soVer: !pode, novo: () => this.seiNovo(), importar };
    })();
    const seiVerV = (() => { const r = s.seiVer != null && (s.seiList || []).find(x => x.id === s.seiVer); if (!r) return { open: false };
      const sup = seiSupM(r.unidade), done = r.status === 'Concluído', c = sup ? SEI_SS[done ? 'Concluído' : 'Pendente'] : (SEI_ST[r.status] || SEI_ST['Concluído']);
      const dias = r.entrada ? Math.round((new Date(TODAY + 'T12:00') - new Date(r.entrada + 'T12:00')) / 864e5) : null, ab = SEI_ABAS[r.lista] || SEI_ABAS.Recebidos;
      const dTxt = (sup ? ab[2] + ' há ' : 'Na unidade há ') + dias + ' dia' + (dias === 1 ? '' : 's') + (!sup && seiAtrasado(r) ? ' · prazo vencido' : '');
      const url = storableUrl(r.sei_url);
      const kv = sup ? [['Interessado/demandante', r.interessado], ['Atribuído/encaminhado à', r.atribuido], ['O que fazer?', r.o_que_fazer], ['Observação', r.observacao], [ab[1], seiFd(r.entrada, true) || r.prazo_obs], ['Data de envio', seiFd(r.saida, true)], ['Bloco interno', r.bloco], ['Lista · unidade', r.lista + ' · ' + r.unidade]]
        : [['Interessado', r.interessado], ['Atribuído', r.atribuido], ['Prioridade', r.prioridade], ['Acompanhamento especial', r.acompanhamento], ['Entrada', seiFd(r.entrada, true)], ['Prazo', seiFd(r.prazo, true) || r.prazo_obs], ['Saída', seiFd(r.saida, true)], ['Unidade', r.unidade]];
      return { open: true, numero: r.numero, assunto: r.assunto || '(sem assunto)', status: sup ? (done ? 'Concluído' : 'Pendente') : r.status, c: c[0], stBg: c[1], stFg: c[2],
        hasDias: (sup ? !done : seiAberto(r)) && dias != null, dias: dTxt, diasC: !sup && seiAtrasado(r) ? '#b42318' : '#5f6b65',
        kv: kv.map(([k, v]) => ({ k, v: v || '—' })),
        quem: r.atualizado_por ? 'Última alteração: ' + r.atualizado_por + ' · ' + new Date(r.atualizado_em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : (r.criado_por ? 'Cadastrado por ' + r.criado_por : ''),
        temUrl: !!url, url, semUrl: !url, seiTit: url ? 'Abrir o processo no SEI' : 'Copia o número e abre o SEI para você colar na pesquisa rápida',
        abrirSei: () => { const ir = () => { window.open('https://sei.go.gov.br/', '_blank', 'noopener'); };
          try { navigator.clipboard.writeText(r.numero).then(() => this.notify('Número copiado — cole na pesquisa rápida do SEI.'), () => this.notify('Abra a pesquisa rápida do SEI e informe o número ' + r.numero + '.')); } catch (x) { this.notify('Abra a pesquisa rápida do SEI e informe o número ' + r.numero + '.'); } ir(); },
        pode: this.seiPode(r.unidade), edit: () => this.seiEditar(r), close: () => this.setState({ seiVer: null }),
        copy: () => { try { navigator.clipboard.writeText(r.numero).then(() => this.notify('Número copiado: ' + r.numero)); } catch (x) {} } }; })();
    const seiFV = (() => { const f = s.seiEdit; if (!f) return { open: false, e: {}, set: {} };
      const sup = seiSupM(f.unidade), lista = sup ? (SEI_ABAS[f.lista] ? f.lista : 'Recebidos') : '', ab = SEI_ABAS[lista] || SEI_ABAS.Recebidos;
      const set = {}; ['numero', 'entrada', 'assunto', 'interessado', 'prioridade', 'prazo', 'prazo_obs', 'saida', 'atribuido', 'status', 'acompanhamento', 'o_que_fazer', 'observacao', 'bloco', 'sei_url', 'lista'].forEach(k => { set[k] = e => { const v = e.target.value; this.setState(x => x.seiEdit ? { seiEdit: { ...x.seiEdit, [k]: v, conf: false } } : null); }; });
      set.unidade = e => { const v = e.target.value; this.setState(x => { if (!x.seiEdit) return null; const g = x.seiEdit, ns = seiSupM(v);
        return { seiEdit: { ...g, unidade: v, conf: false, lista: ns ? (SEI_ABAS[g.lista] ? g.lista : x.seiLista) : '', status: ns ? (g.status === 'Concluído' ? 'Concluído' : 'Pendente') : (SEI_ORDEM.includes(g.status) ? g.status : (g.status === 'Concluído' ? 'Concluído' : 'Em Aberto')) } }; }); };
      const opt = (lista, cur) => lista.map(v => ({ v, n: v || '—', sel: v === cur }));
      const numN = String(f.numero || '').trim(), mesma = r => r.unidade === f.unidade && (r.lista || '') === lista;
      const jaExiste = !!numN && (s.seiList || []).some(r => mesma(r) && r.numero === numN && r.id !== f.id);
      const outras = numN ? [...new Set((s.seiList || []).filter(r => r.numero === numN && !mesma(r) && r.id !== f.id).map(r => r.unidade + (r.lista ? ' · ' + r.lista : '')))] : [];
      const editaveis = (s.seiAc2 && s.seiAc2.editar) || [], uniqU = k => [...new Set((s.seiList || []).filter(r => r.unidade === f.unidade).map(r => r[k]).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt')).map(a => ({ a }));
      return { open: true, e: f, set, sup, sma: !sup, jaExiste, dupTxt: 'Processo já existente na unidade (' + f.unidade + (lista ? ' · ' + lista : '') + ').', temOutras: !jaExiste && outras.length > 0, outrasTxt: 'Também cadastrado na ' + outras.join(' e ') + ' (pode cadastrar aqui também).', numBorda: jaExiste ? '#b42318' : '#e4e8e6',
        title: (f.id ? 'Editar processo · ' : 'Novo processo · ') + f.unidade + (lista ? ' · ' + lista : ''),
        unids: opt([...new Set([...editaveis, f.unidade])], f.unidade), listas: opt(Object.keys(SEI_ABAS), lista), dataLbl: ab[1], oks: [{ v: 'Pendente', n: 'Não', sel: f.status !== 'Concluído' }, { v: 'Concluído', n: 'Sim (OK)', sel: f.status === 'Concluído' }],
        prs: opt(['Alta', 'Média', 'Baixa', ''], f.prioridade || ''), sts: opt(SEI_ORDEM, f.status),
        acs: [...new Set((s.seiList || []).map(r => r.acompanhamento).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt')).map(a => ({ a })), ats: uniqU('atribuido'), bls: [...new Set([...uniqU('bloco').map(x => x.a), ...(SEI_BLOCOS[f.unidade] || [])])].sort((a, b) => a.localeCompare(b, 'pt')).map(a => ({ a })),
        semPrazo: !f.prazo, canDel: !!f.id, delTxt: f.conf ? 'Confirmar exclusão' : 'Excluir', delBg: f.conf ? '#fbe1e1' : 'transparent',
        saveTxt: s.seiBusy ? 'Salvando…' : 'Salvar', save: () => this.seiSalvar(), del: () => this.seiExcluir(), close: () => this.setState({ seiEdit: null }) }; })();
    const seiImpV = (() => { const m = s.seiImp; if (!m) return { open: false, res: {} }; const r = m.res, sup = seiSupM(m.unidade);
      return { open: true, unidade: m.unidade, unids: [...new Set([...((s.seiAc2 && s.seiAc2.editar) || []), m.unidade])].map(v => ({ v, sel: v === m.unidade })), sup, sma: !sup,
        lista: SEI_ABAS[m.lista] ? m.lista : 'Recebidos', setLista: e => { const v = e.target.value; this._seiRows = null; this.setState(x => x.seiImp ? { seiImp: { ...x.seiImp, lista: v, res: null, erro: '', arquivo: '' } } : null); },
        setUn: e => { const v = e.target.value; this._seiRows = null; this.setState(x => x.seiImp ? { seiImp: { ...x.seiImp, unidade: v, res: null, erro: '', arquivo: '' } } : null); },
        pick: e => { const f = e.target.files && e.target.files[0]; e.target.value = ''; if (f) this.seiLerPlanilha(f); },
        arquivo: m.arquivo || 'Nenhum arquivo escolhido', lendo: !!m.lendo, hasErro: !!m.erro, erro: m.erro, hasRes: !!r, res: r || {},
        resumo: r ? r.total + ' processos lidos (aba “' + r.aba + '”): ' + r.novos + ' novo(s) e ' + r.atualiza + ' já cadastrado(s), que serão atualizados.' : '',
        hasFaltam: !!(r && r.faltam.length), faltam: r ? 'Colunas não encontradas (ficam em branco): ' + r.faltam.join(', ') : '',
        reconhecidas: r ? r.reconhecidas.map(t => ({ t })) : [], hasRep: !!(r && r.repetidos), rep: r ? r.repetidos + ' número(s) repetido(s) na planilha: ficou a última linha de cada.' : '',
        hasSemSt: !!(r && r.semStatus.length), semSt: r ? 'Status não reconhecido (entraram como “Em Aberto”): ' + r.semStatus.join(', ') : '',
        cantGo: !r || !!s.seiBusy, goBg: r ? '#1f9d4c' : '#9fcfb0', goTxt: s.seiBusy ? 'Importando…' : r ? 'Importar ' + r.total + ' processos' : 'Importar',
        go: () => this.seiImportar(), close: () => { this._seiRows = null; this.setState({ seiImp: null }); } }; })();
    const mp = s.myPat;
    const myPatV = { show: !!(me && me.admin && mp), tem: !!(mp && mp.tem), num: (mp && mp.num) || '',
      setTem: e => { const v = e.target.checked; this.setState(st => ({ myPat: { ...(st.myPat || {}), tem: v } })); }, setNum: e => { const v = e.target.value; this.setState(st => ({ myPat: { ...(st.myPat || {}), num: v } })); } };
    return {
      sei: seiV, seiVer: seiVerV, seiF: seiFV, seiImp: seiImpV,
      needLogin: !s.logged,
      login: { user: s.lu, pw: s.lp, pw2: s.lp2, pwType: s.showPw ? 'text' : 'password', eye: 'ph-duotone ' + (s.showPw ? 'ph-eye-slash' : 'ph-eye'), remember: s.remember,
        isCreate, title: isCreate ? 'Criar senha' : 'Entrar', sub: isCreate ? 'Primeiro acesso de ' + s.lu.trim() + '.' : 'Use seu usuário da rede do Estado.',
        btn: s.busy ? 'Aguarde…' : s.connecting ? 'Conectando…' : isCreate ? 'Criar senha e entrar' : 'Entrar',
        setUser: e => this.setState({ lu: e.target.value, lmsg: '', lstep: 'login', lp2: '' }), setPw: e => this.setState({ lp: e.target.value, lmsg: '' }), setPw2: e => this.setState({ lp2: e.target.value, lmsg: '' }),
        togglePw: e => { e.preventDefault(); this.setState({ showPw: !s.showPw }); }, toggleRemember: () => this.setState({ remember: !s.remember }),
        forgot: e => { e.preventDefault(); this.setState({ lmsg: 'ok:Peça a um administrador do Hub para redefinir sua senha (página Usuários). No próximo acesso você cria uma nova.' }); },
        back: e => { e && e.preventDefault && e.preventDefault(); this.setState({ lstep: 'login', lp: '', lp2: '', lmsg: '' }); },
        submit: () => this.doLogin(), onKey: e => { if (e.key === 'Enter') this.doLogin(); },
        hasMsg: !!s.lmsg, msg: s.lmsg.slice(s.lmsg.indexOf(':') + 1), msgColor: s.lmsg.startsWith('err') ? '#b42318' : '#146c35', msgBg: s.lmsg.startsWith('err') ? '#fbe1e1' : '#dcf2e3',
        border: s.lmsg.startsWith('err') ? '#d64545' : '#e4e8e6' },
      logout: e => { e && e.preventDefault && e.preventDefault(); this.doLogout(); },
      my: { name: myName, first: myName.split(' ')[0], initials: myName ? ini(myName) : '', email: myOrg ? myOrg.email : '', unit: me ? UNITS[me.unit][0] : '', role: me ? NIV[s.me.nivel] || '' : '',
        greet: (hr < 12 ? 'Bom dia' : hr < 18 ? 'Boa tarde' : 'Boa noite') + (myName ? ', ' + myName.split(' ')[0] : '') + '.', today: WDF[dt(TODAY).getDay()].split('-')[0] + ', ' + longDate(TODAY).toLowerCase(), month: curMonName },
      photoBg: photo ? 'url("' + photo + '")' : 'none', hasPhoto: !!photo, noPhoto: !photo,
      pickPhoto: e => { const file = e.target.files && e.target.files[0]; e.target.value = ''; if (file) this.uploadPhoto(file); },
      removePhoto: () => { this.setState(st => ({ prof: { ...st.prof, foto: '' } })); this.saveProfile({ foto_url: '' }); },
      calF, uniF, dirF, usrF, col, saveProf: () => this.saveProfile(),
      reset: { show: !!s.resetInfo, nome: s.resetInfo ? s.resetInfo.nome : '', usuario: s.resetInfo ? s.resetInfo.usuario : '', senha: s.resetInfo ? s.resetInfo.senha : '',
        copy: () => { try { navigator.clipboard.writeText(s.resetInfo.senha); this.notify('Senha copiada.'); } catch (e) {} }, close: () => this.setState({ resetInfo: null }) },
      cpe: (() => { const e = s.cpEdit; if (!e) return { open: false };
        const setC = k => ev => { const v = ev.target.value; this.setState(st => ({ cpEdit: { ...st.cpEdit, [k]: v, conf: false } })); };
        return { open: true, title: e.id ? 'Editar portaria do colegiado' : 'Nova portaria do colegiado', e, set: ['colegiado_id', 'nome', 'data', 'ementa'].reduce((o, k) => (o[k] = setC(k), o), {}),
          opts: [{ v: '', n: 'Escolha o colegiado…' }].concat((s.colItens || []).map(c => ({ v: String(c.id), n: (c.sigla ? c.sigla + ' — ' : '') + c.nome }))),
          pick: ev => { const f = (ev.target.files || [])[0]; ev.target.value = ''; this._cpFile = f || null; this.setState(st => ({ cpEdit: { ...st.cpEdit, fileName: f ? f.name : '' } })); if (f) this.cpLer(f); },
          fileTxt: e.fileName ? 'Novo PDF: ' + e.fileName : (e.arquivo_caminho ? 'PDF atual mantido' : 'Nenhum PDF escolhido'), hasCur: !!e.arquivo_caminho && !e.fileName, abrirCur: () => this.cpAbrir(e.arquivo_caminho),
          lendo: e.lendo || '', hasLendo: !!e.lendo, lido: e.lido || '', hasLido: !!e.lido && !e.lendo, lidoBg: /^Preenchido/.test(e.lido || '') ? '#eaf6ee' : '#fdf1c4', lidoFg: /^Preenchido/.test(e.lido || '') ? '#146c35' : '#7a5d00',
          canDel: !!e.id, delTxt: e.conf ? 'Confirmar exclusão' : 'Excluir', delBg: e.conf ? '#fdecea' : 'transparent', saveTxt: s.cpBusy ? 'Salvando…' : 'Salvar',
          save: () => this.cpSave(), del: () => this.cpDel(), close: () => { this._cpFile = null; this.setState({ cpEdit: null }); } }; })(),
      pte: (() => { const e = s.portEdit; if (!e) return { open: false };
        const setT = k => ev => { const v = ev.target.value; this.setState(st => ({ portEdit: { ...st.portEdit, [k]: v, conf: false } })); };
        return { open: true, title: e.id ? 'Editar portaria' : 'Nova portaria', e, set: ['nome', 'data', 'orgao', 'ementa', 'arquivo_url'].reduce((o, k) => (o[k] = setT(k), o), {}),
          orgaos: [...new Set((s.portList || []).map(p => p.orgao))].sort((a, b) => a.localeCompare(b, 'pt')).map(o => ({ o })),
          pick: ev => { const f = (ev.target.files || [])[0]; ev.target.value = ''; this._portFile = f || null; this.setState(st => ({ portEdit: { ...st.portEdit, fileName: f ? f.name : '' } })); if (f) this.portLer(f); },
          lendo: e.lendo || '', hasLendo: !!e.lendo, lido: e.lido || '', hasLido: !!e.lido && !e.lendo, lidoBg: /^Preenchido/.test(e.lido || '') ? '#eaf6ee' : '#fdf1c4', lidoFg: /^Preenchido/.test(e.lido || '') ? '#146c35' : '#7a5d00',
          fileTxt: e.fileName ? 'Novo PDF: ' + e.fileName : (e.arquivo_url ? 'PDF atual mantido' : 'Nenhum PDF escolhido'), hasCur: !!e.arquivo_url && !e.fileName, cur: e.arquivo_url,
          pub: !!e.publicado, setPub: ev => { const v = !!ev.target.checked; this.setState(st => ({ portEdit: { ...st.portEdit, publicado: v } })); },
          canDel: !!e.id, delTxt: e.conf ? 'Confirmar exclusão' : 'Excluir', delBg: e.conf ? '#fdecea' : 'transparent', saveTxt: s.portBusy ? 'Salvando…' : (e.publicado ? 'Salvar e publicar' : 'Salvar'),
          numBusca: e.numBusca || '', setNum: ev => { const v = ev.target.value; this.setState(st => ({ portEdit: { ...st.portEdit, numBusca: v } })); },
          buscaNum: () => { if (this._portTxt != null) this.portAplicar(true); },
          save: () => this.portSave(), del: () => this.portDel(), close: () => { this._portFile = null; this._portTxt = null; this.setState({ portEdit: null }); } }; })(),
      pze: (() => { const e = s.pzEdit; if (!e) return { open: false };
        const setP = k => ev => { const v = ev.target.value; this.setState(st => ({ pzEdit: { ...st.pzEdit, [k]: v, conf: false } })); };
        return { open: true, title: e.id ? 'Editar prazo' : 'Novo prazo', e, set: ['titulo', 'ini', 'fim', 'quem', 'etapa', 'obs'].reduce((o, k) => (o[k] = setP(k), o), {}),
          cats: PZ_FORM.map(c => { const on = e.cat === c; return { name: PZ_CATS[c][0], color: PZ_CATS[c][1], pick: () => this.setState(st => ({ pzEdit: { ...st.pzEdit, cat: c } })),
            border: on ? PZ_CATS[c][1] : '#e4e8e6', bg: on ? PZ_CATS[c][2] : '#fff', fg: on ? PZ_CATS[c][3] : '#3d4943' }; }),
          canDel: !!e.id, delTxt: e.conf ? 'Confirmar exclusão' : 'Excluir', delBg: e.conf ? '#fdecea' : 'transparent',
          save: () => this.pzSave(), del: () => this.pzDel(), close: () => this.setState({ pzEdit: null }) }; })(),
      bhMe: (() => { const c = this.cu(); if (!c) return {}; const u = s.users.find(x => x.usuario === c.usuario) || {}, area = bhArea(u.unid);
        const ls = ((s.bh && s.bh.lanc) || []).filter(r => String(r.nome_usuario).toLowerCase() === String(c.usuario).toLowerCase()), tot = ls.reduce((t, r) => t + r.minutos, 0);
        const at = ((s.bh && s.bh.areas) || {})[area] || {}, eds = ((s.bh && s.bh.editores) || []).filter(r => r.area === area).map(r => (s.users.find(x => x.usuario === r.nome_usuario) || { nome: r.nome_usuario }).nome.split(' ')[0]);
        const de = b => ls.filter(r => (r.banco || '52h') === b).reduce((t, r) => t + r.minutos, 0);
        return { total: bhFmt(tot), b52: bhFmt(de('52h')), b8: bhFmt(de('8h')),
          ate: at.atualizado_ate ? 'Atualizado até ' + at.atualizado_ate.split('-').reverse().join('/') : 'Ainda não atualizado',
          quem: eds.length ? 'Lançado por ' + eds.join(', ') + ' (assessoria ' + area + ')' : '' }; })(),
      pwc: { np1: s.np1, np2: s.np2, setNp1: e => this.setState({ np1: e.target.value }), setNp2: e => this.setState({ np2: e.target.value }), save: () => this.changePassword(), btn: s.pwBusy ? 'Alterando…' : 'Alterar senha' }, hasUe: !!ueS, ue, myPat: myPatV,
      notif: { open: s.notifOpen, count: unread, has: unread > 0, list: notifList, empty: !notifList.length,
        toggle: () => { const o = !s.notifOpen; this.setState({ notifOpen: o }); if (o && unread) this.markAllRead(); }, close: set({ notifOpen: false }) },
      toast: { show: !!s.toast, msg: s.toast || '', bg: s.toastErr ? '#b42318' : '#0b3d7a', icon: 'ph-duotone ' + (s.toastErr ? 'ph-warning-circle' : 'ph-check-circle') },
      navGroups, v, hl, nextEv, stat: { ferias: ferNow.length }, upcoming, feriasRows, ferHoje, ferHojeVazio: !ferHoje.length, ferProx, temFerProx: ferProx.length > 0, links, aniv, anivCount: aniv.length, anivNames: aniv.map(p => p.name.split(' ')[0] + ' ' + p.bday).join(' · '),
      ag, cal, sel, lista, porUnidade, pe, org, rel: relV, usr, fer, prof, setProf,
      dows: ['SEG','TER','QUA','QUI','SEX','SÁB','DOM'], prevMonth: shift(-1), nextMonth: shift(1), pickToday: () => this.setState({ day: TODAY, ym: [+TODAY.slice(0, 4), +curMon - 1] }),
      railW: s.rail ? '248px' : '72px', railTextOp: s.rail ? 1 : 0, railShadow: s.rail ? '12px 0 40px #0b2b5533' : 'none',
      railIn: () => this.setState({ rail: true }), railOut: () => this.setState({ rail: false }), railToggle: () => this.setState({ rail: !s.rail }), railOpenS: s.rail ? '1' : '0',
      q: s.q, onSearch: e => this.setState({ q: e.target.value, view: 'pessoas', pTab: 'diretorio' }),
      goCal: goView('agenda', { agTab: 'cal' }), goFerias: goView('ferias'), goPerfil: goView('perfil'), goOrg: goView('pessoas', { pTab: 'org' }), perfilRing: view === 'perfil' ? '#fff' : 'transparent',
      modal: s.modal, f: fm, setF, openNew: open(), openNewOnDay: open(s.day), openFerias: open(TODAY, 'ferias'), saving: s.saving, partLista: fm.part === 'lista' && fm.cat !== 'ferias',
      isFerForm: fm.cat === 'ferias', notFerForm: fm.cat !== 'ferias', respLabel: fm.cat === 'ferias' ? 'Servidor(a)' : 'Responsável',
      ferPart: (() => { if (fm.cat !== 'ferias') return {}; const pf = this.pessoaFerias(fm);
        return pf.usuario ? { ok: true, txt: 'Participante: ' + pf.nomeCad + ' (definido automaticamente pelo campo Servidor(a))', bg: '#eaf6ee', fg: '#146c35' }
          : { ok: false, txt: pf.nome ? 'Não encontrei "' + pf.nome + '" entre os servidores — escolha o nome na lista do campo Servidor(a).' : 'Informe o servidor(a) no campo Servidor(a); ele(a) será o participante.', bg: '#fdf1c4', fg: '#7a5d00' }; })(),
      servidoresLista: (s.users || []).map(u => ({ n: u.nome })).sort((a, b) => a.n.localeCompare(b.n, 'pt')), pick: (() => {
        const sel = fm.convidados || [], q = normName(fm.pq || ''), byU = u => s.users.find(x => x.usuario === u);
        const tog = u => () => this.setState(st => { const cur = (st.f && st.f.convidados) || []; return { f: { ...st.f, convidados: cur.includes(u) ? cur.filter(x => x !== u) : cur.concat(u) } }; });
        const list = s.users.filter(x => !q || normName(x.nome + ' ' + x.usuario + ' ' + x.acesso).includes(q)).map(x => { const on = sel.includes(x.usuario); return { u: x.usuario, nome: x.nome, info: x.acesso, toggle: tog(x.usuario), bg: on ? '#eaf6ee' : '#fff', icon: 'ph-fill ' + (on ? 'ph-check-square' : 'ph-square'), ic: on ? '#1f9d4c' : '#c4ccc8' }; });
        return { q: fm.pq || '', setQ: e => { const v = e.target.value; this.setState(st => ({ f: { ...st.f, pq: v } })); }, list, none: !list.length,
          chips: sel.map(u => ({ nome: (byU(u) || { nome: u }).nome, remove: tog(u) })), count: sel.length === 1 ? '1 pessoa escolhida' : sel.length + ' pessoas escolhidas',
          all: () => this.setState(st => ({ f: { ...st.f, convidados: [...new Set(((st.f && st.f.convidados) || []).concat(list.map(x => x.u)))] } })), clear: () => this.setState(st => ({ f: { ...st.f, convidados: [] } })) }; })(),
      modalKicker: s.editId ? 'Editar compromisso' : 'Novo compromisso', modalTitle: s.editId ? 'Editar evento' : 'Novo evento', saveLabel: s.editId ? 'Salvar alterações' : 'Criar evento', saveBtn: s.saving ? 'Salvando…' : s.editId ? 'Salvar alterações' : 'Criar evento',
      closeNew: () => this.setState({ modal: false, editId: null, files: [] }), stop: e => e.stopPropagation(), create: save(false), createAndDup: save(true),
      toggleExige: () => this.setState(st => ({ f: { ...(st.f || this.blank()), exige: !(st.f || {}).exige } })),
      toggleDone: () => this.setState(st => ({ f: { ...(st.f || this.blank()), done: !(st.f || {}).done, cancel: false } })),
      toggleCancel: () => this.setState(st => ({ f: { ...(st.f || this.blank()), cancel: !(st.f || {}).cancel, done: false } })),
      doneBg: fm.done ? '#1f9d4c' : '#fff', doneFg: fm.done ? '#fff' : '#1f9d4c', doneBorder: '#1f9d4c',
      files: s.files.map((fl, i) => ({ name: fl.name, remove: () => this.setState(st => ({ files: st.files.filter((_, j) => j !== i) })) })),
      addFiles: e => { const picked = Array.from(e.target.files || []).map(file => ({ name: file.name, file })); e.target.value = ''; this.setState(st => ({ files: st.files.concat(picked) })); },
      unitOpts: Object.entries(UNITS).filter(([id]) => this.canEdit({ unit: id }) || id === fm.unit).map(([id, [name]]) => ({ id, name })), catOpts: CATS.map(([id, name]) => ({ id, name })),
      descCount: (fm.desc || '').length, titleBorder: s.err ? '#d64545' : '#e4e8e6',
      errText: s.err ? 'Informe o título do evento.' : '* preenchimento obrigatório', errColor: s.err ? '#d64545' : '#9aa5a0',
      hasPerson: !!pp, pm, closePerson: set({ person: null }), hasView: !!ve, vm, closeView: set({ viewId: null })
    };
  }
}
</script>


