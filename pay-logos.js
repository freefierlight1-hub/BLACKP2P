/* ضمان DAMAN P2P - شعارات طرق الدفع
   ضع الشعارات الرسمية في: assets/pay/bankak.png و assets/pay/fawry.png و assets/pay/mycashi.png
   وإن لم توجد يظهر شعار نصي ملوّن بديل تلقائياً. */
(function () {
  var META = {
    bankak:  { n: 'بنكك',     c: '#dc2626' },
    fawry:   { n: 'فوري',     c: '#d97706' },
    mycashi: { n: 'ماي كاشي', c: '#0891b2' }
  };
  window.PAY_META = META;
  window.payLogo = function (id, size) {
    size = size || 36;
    var m = META[id] || { n: '؟', c: '#7c3aed' };
    var src = META[id] ? 'assets/pay/' + id + '.png' : '';
    return '<span style="position:relative;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;overflow:hidden;' +
      'width:' + size + 'px;height:' + size + 'px;border-radius:' + Math.round(size * 0.28) + 'px;background:' + m.c + ';color:#fff;font-weight:900;font-size:' + Math.round(size * 0.46) + 'px">' +
      '<b style="line-height:1">' + m.n.charAt(0) + '</b>' +
      (src ? '<img src="' + src + '" alt="" loading="lazy" onerror="this.remove()" style="position:absolute;inset:0;width:100%;height:100%;object-fit:contain;background:#fff;padding:3px;box-sizing:border-box">' : '') +
      '</span>';
  };
})();
