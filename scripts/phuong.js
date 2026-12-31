// Phân tích phương dược và phương huyệt sau khi trả lời (ca lâm sàng, trắc nghiệm, thi thử) và trong kết quả biện chứng.
// Chỉ dùng dữ liệu có sẵn trong app: FORMULAS (vai trò, phương giải), HERBS (công năng), POINTS (tác dụng, đặc định), DISEASES (pháp, phương, huyệt).
(function (A) {
  'use strict';
  if (!A || !A.IDX) return;
  var IDX = A.IDX, ROLE = { Q: 'Quân', T: 'Thần', Ta: 'Tá', S: 'Sứ' }, ORDER = ['Q', 'T', 'Ta', 'S'];
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function low(s) { return String(s || '').normalize('NFC').toLowerCase(); }

  // Hướng tác dụng: [tên, mẫu nhận trong pháp + công năng bài, mẫu nhận ở vị thuốc và huyệt]
  var DIR = [
    ['An thần, dưỡng tâm', /an thần|ninh tâm|định chí|dưỡng tâm|bổ ích tâm|bổ tâm|trấn kinh|định kinh|trấn tâm/],
    ['Kiện tỳ, ích khí', /kiện tỳ|kiện vận|ích khí|bổ khí|bổ trung|bổ tỳ|bổ ích tâm tỳ|dưỡng tâm tỳ|đại bổ nguyên khí|bồi bổ|bồi nguyên|thăng dương|cử hãm|kiện trung/],
    ['Bổ huyết, dưỡng huyết', /bổ huyết|dưỡng huyết|sinh huyết|khí huyết song bổ|bổ ích khí huyết|bổ khí huyết|điều bổ khí huyết/],
    ['Tư âm, sinh tân', /tư âm|dưỡng âm|bổ âm|ích âm|sinh tân|dưỡng vị|nhuận phế|nhuận táo|tư bổ|tư thận|bổ thận âm|tư nhuận|chỉ khát/],
    ['Bổ thận, trợ dương', /trợ dương|bổ dương|ôn bổ thận|ôn thận|tráng dương|bổ thận|ích thận|bổ mệnh môn|hồi dương|ích tinh|bổ can thận|bổ ích can thận|cường yêu|mạnh gân cốt|tráng cân cốt/],
    ['Ôn trung, tán hàn', /ôn trung|ôn vị|ôn tỳ|tán hàn|trừ hàn|khu hàn|ôn kinh|ôn dương|ôn lý|ôn thông/],
    ['Giải biểu, khu phong', /giải biểu|phát hãn|phát biểu|giải cơ|thấu biểu|sơ phong|tán phong|khu phong|trừ phong|sơ tán/],
    ['Thanh nhiệt, giải độc', /thanh nhiệt|giải độc|tả hỏa|thanh tả|thanh can|thanh tâm|thanh phế|thanh vị|lương huyết|giáng hỏa|thoái nhiệt|thanh thấp nhiệt|thanh đởm|thanh lợi|thanh đại|tiết nhiệt/],
    ['Sơ can, lý khí', /sơ can|lý khí|hành khí|giải uất|điều khí|phá khí|khoan hung|khoan trung|thông khí|điều can/],
    ['Bình can, tiềm dương', /bình can|tiềm dương|tức phong|chỉ kinh|trấn can|hạ áp|thanh đầu/],
    ['Hoạt huyết, hóa ứ, điều kinh', /hoạt huyết|hóa ứ|khứ ứ|trục ứ|phá huyết|hành huyết|điều huyết|tán ứ|hành ứ|thông kinh nguyệt|điều kinh/],
    ['Hóa đàm, giáng khí, chỉ khái', /hóa đàm|trừ đàm|tiêu đàm|chỉ khái|bình suyễn|định suyễn|tuyên phế|giáng khí|giáng phế|hóa ẩm|khứ đàm|túc giáng/],
    ['Trừ thấp, lợi thủy', /lợi thấp|trừ thấp|hóa thấp|táo thấp|lợi thủy|lợi tiểu|thông lâm|thấm thấp|lợi niệu|thắng thấp|khứ thấp|điều thủy|thông điều thủy đạo|lợi bàng quang/],
    ['Hòa vị, tiêu thực', /hòa vị|tiêu thực|tiêu tích|hóa tích|giáng nghịch|chỉ ẩu|hòa trung|kiện vị|khai vị|đạo trệ|điều tràng vị|điều lý tràng vị|điều trung/],
    ['Thông kinh lạc, chỉ thống', /thông kinh|thông lạc|hoạt lạc|chỉ thống|thư cân|giảm đau|trừ tý|lợi khớp|lợi cơ|lợi yêu/],
    ['Thông tiện, nhuận tràng', /thông tiện|nhuận tràng|nhuận hạ|tả hạ|công hạ|thông phủ|thông tràng/],
    ['Chỉ huyết, nhiếp huyết', /chỉ huyết|nhiếp huyết|cầm máu|thống huyết/],
    ['Cố sáp, thu liễm', /cố sáp|thu liễm|liễm|chỉ tả|sáp tràng|sáp tinh|cố tinh|cố biểu|chỉ hãn|chỉ đới|súc niệu|cố nhiếp|cố thoát/],
    ['Khai khiếu, tỉnh thần, sáng mắt', /khai khiếu|tỉnh não|tỉnh thần|thông khiếu|lợi khiếu|minh mục|thông nhĩ|sáng mắt/]
  ];
  function dirs(text) { var t = low(text), r = {}; DIR.forEach(function (d, i) { if (d[1].test(t)) r[i] = 1; }); return r; }

  function herbOf(id) {
    var h = IDX.herb[id];
    if (!h && typeof FORMULA_PLANT !== 'undefined' && FORMULA_PLANT[id] && typeof PLANT2HERB !== 'undefined') h = IDX.herb[PLANT2HERB[FORMULA_PLANT[id]]];
    return h || null;
  }
  function herbRows(f) {
    return f.items.slice().sort(function (a, b) { return ORDER.indexOf(a[2]) - ORDER.indexOf(b[2]); }).map(function (it) {
      var h = herbOf(it[0]);
      return { name: h ? A.herbName(h) : A.agentName(it[0]), go: h ? 'herb:' + h.id : '', dose: it[1], role: it[2], fx: h ? h.cn : '', grp: h ? h.g : '' };
    });
  }
  function pointRows(codes) {
    return (codes || []).map(function (c) { return IDX.point[c]; }).filter(Boolean).map(function (p) {
      var m = IDX.mer[p.m];
      return { p: p, name: p.vn, go: 'point:' + p.c, mer: m ? 'Kinh ' + (m.organ === '—' ? m.vn : m.organ) : 'Ngoài kinh', sp: (p.p || []).slice(0, 3).join('; '), fx: p.act || '' };
    });
  }
  function link(go, name) { return go ? '<button class="link" data-go="' + esc(go) + '">' + esc(name) + '</button>' : esc(name); }
  function first(s, n) { return String(s || '').split(/;|\.\s|\.$/).filter(Boolean).slice(0, n || 1).join('; ').trim(); }

  // Bảng đối chiếu: mỗi hướng tác dụng do vị nào, huyệt nào đảm nhận. Chỉ giữ hướng có trong pháp hoặc công năng của bài.
  function compare(herbs, points, goal) {
    var want = dirs(goal), H = {}, P = {}, rows = [];
    herbs.forEach(function (h) { Object.keys(dirs(h.fx + ' ' + (h.grp || ''))).forEach(function (i) { (H[i] = H[i] || []).push(h); }); });
    points.forEach(function (p) { Object.keys(dirs(p.fx)).forEach(function (i) { (P[i] = P[i] || []).push(p); }); });
    DIR.forEach(function (d, i) { if (want[i] && (H[i] || P[i])) rows.push({ t: d[0], h: H[i] || [], p: P[i] || [] }); });
    rows.sort(function (a, b) { return (b.h.length && b.p.length ? 1 : 0) - (a.h.length && a.p.length ? 1 : 0); });
    return rows;
  }
  function compareHtml(o) {
    if (!o.herbs.length || !o.points.length) return '';
    var rows = compare(o.herbs, o.points, o.goal);
    if (!rows.length) return '';
    function cell(l, none) { return l.length ? l.map(function (x, i) { return '<span style="white-space:nowrap">' + link(x.go, x.name) + (i < l.length - 1 ? ',' : '') + '</span>'; }).join(' ') : '<span class="muted">' + none + '</span>'; }
    var both = rows.filter(function (r) { return r.h.length && r.p.length; }).map(function (r) { return r.t.toLowerCase(); });
    var onlyH = rows.filter(function (r) { return r.h.length && !r.p.length; }).map(function (r) { return r.t.toLowerCase(); });
    var onlyP = rows.filter(function (r) { return !r.h.length && r.p.length; }).map(function (r) { return r.t.toLowerCase(); });
    return '<section class="card"><span class="eyebrow">Đối chiếu phương dược – phương huyệt</span>' + (o.phap ? '<p class="small"><b>Pháp:</b> ' + esc(o.phap) + '</p>' : '') +
      '<div class="tablewrap"><table class="t"><thead><tr><th>Hướng tác dụng</th><th>Vị thuốc</th><th>Huyệt</th></tr></thead><tbody>' + rows.map(function (r) {
        return '<tr><td><b>' + esc(r.t) + '</b></td><td>' + cell(r.h, 'không có vị chuyên') + '</td><td>' + cell(r.p, 'không có huyệt chuyên') + '</td></tr>';
      }).join('') + '</tbody></table></div>' +
      (both.length ? '<p class="small">Thuốc và huyệt cùng hướng: <b>' + esc(both.join('; ')) + '</b>.</p>' : '') +
      (onlyH.length ? '<p class="small">Chỉ thấy ở vị thuốc: ' + esc(onlyH.join('; ')) + '.</p>' : '') +
      (onlyP.length ? '<p class="small">Chỉ thấy ở huyệt: ' + esc(onlyP.join('; ')) + '.</p>' : '') +
      '<p class="small muted">Bảng ghép tự động theo công năng của vị thuốc và tác dụng của huyệt trong từ điển, để ôn tập. Thầy thuốc quyết định khi áp dụng.</p></section>';
  }

  function formulaHtml(f) {
    var rows = herbRows(f);
    return '<section class="card"><span class="eyebrow">Phân tích phương dược</span><div style="font-family:var(--f-display);font-size:var(--fs-l);font-weight:700">' + link('formula:' + f.id, f.vn) + '</div>' +
      '<p class="small"><b>Công năng:</b> ' + esc(f.cn) + '</p>' +
      '<div class="tablewrap"><table class="t stk"><thead><tr><th>Vị thuốc</th><th>Liều</th><th>Vai trò</th><th>Công năng của vị</th></tr></thead><tbody>' + rows.map(function (r) {
        return '<tr><td class="nm">' + link(r.go, r.name) + '</td><td class="tnum" style="white-space:nowrap">' + esc(r.dose) + '</td><td><span class="role ' + r.role + '">' + ROLE[r.role] + '</span></td><td class="full">' + esc(first(r.fx, 1)) + '</td></tr>';
      }).join('') + '</tbody></table></div>' +
      (f.an ? '<p class="small"><b>Phương giải:</b> ' + esc(f.an) + '</p>' : '') +
      (f.kk ? '<div class="banner amber"><div class="small"><b>Lưu ý:</b> ' + esc(f.kk) + '</div></div>' : '') + '</section>';
  }
  function pointsHtml(codes, o) {
    var rows = pointRows(codes); if (!rows.length) return '';
    var warn = rows.filter(function (r) { return r.p.preg; }).map(function (r) { return r.name; }), risk = rows.filter(function (r) { return r.p.risk && r.p.caut; });
    return '<section class="card"><span class="eyebrow">Phân tích phương huyệt</span>' + (o.from ? '<p class="small muted">Theo ' + esc(o.from) + '</p>' : '') +
      '<div class="tablewrap"><table class="t stk"><thead><tr><th>Huyệt</th><th>Kinh – đặc tính</th><th>Tác dụng</th></tr></thead><tbody>' + rows.map(function (r) {
        return '<tr><td class="nm" style="white-space:nowrap">' + link(r.go, r.name) + '</td><td class="sub">' + esc(A.pcode(r.p) + ' · ' + r.mer + (r.sp ? ' · ' + r.sp : '')) + '</td><td class="full">' + esc(r.fx) + '</td></tr>';
      }).join('') + '</tbody></table></div>' +
      (o.why ? '<p class="small"><b>Vì sao phối như vậy:</b> ' + esc(o.why) + '</p>' : '') + (o.tech ? '<p class="small"><b>Thủ pháp:</b> ' + esc(o.tech) + '</p>' : '') +
      (warn.length || risk.length ? '<div class="banner amber"><div class="small">' + (warn.length ? '<b>Có thai:</b> không dùng hoặc phải thận trọng với ' + esc(warn.join(', ')) + '. ' : '') + risk.map(function (r) { return '<b>' + esc(r.name) + ':</b> ' + esc(r.p.caut); }).join(' ') + '</div></div>' : '') +
      '<div class="btns"><button class="btn small" data-pts="' + rows.map(function (r) { return r.p.c; }).join(',') + '" data-title="' + esc(o.title || 'Phương huyệt') + '">' + A.icon('body') + 'Xem phương huyệt trên mô hình</button></div></section>';
  }
  // Đáp án nhiễu là bài thuốc: nêu công năng để thấy khác nhau ở đâu
  function othersHtml(list) {
    return list.length ? '<section class="card"><span class="eyebrow">Các bài còn lại khác ở đâu</span><ul class="small" style="margin:0;padding-left:18px;display:grid;gap:4px">' + list.map(function (f) { return '<li>' + link('formula:' + f.id, f.vn) + ': ' + esc(f.cn) + '</li>'; }).join('') + '</ul></section>' : '';
  }
  function build(o) {
    var f = o.f, html = '';
    if (f) html += formulaHtml(f);
    html += pointsHtml(o.pts, o);
    if (f) html += compareHtml({ herbs: herbRows(f), points: pointRows(o.pts), goal: (o.phap || '') + ' ' + f.cn, phap: o.phap });
    return html + othersHtml(o.others || []);
  }

  var BYNAME = FORMULAS.slice().sort(function (a, b) { return b.vn.length - a.vn.length; });
  function findFormula(text) {
    var t = low(text), best = null, at = 1e9;
    BYNAME.forEach(function (f) { var i = t.indexOf(low(f.vn)); if (i >= 0 && i < at) { at = i; best = f; } });
    return best;
  }
  function formsOf(fid) { var r = []; DISEASES.forEach(function (d) { d.forms.forEach(function (x) { if (x.fid === fid && x.pts && x.pts.length) r.push([d, x]); }); }); return r; }

  // Ca lâm sàng: lấy đáp án đúng của các bước
  function caseHtml(c) {
    var fs = null, ps = null, phap = '';
    c.steps.forEach(function (s) {
      var right = s.opts[s.a];
      if (/bài thuốc/i.test(s.q)) fs = s;
      else if (/phương huyệt/i.test(s.q)) ps = s;
      else if (/pháp/i.test(s.q)) phap = right;
    });
    var f = fs && findFormula(fs.opts[fs.a]);
    var pts = ps ? A.parsePoints(ps.opts[ps.a]).filter(function (p) { return p.known; }).map(function (p) { return p.code; }) : [];
    if (!f && !pts.length) return '';
    var others = fs ? fs.opts.filter(function (o, i) { return i !== fs.a; }).map(findFormula).filter(function (x) { return x && x !== f; }) : [];
    return build({ f: f, pts: pts, phap: phap, why: ps ? ps.why : '', others: others, title: c.title });
  }
  // Trắc nghiệm: chỉ câu về bài thuốc hoặc bệnh chứng
  function quizData(q) {
    var x = q.pf, d = q.pd, f = null;
    if (x) f = x.fid && IDX.formula[x.fid];
    else if (/^formula:/.test(q.ref || '')) { f = IDX.formula[q.ref.slice(8)]; var fm = f && formsOf(f.id)[0]; if (fm) { d = fm[0]; x = fm[1]; } }
    if (!f && !x) return null;
    var names = {}; FORMULAS.forEach(function (y) { names[y.vn] = y; });
    var others = q.opts.filter(function (o, i) { return i !== q.a && names[o]; }).map(function (o) { return names[o]; });
    var label = x && d ? d.vn + ' – ' + x.name : '';
    return { f: f, pts: x ? x.pts : [], phap: x ? x.phap : '', tech: x ? x.tech : '', from: label ? (q.pf ? 'thể bệnh trong câu hỏi: ' : 'một thể bệnh dùng bài này: ') + label : '', title: label, others: others };
  }
  function quizHtml(q, fold) {
    var o = quizData(q); if (!o) return '';
    var h = build(o); if (!h) return '';
    return '<details class="fold"' + (fold ? '' : ' open') + '><summary>Phân tích phương dược và phương huyệt</summary><div class="body" style="display:grid;gap:12px;min-width:0">' + h + '</div></details>';
  }
  // Kết quả biện chứng: dùng chính tác dụng và lý do ghi trong kết quả, bổ sung từ dữ liệu từ điển
  function resultHtml(d) {
    var bt = d.bai_thuoc || {}, ph = d.phuong_huyet || {};
    var herbs = (bt.vi_thuoc || []).map(function (v) { var it = A.parseHerbs(v.ten || '')[0], h = it && it.id && IDX.herb[it.id]; return { name: v.ten || '', go: h ? 'herb:' + h.id : '', fx: (h ? h.cn : '') + ' ' + (v.tac_dung || ''), grp: h ? h.g : '' }; });
    var pts = (ph.huyet || []).map(function (h) { var c = A.parsePoints((h.ma || '') + ' ' + (h.ten || ''))[0], p = c && IDX.point[c.code]; return { name: h.ten || (p && p.vn) || h.ma || '', go: p ? 'point:' + p.c : '', fx: (p ? p.act : '') + ' ' + (h.ly_do || '') }; });
    var f = findFormula(bt.ten || '');
    return compareHtml({ herbs: herbs, points: pts, goal: (d.phap_dieu_tri || '') + ' ' + (f ? f.cn : ''), phap: d.phap_dieu_tri });
  }

  A.phuong = { caseHtml: caseHtml, quizHtml: quizHtml, resultHtml: resultHtml, build: build, compare: compare, herbRows: herbRows, pointRows: pointRows };
})(window.App);
