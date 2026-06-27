(function(){
  if (typeof window.createPdfHonourBoardEntry !== 'function') return;
  window.EDITOR_TEMPLATES = window.EDITOR_TEMPLATES || [];
  window.EDITOR_TEMPLATES.push(
    window.createPdfHonourBoardEntry('budget-wooden', 'straight-top'),
    window.createPdfHonourBoardEntry('budget-wooden', 'gable-top'),
    window.createPdfHonourBoardEntry('budget-wooden', 'hill-top')
  );
})();
