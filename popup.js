document.addEventListener('DOMContentLoaded', function() {
  var btn = document.getElementById('recalcBtn');
  var status = document.getElementById('status');

  btn.addEventListener('click', function() {
    btn.disabled = true;
    btn.textContent = '计算中...';
    status.className = 'status';

    chrome.tabs.query({ active: true, currentWindow: true }, function(tabs) {
      if (!tabs || tabs.length === 0) {
        showError('无法获取当前页面');
        return;
      }

      chrome.tabs.sendMessage(
        tabs[0].id,
        { action: 'recalculate' },
        function(response) {
          if (chrome.runtime.lastError) {
            showError('页面未加载完成，请刷新后重试');
            return;
          }

          if (response && response.success) {
            showSuccess('✅ 已重新计算 ' + response.tableCount + ' 个表格');
          } else {
            showError('计算失败，请检查页面是否包含数据表格');
          }
        }
      );
    });
  });

  function showSuccess(msg) {
    status.textContent = msg;
    status.className = 'status success';
    btn.disabled = false;
    btn.textContent = '🔄 重新计算表格费用';
  }

  function showError(msg) {
    status.textContent = msg;
    status.className = 'status error';
    btn.disabled = false;
    btn.textContent = '🔄 重新计算表格费用';
  }
});