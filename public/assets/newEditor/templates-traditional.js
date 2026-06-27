(function(){
  if (typeof window.createPdfHonourBoardEntry !== 'function') return;
  window.EDITOR_TEMPLATES = window.EDITOR_TEMPLATES || [];
  window.EDITOR_TEMPLATES.push(
    window.createPdfHonourBoardEntry('traditional-wooden', 'straight-top'),
    window.createPdfHonourBoardEntry('traditional-wooden', 'gable-top'),
    window.createPdfHonourBoardEntry('traditional-wooden', 'hill-top')
  );
})();
