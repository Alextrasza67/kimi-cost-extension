(function() {
  'use strict';

  var PRICE_CONFIG = {
    'kimi-k2.6': {
      cacheHit: 1.10,
      cacheMiss: 6.50,
      output: 27.00
    },
    'kimi-k2.5': {
      cacheHit: 0.70,
      cacheMiss: 4.00,
      output: 21.00
    }
  };

  var processedTables = new WeakSet();

  function parseTokenValue(text) {
    if (!text) return 0;
    var num = parseInt(text.toString().replace(/[,\s]/g, ''), 10);
    return isNaN(num) ? 0 : num;
  }

  function formatMoney(value) {
    return '¥' + value.toFixed(6);
  }

  function getHeaderText(th) {
    var titleSpan = th.querySelector('.ant-table-column-title');
    if (titleSpan) return titleSpan.textContent.trim();
    return th.textContent.trim();
  }

  function findColumnIndex(headers, keywords) {
    for (var i = 0; i < headers.length; i++) {
      var text = getHeaderText(headers[i]).toLowerCase();
      for (var j = 0; j < keywords.length; j++) {
        if (text.indexOf(keywords[j].toLowerCase()) !== -1) return i;
      }
    }
    return -1;
  }

  function clearProcessedTable(table) {
    processedTables.delete(table);
    var thead = table.querySelector('thead');
    var tbody = table.querySelector('tbody');
    if (!thead || !tbody) return;

    var headerRow = thead.querySelector('tr');
    if (headerRow) {
      var costHeaders = headerRow.querySelectorAll('.cost-header');
      for (var h = 0; h < costHeaders.length; h++) {
        costHeaders[h].remove();
      }
    }

    var rows = tbody.querySelectorAll('tr');
    for (var r = 0; r < rows.length; r++) {
      var costCells = rows[r].querySelectorAll('.cost-cell');
      for (var c = 0; c < costCells.length; c++) {
        costCells[c].remove();
      }
      // 移除汇总行
      if (rows[r].classList.contains('summary-row')) {
        rows[r].remove();
      }
    }
  }

  function processTable(table) {
    if (processedTables.has(table)) {
      clearProcessedTable(table);
    }
    
    var thead = table.querySelector('thead');
    var tbody = table.querySelector('tbody');
    if (!thead || !tbody) return;

    var headerRow = thead.querySelector('tr');
    if (!headerRow) return;

    var headers = Array.prototype.slice.call(headerRow.querySelectorAll('th, td'));
    var rows = tbody.querySelectorAll('tr');
    if (rows.length === 0) return;

    var modelIdx = findColumnIndex(headers, ['模型', 'model']);
    var inputTokensIdx = findColumnIndex(headers, ['输入 Tokens', 'input tokens', 'input']);
    var outputTokensIdx = findColumnIndex(headers, ['输出 Tokens', 'output tokens', 'output']);
    var cachedTokensIdx = findColumnIndex(headers, ['Cached Tokens', 'cached']);

    if (modelIdx === -1 || inputTokensIdx === -1 || cachedTokensIdx === -1) return;

    processedTables.add(table);

    var newHeaders = [
      { text: 'no cached tokens', className: 'cost-col' },
      { text: 'no cached token 费用', className: 'cost-col' },
      { text: 'cached token 费用', className: 'cost-col' },
      { text: '输出token 费用', className: 'cost-col' },
      { text: '总费用', className: 'cost-col total-cost' }
    ];

    for (var h = 0; h < newHeaders.length; h++) {
      var th = document.createElement('th');
      th.className = 'ant-table-cell cost-header ' + newHeaders[h].className;
      th.textContent = newHeaders[h].text;
      th.style.backgroundColor = '#f6ffed';
      th.style.fontWeight = 'bold';
      headerRow.appendChild(th);
    }

    // 汇总数据
    var sumInputTokens = 0;
    var sumOutputTokens = 0;
    var sumCachedTokens = 0;
    var sumNoCachedTokens = 0;
    var sumNoCachedCost = 0;
    var sumCachedCost = 0;
    var sumOutputCost = 0;
    var sumTotalCost = 0;

    for (var r = 0; r < rows.length; r++) {
      var row = rows[r];
      // 跳过已存在的汇总行
      if (row.classList.contains('summary-row')) continue;
      
      var cells = row.querySelectorAll('td');
      if (cells.length === 0) continue;

      var model = cells[modelIdx] ? cells[modelIdx].textContent.trim() : '';
      var prices = PRICE_CONFIG[model];

      if (!prices) {
        for (var e = 0; e < newHeaders.length; e++) {
          var emptyTd = document.createElement('td');
          emptyTd.className = 'ant-table-cell cost-cell';
          emptyTd.textContent = '-';
          row.appendChild(emptyTd);
        }
        continue;
      }

      var inputTokens = parseTokenValue(cells[inputTokensIdx] ? cells[inputTokensIdx].textContent : '');
      var outputTokens = outputTokensIdx !== -1 ? parseTokenValue(cells[outputTokensIdx] ? cells[outputTokensIdx].textContent : '') : 0;
      var cachedTokens = parseTokenValue(cells[cachedTokensIdx] ? cells[cachedTokensIdx].textContent : '');

      var noCachedTokens = Math.max(0, inputTokens - cachedTokens);
      var noCachedCost = noCachedTokens * prices.cacheMiss / 1000000;
      var cachedCost = cachedTokens * prices.cacheHit / 1000000;
      var outputCost = outputTokens * prices.output / 1000000;
      var totalCost = noCachedCost + cachedCost + outputCost;

      // 累加汇总
      sumInputTokens += inputTokens;
      sumOutputTokens += outputTokens;
      sumCachedTokens += cachedTokens;
      sumNoCachedTokens += noCachedTokens;
      sumNoCachedCost += noCachedCost;
      sumCachedCost += cachedCost;
      sumOutputCost += outputCost;
      sumTotalCost += totalCost;

      var values = [
        noCachedTokens.toLocaleString(),
        formatMoney(noCachedCost),
        formatMoney(cachedCost),
        formatMoney(outputCost),
        formatMoney(totalCost)
      ];

      for (var v = 0; v < values.length; v++) {
        var td = document.createElement('td');
        td.className = 'ant-table-cell cost-cell';
        td.textContent = values[v];
        if (v === 4) {
          td.style.fontWeight = 'bold';
          td.style.color = '#cf1322';
        }
        row.appendChild(td);
      }
    }

    // 添加汇总行
    var summaryRow = document.createElement('tr');
    summaryRow.className = 'ant-table-row summary-row';
    summaryRow.style.backgroundColor = '#fffbe6';
    summaryRow.style.fontWeight = 'bold';

    var totalCols = headers.length + newHeaders.length;
    for (var c = 0; c < totalCols; c++) {
      var td = document.createElement('td');
      td.className = 'ant-table-cell';
      td.style.borderTop = '2px solid #d9d9d9';
      td.style.backgroundColor = '#fffbe6';

      if (c === modelIdx) {
        td.textContent = '汇总';
        td.style.color = '#d48806';
        td.style.fontWeight = 'bold';
      } else if (c === inputTokensIdx) {
        td.textContent = sumInputTokens.toLocaleString();
        td.style.fontWeight = 'bold';
      } else if (c === outputTokensIdx) {
        td.textContent = sumOutputTokens.toLocaleString();
        td.style.fontWeight = 'bold';
      } else if (c === cachedTokensIdx) {
        td.textContent = sumCachedTokens.toLocaleString();
        td.style.fontWeight = 'bold';
      } else if (c === headers.length) { // no cached tokens
        td.textContent = sumNoCachedTokens.toLocaleString();
        td.style.fontWeight = 'bold';
      } else if (c === headers.length + 1) { // no cached cost
        td.textContent = formatMoney(sumNoCachedCost);
        td.style.color = '#389e0d';
      } else if (c === headers.length + 2) { // cached cost
        td.textContent = formatMoney(sumCachedCost);
        td.style.color = '#389e0d';
      } else if (c === headers.length + 3) { // output cost
        td.textContent = formatMoney(sumOutputCost);
        td.style.color = '#389e0d';
      } else if (c === headers.length + 4) { // total cost
        td.textContent = formatMoney(sumTotalCost);
        td.style.color = '#cf1322';
        td.style.fontSize = '14px';
      } else {
        td.textContent = '';
      }
      summaryRow.appendChild(td);
    }

    tbody.appendChild(summaryRow);

    console.log('[Kimi Cost Ext] 已处理表格，行数:', rows.length, '，已添加汇总行');
  }

  function scanTables() {
    var tables = document.querySelectorAll('table');
    for (var t = 0; t < tables.length; t++) {
      processTable(tables[t]);
    }
    
    var antTables = document.querySelectorAll('.ant-table');
    for (var a = 0; a < antTables.length; a++) {
      var innerTable = antTables[a].querySelector('table');
      if (innerTable) processTable(innerTable);
    }
  }

  // 监听来自 popup 的消息
  chrome.runtime.onMessage.addListener(function(request, sender, sendResponse) {
    if (request.action === 'recalculate') {
      console.log('[Kimi Cost Ext] 收到重新计算指令');
      var tables = document.querySelectorAll('table');
      for (var i = 0; i < tables.length; i++) {
        clearProcessedTable(tables[i]);
      }
      scanTables();
      
      var count = 0;
      for (var j = 0; j < tables.length; j++) {
        if (processedTables.has(tables[j])) count++;
      }
      sendResponse({ success: true, tableCount: count });
      return true;
    }
  });

  // 初始扫描
  scanTables();

  // 监听 DOM 变化
  var observer = new MutationObserver(function(mutations) {
    var shouldScan = false;
    for (var m = 0; m < mutations.length; m++) {
      if (mutations[m].type === 'childList') {
        for (var n = 0; n < mutations[m].addedNodes.length; n++) {
          var node = mutations[m].addedNodes[n];
          if (node.nodeType === 1) {
            if (node.tagName === 'TABLE' || node.querySelector('table') || 
                (node.classList && node.classList.contains('ant-table'))) {
              shouldScan = true;
            }
          }
        }
      }
    }
    if (shouldScan) {
      setTimeout(scanTables, 300);
    }
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true
  });

  window.addEventListener('load', function() {
    setTimeout(scanTables, 500);
  });

})();